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
| `pipelines/ingest` | Public-dataset ingestion: pinned snapshots, validation, profiling, quality score, Parquet + dataset cards | pandas, pydantic, Parquet |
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
  - [x] Ingestion pipeline: 8 public datasets, pinned and profiled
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


## Ingestion pipeline (`pipelines/ingest`)

**Problem.** Agents and evals need real data whose every number can be traced and reproduced. Public portals revise files without notice, mix aggregates with countries, and use codes that mean nothing without their codebook.

**How it works.** `sources.yaml` declares each source: URL, licence, parse options, a description for **every** column (including codebooks such as the ONISR accident codes), a unique key and the expected row count. The pipeline then:

1. **Fetches** the bytes and pins their sha256 in `sources.lock.json`. Re-runs reuse the cache offline. If a publisher's bytes change, the run **stops** until someone re-pins with `--update-lock`, so no downstream number changes silently.
2. **Parses** everything as text, then coerces each column to its declared type, **counting** values that do not fit instead of turning them into nulls.
3. **Validates**: missing columns, row-count range, empty or duplicate keys, and more than 5% invalid values in a column are errors. A dataset with errors produces no artefacts.
4. **Profiles** each column (null %, distinct values, range, top values, samples) and the temporal and geographic coverage.
5. **Scores** quality on four transparent dimensions, scored against the snapshot date so it is reproducible: completeness of required columns (35%), validity (30%), key uniqueness (20%), timeliness (15%).
6. **Writes** Parquet (for the query engine), a JSON **dataset card** (schema v1.0, also the extraction target of Module 2) and `data/catalog.json`.

```bash
cd pipelines/ingest && uv sync
uv run datrust-ingest run                    # publishers first, pinned snapshot as fallback
uv run datrust-ingest run --source snapshot  # snapshot only, never publishers (CI, evals)
uv run datrust-ingest run --offline          # local cache only
```

**Snapshot mirror.** The pinned raw files are published unmodified as a [GitHub Release asset](https://github.com/Rona2001/DataMarket/releases/tag/data-snapshot-2026-12-02) (2.8 MB, with `ATTRIBUTION.md`, since every licence here requires attribution and ODbL its notice). `snapshot.json` records the archive's sha256, and each file is checked against the lock before use. When a publisher has revised its file, or is unreachable, the run reads the pinned copy from the snapshot. Packing is deterministic: the same pins always give the same archive bytes. This was tested for real: **one day after pinning, Eurostat GDP and the SNCF station list had already changed**. A fresh clone fell back to the snapshot for both and rebuilt all 8 cards byte for byte.

**Results** (snapshot of 2026-12-02, 8/8 published):

| Dataset | Publisher | Licence | Lang | Rows | Coverage | Quality | Compl. / Valid. / Uniq. / Timel. |
|---|---|---|---|---:|---|---|---|
| `eurostat_unemployment_monthly` | Eurostat | CC BY 4.0 | en | 4,437 | 2015-01 to 2024-12 | 98.3 (A) | 100.0 / 100.0 / 100.0 / 88.9 |
| `eurostat_gdp_annual` | Eurostat | CC BY 4.0 | en | 637 | 2010 to 2023 | 96.8 (A) | 100.0 / 100.0 / 100.0 / 78.7 |
| `eurostat_tourism_nights_monthly` | Eurostat | CC BY 4.0 | en | 2,767 | 2019-01 to 2024-12 | 98.1 (A) | 99.4 / 100.0 / 100.0 / 88.9 |
| `eurostat_inflation_monthly` | Eurostat | CC BY 4.0 | en | 5,235 | 2015-01 to 2024-12 | 98.3 (A) | 100.0 / 100.0 / 100.0 / 88.9 |
| `worldbank_life_expectancy` | World Bank | CC BY 4.0 | en | 6,118 | 2000 to 2022 | 95.1 (A) | 100.0 / 100.0 / 100.0 / 67.5 |
| `odre_regional_energy` | ODRE | Licence Ouverte v2.0 (Etalab) | fr | 169 | 2013 to 2025 | 99.0 (A) | 97.1 / 100.0 / 100.0 / 100.0 |
| `sncf_stations` | SNCF Gares & Connexions | ODbL 1.0 | fr | 2,792 | n/a | 100.0 (A) | 100.0 / 100.0 / 100.0 / n/a |
| `onisr_road_accidents_2023` | ONISR | Licence Ouverte v2.0 (Etalab) | fr | 54,822 | 2023 to 2023 | 96.8 (A) | 99.9 / 100.0 / 100.0 / 78.7 |

**What validation caught.** On the first run the World Bank source failed: 115 rows had an empty key. They are income-group aggregates ("High income", "Low income"...) with no ISO3 code. The parser now falls back to the World Bank's own code (`XD`, `XM`...) and the card says these rows are aggregates, not countries.

**Trade-offs and limitations.**
- Pinning by hash favours reproducibility over freshness. Picking up publisher revisions is a deliberate step: `--update-lock`, then `snapshot pack` and a new release.
- The quality score measures structure, not truth: a well-formed but wrong value scores 100.
- Kaggle was left out because its downloads need an account, which breaks clone-and-run.

## Data policy

Only public, openly licensed data is used for development and evals. No proprietary or employer data.
