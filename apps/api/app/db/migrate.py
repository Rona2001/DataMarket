"""
Schema migrations at startup.

run_migrations() brings the database to the latest Alembic revision. It runs
inside one transaction holding a Postgres advisory lock, so several app
instances starting together (Render restarts, Cloud Run scale-out) never
migrate concurrently. Postgres DDL is transactional: a failed migration rolls
back completely.

Adoption: databases created before Alembic (by Base.metadata.create_all) have
tables but no recorded revision (no alembic_version table, or an empty one).
For those, we
  1. create any missing tables (exactly what create_all did on every boot),
  2. diff the live schema against the models,
  3. stamp the baseline revision if no model column is missing,
then upgrade as usual. If a column is missing, the database is NOT stamped:
the drift is logged and the app falls back to the old create_all behaviour,
so it keeps serving while someone writes a reconcile migration.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import Connection, Engine, inspect, text

import app.models  # noqa: F401  (registers every table on Base.metadata)
from app.db.external_tables import include_object
from app.db.session import Base
from app.db.session import engine as default_engine

logger = logging.getLogger(__name__)

BASELINE_REVISION = "0001"
_LOCK_KEY = 0x6461747275  # "datru": any constant shared by all instances
_API_ROOT = Path(__file__).resolve().parents[2]

# Drift that means the code expects something the database does not have.
_BLOCKING_OPS = {"add_table", "add_column"}


class SchemaDriftError(RuntimeError):
    """The live schema lacks columns the models need: refusing to stamp."""


def alembic_config(connection: Connection | None = None) -> Config:
    cfg = Config(str(_API_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(_API_ROOT / "alembic"))
    cfg.attributes["configure_logger"] = False  # keep the app's logging config
    if connection is not None:
        cfg.attributes["connection"] = connection
    return cfg


def schema_diff(connection: Connection) -> list[Any]:
    """Alembic's model-vs-database diff, flattened to (op, ...) tuples."""
    ctx = MigrationContext.configure(
        connection, opts={"compare_type": True, "include_object": include_object}
    )
    flat: list[Any] = []
    for item in compare_metadata(ctx, Base.metadata):
        flat.extend(item if isinstance(item, list) else [item])
    return flat


def _adopt(connection: Connection) -> None:
    Base.metadata.create_all(bind=connection)
    diff = schema_diff(connection)
    blocking = [d for d in diff if d[0] in _BLOCKING_OPS]
    if blocking:
        raise SchemaDriftError(f"Schema drift blocks adoption: {blocking}")
    for d in diff:
        logger.warning("Schema drift (non-blocking, reconcile in a migration): %s", d)
    command.stamp(alembic_config(connection), BASELINE_REVISION)
    logger.info("Adopted existing database at baseline revision %s", BASELINE_REVISION)


def run_migrations(engine: Engine | None = None) -> None:
    engine = engine or default_engine
    try:
        with engine.begin() as connection:
            connection.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": _LOCK_KEY})
            tables = set(inspect(connection).get_table_names())
            # No revision recorded: the alembic_version table is missing, OR it exists but is
            # empty (production ran `alembic upgrade head` with no migrations for months, which
            # creates the table and stamps nothing).
            current = MigrationContext.configure(connection).get_current_revision()
            if current is None and "users" in tables:
                _adopt(connection)
            command.upgrade(alembic_config(connection), "head")
    except SchemaDriftError:
        logger.exception("Not migrating; falling back to create_all. Write a reconcile migration.")
        Base.metadata.create_all(bind=engine)
