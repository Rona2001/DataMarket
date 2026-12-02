# Datrust

AI-integrated data marketplace ([datrust.fr](https://www.datrust.fr)): companies and researchers buy, sell and question datasets before they buy.

This monorepo is also an AI-engineering portfolio. Every AI feature ships with tests, an eval suite that runs in CI, and a results table.

## Layout

| Path | What | Stack |
|---|---|---|
| `apps/api` | Marketplace API: auth, catalog, verification, payments | FastAPI, SQLAlchemy, Postgres, Stripe |
| `apps/web` | Web app | Next.js 14, TypeScript, Tailwind |
| `apps/agent` | *(Module 1)* Search/read agent for "chat with data" | LangGraph, async FastAPI, pgvector |
| `apps/query-engine` | *(Module 1)* Sandboxed aggregate queries | DuckDB, sqlglot |
| `pipelines/ingest` | *(Module 1)* Public-dataset ingestion, profiling, quality score | pandas, Parquet |
| `evals/` | *(Module 1)* Eval set and runners | DeepEval |
| `apps/mcp` | *(Module 3)* MCP server for AI agents | TypeScript MCP SDK |
| `docs/` | Architecture and decision records | |

## Roadmap

See [docs/step0-audit.md](docs/step0-audit.md) for the audit, target architecture and migration plan.

- [x] PR 0: monorepo layout, lint, secret scan, CI per app
- [x] PR 1: green test suite on Postgres, storage interface
- [x] PR 2: Alembic baseline, migrations at startup, separate dev database
- [x] PR 3: one-command Docker Compose (smoke-tested in CI)
- [ ] Module 1: agentic chat with data + evals
- [ ] Module 2: multilingual dataset-card extraction (prompting vs LoRA)
- [ ] Module 3: MCP server

## Run locally

### One command (Docker)

```bash
docker compose up --build
```

Open http://localhost:3000 (web) and http://localhost:8000/docs (API). Postgres 16 with pgvector, the API and the web app start, migrations run, and demo data is seeded through the real upload and verification flow:

| Account | Password |
|---|---|
| `seller@datrust.local` | `Seller1234!` |
| `buyer@datrust.local` | `Buyer1234!` |
| `admin@datrust.local` | `Admin1234!` |

It needs no configuration. To enable the LLM features, put `GROQ_API_KEY=...` (or `MISTRAL_API_KEY` with `CHAT_PROVIDER=mistral`) in a root `.env`. CI runs this exact flow from a fresh clone on every PR.

### Without Docker

```bash
# API
cd apps/api && python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
cp .env.example .env   # fill in values
.venv/bin/python scripts/dev_db.py   # local Postgres; paste the printed DATABASE_URL into .env
.venv/bin/uvicorn main:app --reload --port 8000
.venv/bin/python scripts/seed.py --demo   # in another terminal

# Web
cd apps/web && npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

### Database migrations

The schema is managed by Alembic (`apps/api/alembic/versions`) and migrated at app startup under a Postgres advisory lock (`app/db/migrate.py`). After changing a model:

```bash
cd apps/api && .venv/bin/alembic revision --autogenerate -m "describe the change"
```

`tests/test_migrations.py` fails if a model changes without a migration.

Some production tables belong to other systems (for example `waitlist`, filled by the landing page). They are listed in `apps/api/app/db/external_tables.py` so autogenerate never proposes dropping them. Add any such table there before generating a migration.

### Tests

```bash
cd apps/api && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/pytest -q
```

Tests run on a real Postgres 16. Locally, an embedded server (`pgserver`, bundled with pgvector) starts on its own, so you don't need Docker. In CI, a Postgres service container is used via `TEST_DATABASE_URL`. The suite refuses any database whose name lacks `test`, uses local file storage, and blanks every outbound API key.


## Data policy

Only public, openly licensed data is used for development and evals. No proprietary or employer data.
