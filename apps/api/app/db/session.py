from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,       # reconnect if connection dropped
    pool_size=10,
    max_overflow=20,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency — yields a DB session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


_LOCAL_HOSTS = {None, "", "localhost", "127.0.0.1", "::1", "db", "postgres"}


def check_database_target() -> None:
    """In development, refuse to start against a non-local database (e.g. production)."""
    if settings.APP_ENV != "development" or settings.ALLOW_REMOTE_DB:
        return
    url = make_url(settings.DATABASE_URL)
    # Unix-socket URLs (embedded Postgres) carry the socket path in ?host=/...
    host = url.host or ""
    if host.startswith("/") or host in _LOCAL_HOSTS:
        return
    raise RuntimeError(
        f"APP_ENV=development but DATABASE_URL points at '{host}'. "
        "Use a local database (python scripts/dev_db.py) or set ALLOW_REMOTE_DB=true on purpose."
    )
