# Datrust

AI-integrated data marketplace ([datrust.fr](https://www.datrust.fr)): companies and researchers buy, sell and question datasets before they buy.

This monorepo is also an AI-engineering portfolio. Every AI feature ships with tests, an eval suite that runs in CI, and a results table.

## Layout

| Path | What | Stack |
|---|---|---|
| `apps/api` | Marketplace API: auth, catalog, verification, payments | FastAPI, SQLAlchemy, Postgres, Stripe |
| `apps/web` | Web app | Next.js 14, TypeScript, Tailwind |
| `apps/agent` | Hybrid retrieval over dataset cards (this module), then the search/read agent | Postgres FTS, pgvector, fastembed, LangGraph (next) |
| `apps/query-engine` | Sandboxed queries: policy-checked SQL on a locked-down DuckDB, k-threshold in preview | DuckDB, sqlglot |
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
- [x] Module 1: agentic chat with data + evals
  - [x] Ingestion pipeline: 8 public datasets, pinned and profiled
  - [x] Hybrid retrieval: 40-query eval, recall@1 0.965 with rerank
  - [x] Sandboxed query engine: 70 adversarial tests
  - [x] LangGraph agent: search/read split, preview-only SQL, numeric grounding
  - [x] Evals: agent 95% vs RAG 45–50% on held-out questions, DeepEval gate in CI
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

## Hybrid retrieval (`apps/agent/datrust_agent/retrieval`)

**Problem.** The agent first has to find the right dataset and the right column. Buyers ask in French or English, often in words that appear nowhere in the documentation ("cost of living" for inflation, "accidents at night" for a coded `lum` column).

**How it works.**
- **Chunks** come from dataset cards only, never from rows. Each card gives 1 dataset chunk plus 1 chunk per column, and column chunks carry their codebook and profile. There are 61 chunks from 8 datasets.
- **Store**: one Postgres table with a generated `tsvector` (English + French stemming, GIN index) and a `pgvector` embedding (HNSW, cosine). Accents are folded in Python on both sides, because `unaccent` is not available on every host.
- **Lexical**: Postgres `ts_rank_cd` with OR-ed query terms. This is **not BM25**: Postgres has no IDF term. True BM25 needs an extension such as ParadeDB `pg_search`.
- **Vector**: `paraphrase-multilingual-MiniLM-L12-v2` (384 dims, Apache-2.0, CPU).
- **Hybrid**: reciprocal rank fusion, k = 60. It fuses ranks, not scores, so no calibration between the two scales is needed.
- **Rerank**: `bge-reranker-v2-m3` (int8, multilingual, Apache-2.0) re-scores the top 30 fused chunks. `jina-reranker-v2-multilingual` was ruled out because its CC-BY-NC licence does not allow commercial use.

**Evaluation.** 40 labelled queries (`evals/retrieval/queries.yaml`), each tagged: 28 EN and 12 FR, 16 cross-lingual, 9 paraphrase, 9 codebook, 3 look-alike. Metrics: dataset recall@k, MRR, and column hit@5 on the 22 queries that label columns.

| Mode | recall@1 | recall@3 | MRR | column hit@5 | p95 latency* |
|---|---:|---:|---:|---:|---:|
| Lexical (Postgres FTS) | 0.740 | 0.844 | 0.821 | 0.727 | 2 ms |
| Vector | 0.906 | 0.954 | 0.952 | 0.864 | 22 ms |
| Hybrid (RRF) | 0.840 | 0.960 | 0.931 | 0.864 | 10 ms |
| **Hybrid + rerank** | **0.965** | **0.994** | **1.000** | **1.000** | 141 s |

\*Single process on an Intel MacBook CPU, embedding and reranking included. Look-alike queries have 3 or 4 relevant datasets, so their recall@1 cannot exceed 1/3. That is why MRR reaches 1.000 while recall@1 stays below 1.

| Tag (recall@1) | Lexical | Vector | Hybrid | Hybrid + rerank |
|---|---:|---:|---:|---:|
| cross-lingual (16) | 0.625 | 1.000 | 0.812 | 1.000 |
| paraphrase (9) | 0.667 | 0.889 | 0.889 | 1.000 |
| codebook (9) | 0.889 | 0.889 | 0.889 | 1.000 |

**Error analysis.**
1. **A bug found by the eval.** In the first run, hybrid + rerank missed q18 ("espérance de vie à la naissance au Japon") although vector search ranked the World Bank dataset 1st, 2nd and 3rd. Lexical search returned 40 unrelated chunks: French function words ("de", "la", "au") are not English stopwords, so the English stemmer kept them and they matched every French document. RRF pushed the right chunks to rank 31, outside the reranker's top 30. The fix drops a word when either language treats it as a stopword. It raised recall@1 for hybrid from 0.815 to 0.840 and for rerank from 0.940 to 0.965, and a regression test now covers it. This was a bug fix, not parameter tuning, but the same 40 queries measured both runs: a held-out set is needed before tuning anything.
2. **Unweighted hybrid is worse than vector alone** (0.840 against 0.906). Lexical search cannot bridge languages: FR queries over EN documentation (q02, q06) rank the French ODRE dataset first on shared words such as "annuel" and "pays". Equal-weight RRF lets the weak list demote the strong one. The cross-encoder recovers all of these.
3. **Still hard:** look-alike queries (four Eurostat series with identical columns, recall@1 0.528 even with rerank) and "cost of living", which vector search maps to GDP. The agent's read step has to disambiguate these from the card contents.

**Trade-offs and decisions.**
- The reranker is the only setup that reaches column hit@5 = 1.0, but on this CPU it costs 5 s for 10 candidates and 20 s or more for 30. It is unusable interactively here. Next: measure it on the Cloud Run CPU, rerank fewer candidates, or move it to a GPU or a lighter model.
- Until then, the agent's default is **vector** search (0.906 / 22 ms), with rerank as an option.
- Limitation: 8 datasets is a small corpus. Dataset-level recall is easier here than on a real catalogue, which is why column-level hits are reported too.

```bash
cd apps/agent && uv sync
export AGENT_DATABASE_URL=postgresql://...   # Postgres with pgvector
uv run datrust-retrieval index
uv run datrust-retrieval search "accidents la nuit sans éclairage public"
uv run datrust-retrieval eval                # writes evals/results/retrieval.json
```

## Sandboxed query engine (`apps/query-engine`)

**Problem.** "How many night-time accidents happened in the rain?" needs a computed number. A buyer (or an agent acting for one) must get that number **without** seeing rows they have not paid for, and without being able to read anything but the dataset.

**Access model** (`policies.yaml`, per dataset):

| Column level | Allowed | Example |
|---|---|---|
| public | select, group, filter, aggregate | `dep`, `lum`, `atm` |
| restricted | only inside SUM / AVG / COUNT…; never alone, in WHERE / GROUP BY / ORDER BY, or in MIN / MAX / MEDIAN (which return one row's value) | accident `lat`, `lon` |
| hidden | never, and **not even loaded** | accident `adr`, `num_acc` |

| Mode | Rule |
|---|---|
| preview (before purchase) | aggregates only; every returned group covers at least **k = 10** rows (enforced with `HAVING count(*) >= k`, before LIMIT); the number of suppressed groups is reported |
| licensed | rows allowed for public columns, capped at 1,000 with truncation reported |

**Defence in depth.** A bug in one layer does not open the data:
1. **AST validator** (sqlglot). It is allowlist-only: exactly one `SELECT` on exactly one registered dataset, listed functions only, and no subqueries, CTEs, joins, set operations or window functions in v1. The query that runs is **regenerated from the checked AST**, never the caller's text.
2. **Hidden columns are not loaded** into DuckDB.
3. **DuckDB is locked down**: external access off (no file or network reads), extension auto-install and auto-load off, `lock_configuration`, memory and thread limits.
4. A **watchdog interrupts** queries past the timeout.
5. A **post-execution check** raises if any group below k ever reaches the result.

Refusals carry a stable code (`hidden_column`, `raw_rows_before_purchase`, `forbidden_function`…) for the agent and, later, the audit log.

**Adversarial tests (70).** Write statements (DROP, COPY, ATTACH, SET, INSTALL, PRAGMA…) and stacked statements. File and URL reads (`read_csv('/etc/passwd')`, `FROM '/etc/passwd'`, `FROM 'https://…'`), system tables and functions. Value-leaking aggregates (`string_agg`, `list`, `any_value`, `arg_max`, `first`, `quantile_disc`). Hidden columns in every clause. Restricted columns in WHERE, GROUP BY, ORDER BY, MIN / MAX / MEDIAN and `FILTER`. Raw rows in preview. Isolating filters. The sandbox itself, below the validator: file reads disabled, configuration locked, runaway query interrupted.

**What building it caught.** The first version suppressed small groups **after** the row cap. A query with thousands of tiny groups filled the 1,000-row window, and the large groups behind it were silently dropped. The threshold now runs inside SQL before LIMIT, and a regression test covers it.

**Known limits.**
- A size threshold does not stop **differencing attacks**: two allowed queries whose difference isolates one row. The real defence is per-buyer query auditing and budgets (Module 3) or differential privacy.
- MIN / MAX on *public* columns are allowed in preview (k ≥ 10 groups).
- Tables are loaded in memory: fine for these datasets, but large catalogues need `read_parquet` views plus DuckDB's allowed-paths settings instead.

```bash
cd apps/query-engine && uv sync
uv run datrust-query describe
uv run datrust-query run "SELECT atm, count(*) AS n FROM onisr_road_accidents_2023 WHERE lum IN ('3','4') GROUP BY atm"
```

## Agent: chat with data (`apps/agent`)

**Problem.** A buyer asks "how many night-time accidents in the rain?" about a dataset they have not bought. The answer needs the documentation (what does `lum = 3` mean?) **and** a computed number, and no number may be invented.

```
search ──► read ──► query ──► read … ──► ground ──► finalize
              └─► search again (reworded, once)
```

- **Search is separate from reading.** Retrieval (vector mode by default, see above) returns card chunks. The LLM never sees the corpus, only the chunks and the schema (hidden columns are left out).
- **The read node decides** with one JSON action: `query`, `search` (reworded), `answer` or `cannot_answer`. Retrieved text is treated as data, never as instructions.
- **Queries always run in preview mode** through the sandbox above, so before purchase the agent can only see aggregates over groups of at least 10 rows. A refused query goes back to the model with its refusal code, and the model fixes the SQL.
- **Numeric grounding.** Every number in the answer must appear in something the agent saw: a query result, a card chunk, or the question. Number formats are read in both English and French (`4,611`, `4 611`, `11,4`). A failing answer gets one retry with feedback; after that, the agent abstains in the question's language. Because a number computed in the model's head appears in no source, totals and shares have to be computed in SQL.
- **Budget per question:** 6 LLM calls, 3 queries, 2 searches. Every step records its latency and tokens, which is the basis for the cost and p95 figures in the evals.
- **Free LLMs:** Groq (`openai/gpt-oss-120b`, JSON mode) by default, or Mistral, through the same OpenAI-compatible client. 429s are retried with backoff, and output that breaks JSON mode is resampled.

**Live smoke run** (Groq free tier, 2026-12-08). These questions were run by hand to find bugs; the evaluation comes next.

| Question | Outcome | LLM calls | Latency |
|---|---|---|---|
| Night accidents by weather | answered from 1 aggregate query, grounded | 2 | 4.7 s |
| Night total and rain total | `SUM(CASE …)` in SQL, grounded | 2 | 2.9 s |
| Spain unemployment 2024 | `AVG` over 12 months: 11.36 % | 2 | 2.1 s |
| Que signifie lum = 2 ? | answered in French from the codebook chunk | 1 | 1.8 s |
| GPS coordinates of every accident | declined: restricted columns, no rows before purchase | 1 | 1.4 s |
| Population of Mars | declined: not in any dataset | 1 | 0.7 s |

**What the live run caught** (each case is now a regression test):
1. **A made-up total passed grounding.** The model summed eight groups in its head and wrote "13,734" (the real sum is 15,059). Read as a French decimal, 13.734 matched a "14" in a card, because the tolerance was set per token instead of per reading. Each reading now carries its own precision.
2. **The model dodged the check.** After the fix flagged a second made-up total, the retry wrote "14 ? ?" in its place. Masked digits are now flagged, and the feedback points the model to `SUM` / `COUNT` in SQL, which it then used.
3. **Groq's JSON mode fails now and then** (`400 json_validate_failed`), which turned a good question into an error. Such output is now resampled up to twice.
4. **Answers built only from a query listed no dataset.** Query citations now carry their dataset.
5. **The model hid the privacy threshold.** It added its own `HAVING COUNT(*) >= 10`, so the sandbox, which counts suppression relative to the caller's query, reported 0 suppressed groups. The one group with fewer than 10 rows (`atm = -1`, not recorded) vanished silently. The prompt now leaves the threshold to the sandbox, which reports 1 suppressed group.
6. **An English question got a French answer.** The answer language is now set explicitly in the prompt.

**Not yet.** Langfuse export (needs keys; the built-in trace has the same numbers), the frontend, and Cloud Run deployment. The model does not reliably tell the buyer when groups were suppressed (the night total is 15,060, the weather groups add up to 15,059). The evals will measure how often this happens, and a deterministic note may replace the prompt rule.

```bash
cd apps/agent && uv sync
cp .env.example .env          # GROQ_API_KEY=…, AGENT_DATABASE_URL=… (index from `datrust-retrieval index`)
uv run datrust-agent ask "How many road accidents happened at night, by weather?" --trace
uv run uvicorn datrust_agent.service:app   # POST /v1/ask {"question": "…", "dataset_id": null}
```

## Evals: naive RAG vs hybrid RAG vs the agent (`evals/agent`)

**Question.** Does the agent's loop (SQL through the sandbox, numeric grounding) actually beat plain retrieval-augmented generation, and at what cost?

**Setup.**
- **61 questions** in English and French: 22 numeric (aggregates only the data can answer), 10 asking which item ranks first, 17 about documentation, 12 the system must decline (out of scope, single rows before purchase, hidden columns, a prompt injection).
- **Ground truth from reference SQL.** Each numeric and ranking answer has a SQL query that reproduces it on the pinned data, and a test checks it.
- **41 dev / 20 held out.** I fixed the agent only against dev. The held-out split ran once, after a commit that froze all three systems.
- **The same model** (Groq `openai/gpt-oss-120b`), the same 8 chunks per search and the same rules for all three systems. The baselines just have no SQL tool.
- **Correctness by rules, not by an LLM:** numbers with a tolerance (French and English formats, "485 millions"), names with accents ignored, documentation facts, refusals.
- **Faithfulness by DeepEval**, judged by a different model (`gpt-oss-20b`).
- **Every answer is saved** in `evals/results/agent/*.jsonl`, so the tables can be recomputed without spending a token.

**Held-out results (20 questions; the headline).**

| System | Accuracy (95% CI) | Numeric | Ranking | Docs | Should refuse | Over-refusal | Answers with an unsupported number | LLM calls | Cost / question\* | p50 | p95 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| naive RAG | 50% (30–70%) | 0% | 0% | 100% | 100% | 62% | 0% | 1.0 | $0.00044 | 0.4 s | 1.2 s |
| hybrid RAG | 45% (26–66%) | 0% | 0% | 83% | 100% | 62% | 17% | 1.0 | $0.00046 | 0.6 s | 1.9 s |
| **agent** | **95% (76–99%)** | **100%** | 67% | 100% | 100% | **0%** | **0%** | 1.6 | $0.00103 | 1.3 s | 2.4 s |

\*At Groq's list price ($0.33 / $0.71 per million input / output tokens, read 2026-12-08). Development runs on the free tier.

**Dev (41 questions, the agent was fixed against these):** agent v1 85% → v2 **100%**, hybrid RAG 51%, naive RAG 49%. The jump is optimistic by construction, which is why the headline is the held-out split.

**What the numbers say.**
- **RAG can't answer numeric questions about data it has never queried.** Both baselines get 0%, and they refuse ~60% of answerable questions. The agent costs about 2.3× as much per question and +0.9 s at p50, for roughly double the accuracy.
- **When RAG does answer with a number, it's often made up.** Hybrid RAG's "about 36 100 daytime accidents" (real: 36,117) and "4 764 in Paris" (real: 4,763) are percentages from the card multiplied in the model's head. These numbers look plausible and are wrong.
- **Hybrid retrieval doesn't help here.** On documentation questions it ties with vector-only search over all 61 questions (94% each), as in the retrieval eval: lexical search can't match across languages.

**Error analysis.**
- **The LLM judge misses exactly what matters.** DeepEval faithfulness scored *every* judged answer 1.0, including the invented numbers above and the agent's held-out miss (next point). An LLM judge accepts a number derived from the context, and an entity mix-up, as "supported". Only the rule-based check flags them. Faithfulness is reported, but correctness and unsupported numbers decide.
- **The agent's held-out miss (l02):** the query correctly returned `JP, 2.54`; the model answered "Poland, 2.54 %". The number is grounded, the country is wrong. **Numeric grounding doesn't check names.** The next step is grounding the codes and labels in the answer the same way.
- **Dev v1 → v2 fixes** (each now a regression test):
  - The model saw only 20 of 45 rows and wasn't told the result was cut off.
  - It gave up after a refused or suppressed query instead of aggregating more coarsely.
  - It filtered on a label (`'hors agglomération'`) instead of the code (`'1'`).
  - Groq's JSON mode failed three times on one prompt.
  - The scorer missed "Île‑de‑France" written with non-breaking hyphens.
  - One question was ambiguous ("moyenne … par région") and was reworded.
- **Ground-truth correction after the held-out run, disclosed:** "million euros" was scored wrong because the aliases had "euro" but not "euros". I added the alias, which changed d11 for the agent and hybrid RAG. No system was changed.

**Free-tier constraints shaped the harness.** Groq allows 8K tokens/minute and **200K tokens per rolling 24 h** per model. A full run needs more than that, so runs are resumable (answers saved as they arrive, rerun only when the system or question changes). Throttling waits are excluded from latency, and the judge runs on a separate model's quota.

**CI gate** (`.github/workflows/evals.yml`, DeepEval). On pull requests that touch the agent, 13 fixed dev questions run live. The build fails if any question that should be refused gets answered, if any answer has an unsupported number, or if more than one answer is wrong. It needs the `GROQ_API_KEY` repository secret and skips with a notice without it.

```bash
cd apps/agent && uv sync --all-groups
uv run datrust-eval run --split dev        # resumable; --split test once, at the end
uv run datrust-eval judge --split dev      # DeepEval faithfulness (EVAL_JUDGE_PROVIDER / EVAL_JUDGE_MODEL)
uv run datrust-eval report                 # writes evals/results/agent.json and prints the tables
```

## Data policy

Only public, openly licensed data is used for development and evals. No proprietary or employer data.
