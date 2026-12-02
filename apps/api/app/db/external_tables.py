"""
Tables that live in the production database but are NOT managed by this app.

Alembic compares the models with the live schema. A table that exists only in
the database looks like "the models dropped it", so `alembic revision
--autogenerate` would generate a DROP TABLE and delete its data.

  waitlist: landing-page sign-ups, written by the static landing site, not by
            this API. Found by the adoption drift check on 2026-12-02.

Add a table here before generating any migration if it is owned elsewhere.
"""
from typing import Any

EXTERNAL_TABLES = frozenset({"waitlist"})


def include_object(obj: Any, name: str | None, type_: str, reflected: bool, compare_to: Any) -> bool:
    """Alembic `include_object` hook: skip external tables and everything on them."""
    if type_ == "table" and name in EXTERNAL_TABLES:
        return False
    table = getattr(obj, "table", None)  # columns, indexes, constraints
    if table is not None and getattr(table, "name", None) in EXTERNAL_TABLES:
        return False
    return True
