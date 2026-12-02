"""
Migrations: fresh install, adoption of pre-Alembic databases, drift handling,
and the guarantee that the models and the migrations describe the same schema.

Runs on its own scratch database so it can drop and rebuild the schema freely.
"""
import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url

from app.db.migrate import BASELINE_REVISION, run_migrations, schema_diff
from app.db.session import Base, check_database_target
from tests.conftest import TEST_DB_URL

SCRATCH_DB = "datrust_test_migrations"


@pytest.fixture(scope="module")
def scratch_engine():
    admin = create_engine(TEST_DB_URL, isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.execute(text(f"DROP DATABASE IF EXISTS {SCRATCH_DB}"))
        conn.execute(text(f"CREATE DATABASE {SCRATCH_DB}"))
    engine = create_engine(make_url(TEST_DB_URL).set(database=SCRATCH_DB))
    yield engine
    engine.dispose()
    with admin.connect() as conn:
        conn.execute(text(f"DROP DATABASE IF EXISTS {SCRATCH_DB}"))
    admin.dispose()


@pytest.fixture
def empty_db(scratch_engine):
    with scratch_engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    return scratch_engine


def _version(engine):
    with engine.connect() as conn:
        if "alembic_version" not in inspect(conn).get_table_names():
            return None
        return conn.execute(text("SELECT version_num FROM alembic_version")).scalar()


def test_fresh_database_upgrades_to_head(empty_db):
    run_migrations(empty_db)
    assert _version(empty_db) == BASELINE_REVISION


def test_models_match_migrations(empty_db):
    """Fails when a model changes without a migration: run `alembic revision --autogenerate`."""
    run_migrations(empty_db)
    with empty_db.connect() as conn:
        assert schema_diff(conn) == []


def test_pre_alembic_database_is_adopted(empty_db):
    Base.metadata.create_all(bind=empty_db)  # how production was built before Alembic
    run_migrations(empty_db)
    assert _version(empty_db) == BASELINE_REVISION


def test_pre_alembic_database_with_empty_version_table_is_adopted(empty_db):
    """Production state: create_all tables plus an EMPTY alembic_version table, left by
    running `alembic upgrade head` on every boot while no migration existed."""
    Base.metadata.create_all(bind=empty_db)
    with empty_db.begin() as conn:
        conn.execute(text("CREATE TABLE alembic_version (version_num VARCHAR(32) NOT NULL PRIMARY KEY)"))
    run_migrations(empty_db)
    assert _version(empty_db) == BASELINE_REVISION


def test_rerun_is_a_no_op(empty_db):
    run_migrations(empty_db)
    run_migrations(empty_db)
    assert _version(empty_db) == BASELINE_REVISION


def test_drift_is_not_stamped_and_app_keeps_its_tables(empty_db):
    Base.metadata.create_all(bind=empty_db)
    with empty_db.begin() as conn:
        conn.execute(text("ALTER TABLE datasets DROP COLUMN checksum"))
    run_migrations(empty_db)  # must not raise: the app has to keep starting
    assert _version(empty_db) is None
    assert "users" in inspect(empty_db).get_table_names()


@pytest.mark.parametrize(
    ("url", "allowed"),
    [
        ("postgresql://u:p@localhost:5432/datamarket", True),
        ("postgresql://postgres:@/postgres?host=/tmp/pg", True),
        ("postgresql://u:p@db:5432/datamarket", True),
        ("postgresql://u:p@db.abcdef.supabase.co:5432/postgres", False),
    ],
)
def test_development_refuses_remote_database(monkeypatch, url, allowed):
    from app.core.config import settings

    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "ALLOW_REMOTE_DB", False)
    monkeypatch.setattr(settings, "DATABASE_URL", url)
    if allowed:
        check_database_target()
    else:
        with pytest.raises(RuntimeError, match="ALLOW_REMOTE_DB"):
            check_database_target()


def test_production_and_explicit_override_skip_the_check(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "DATABASE_URL", "postgresql://u:p@db.abcdef.supabase.co/postgres")
    monkeypatch.setattr(settings, "APP_ENV", "production")
    check_database_target()
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "ALLOW_REMOTE_DB", True)
    check_database_target()
