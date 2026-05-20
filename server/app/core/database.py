from contextlib import contextmanager

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from .config import get_settings
from .logging import get_logger


LOGGER = get_logger("app.database")
Base = declarative_base()

settings = get_settings()

if not settings.uses_postgres:
    raise ValueError("Only PostgreSQL is supported. Configure DATABASE_URL or DB_* PostgreSQL settings.")

engine = create_engine(settings.resolved_database_url, future=True, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False, class_=Session)


def initialize_database() -> None:
    if not settings.uses_postgres:
        raise ValueError("Only PostgreSQL is supported. Configure DATABASE_URL or DB_* PostgreSQL settings.")

    from app.db import models  # noqa: F401

    try:
        with engine.begin() as connection:
            connection.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{settings.db_schema}"'))
            connection.execute(text(f'SET search_path TO "{settings.db_schema}"'))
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
def session_scope() -> Session:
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
