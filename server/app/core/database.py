from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from .config import get_settings
from .logging import get_logger


LOGGER = get_logger("app.database")
Base = declarative_base()

settings = get_settings()

connect_args = {"check_same_thread": False} if settings.uses_sqlite else {}
engine = create_engine(settings.database_url, future=True, pool_pre_ping=True, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False, class_=Session)


def initialize_database() -> None:
    if settings.uses_sqlite:
        db_path = settings.database_url.replace("sqlite:///", "", 1)
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)

    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    LOGGER.info("database initialized", extra={"database_url": settings.database_url})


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
