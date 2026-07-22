from contextlib import contextmanager
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, declarative_base, sessionmaker
from psycopg import Connection

from .config import get_settings
from .logging import get_logger


LOGGER = get_logger("app.database")
Base = declarative_base()

settings = get_settings()

if not settings.uses_postgres:
    raise ValueError("Only PostgreSQL is supported. Configure DATABASE_URL or DB_* PostgreSQL settings.")

engine = create_engine(settings.resolved_database_url, future=True, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False, class_=Session)


def _quoted_schema_name() -> str:
    return f'"{settings.db_schema}"'


def postgres_connection_url() -> str:
    return settings.resolved_database_url.replace("postgresql+psycopg://", "postgresql://", 1)


def ensure_schema(connection) -> None:
    schema_name = _quoted_schema_name()
    connection.execute(text(f"CREATE SCHEMA IF NOT EXISTS {schema_name}"))
    connection.execute(text(f"SET search_path TO {schema_name}"))


def ensure_schema_psycopg(connection: Connection) -> None:
    schema_name = _quoted_schema_name()
    with connection.cursor() as cursor:
        cursor.execute(f"CREATE SCHEMA IF NOT EXISTS {schema_name}")
        cursor.execute(f"SET search_path TO {schema_name}")


def create_psycopg_connection(*, autocommit: bool = True) -> Connection:
    connection = Connection.connect(postgres_connection_url(), autocommit=autocommit)
    ensure_schema_psycopg(connection)
    return connection


def initialize_database() -> None:
    if not settings.uses_postgres:
        raise ValueError("Only PostgreSQL is supported. Configure DATABASE_URL or DB_* PostgreSQL settings.")

    from app.db import models  # noqa: F401

    try:
        with engine.begin() as connection:
            ensure_schema(connection)
            Base.metadata.create_all(bind=connection)
            connection.execute(
                text(
                    f'''
                    ALTER TABLE "{settings.db_schema}".messages
                    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
                    '''
                )
            )
            connection.execute(
                text(
                    f'''
                    ALTER TABLE "{settings.db_schema}".messages
                    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE
                    '''
                )
            )
    except SQLAlchemyError:
        LOGGER.exception("database initialization failed", extra={"database_url": settings.resolved_database_url})
        raise

    LOGGER.info(
        "database initialized",
        extra={
            "database_url": settings.resolved_database_url,
            "dialect": "postgres",
            "schema": settings.db_schema,
        },
    )


@contextmanager
def session_scope() -> Generator[Session, None, None]:
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        LOGGER.exception("database transaction failed")
        raise
    finally:
        session.close()
