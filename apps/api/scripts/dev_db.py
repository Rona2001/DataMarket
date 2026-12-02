"""
Start a local Postgres 16 (with pgvector) for development, without Docker.

    python scripts/dev_db.py          # start (or reuse) and print DATABASE_URL
    python scripts/dev_db.py --stop   # stop it

Data persists in ~/.datrust/devdb (override with DATRUST_DEVDB_DIR). Put the printed URL in .env together with
APP_ENV=development; the app then refuses to start against any remote database.
The schema is created by the Alembic migrations on the first app start.
"""
import os
import sys
from pathlib import Path

import pgserver
from sqlalchemy import create_engine, text

# Outside the repo: Postgres cannot use a socket directory whose path has spaces.
DATA_DIR = Path(os.environ.get("DATRUST_DEVDB_DIR", Path.home() / ".datrust" / "devdb"))
DB_NAME = "datrust_dev"


def main() -> None:
    DATA_DIR.parent.mkdir(parents=True, exist_ok=True)
    server = pgserver.get_server(DATA_DIR, cleanup_mode=None)  # keep running after exit
    if "--stop" in sys.argv:
        server.cleanup(); print("stopped"); return  # noqa: E702
    admin = create_engine(server.get_uri(), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        if not conn.execute(text("SELECT 1 FROM pg_database WHERE datname = :n"), {"n": DB_NAME}).scalar():
            conn.execute(text(f"CREATE DATABASE {DB_NAME}"))
        conn.execute(text("SELECT 1"))
    admin.dispose()
    url = server.get_uri().replace("/postgres?", f"/{DB_NAME}?")
    print(f"DATABASE_URL={url}")


if __name__ == "__main__":
    main()
