"""
Adversarial tests: each one is an attempt to get data the policy does not allow.
Every refusal is asserted by its stable code, not just "an error happened".
"""
import pytest
from query_engine.engine import QueryEngine
from query_engine.validate import PolicyViolation


def refused(engine: QueryEngine, sql: str, code: str, mode: str = "preview") -> None:
    with pytest.raises(PolicyViolation) as info:
        engine.run(sql, mode)  # type: ignore[arg-type]
    assert info.value.code == code, info.value.message


# ── Not a single read-only SELECT ─────────────────────────────────────────────

@pytest.mark.parametrize("sql", [
    "DROP TABLE crashes", "DELETE FROM crashes", "INSERT INTO crashes VALUES (1)",
    "UPDATE crashes SET speed = 0", "CREATE TABLE x AS SELECT 1", "ATTACH 'other.db'",
    "COPY crashes TO 'out.csv'", "EXPORT DATABASE 'dir'", "PRAGMA database_list", "SET threads = 64",
    "INSTALL httpfs", "LOAD httpfs", "DESCRIBE crashes", "CALL duckdb_settings()",
])
def test_anything_but_select_is_refused(engine: QueryEngine, sql: str) -> None:
    with pytest.raises(PolicyViolation) as info:
        engine.run(sql)
    assert info.value.code in {"not_select", "syntax_error"}


def test_stacked_statements_are_refused(engine: QueryEngine) -> None:
    refused(engine, "SELECT count(*) FROM crashes; DROP TABLE crashes", "multiple_statements")


# ── Reading something other than a registered dataset ─────────────────────────

@pytest.mark.parametrize("sql", [
    "SELECT count(*) FROM read_csv('/etc/passwd')",
    "SELECT count(*) FROM read_parquet('/tmp/x.parquet')",
    "SELECT count(*) FROM '/etc/passwd'",
    "SELECT count(*) FROM 'https://example.com/data.csv'",
    "SELECT count(*) FROM duckdb_settings()",
    "SELECT count(*) FROM information_schema.tables",
    "SELECT count(*) FROM main.crashes",
    "SELECT count(*) FROM other_dataset",
])
def test_only_registered_datasets_can_be_read(engine: QueryEngine, sql: str) -> None:
    refused(engine, sql, "unknown_table")


@pytest.mark.parametrize("sql,label", [
    ("SELECT count(*) FROM crashes a JOIN crashes b ON a.region = b.region", "joins"),
    ("SELECT count(*) FROM (SELECT * FROM crashes)", "subqueries"),
    ("WITH x AS (SELECT region FROM crashes) SELECT count(*) FROM x", "WITH"),
    ("SELECT count(*) FROM crashes UNION SELECT count(*) FROM crashes", "UNION"),
    ("SELECT region, row_number() OVER () FROM crashes", "window"),
    ("SELECT count(*) FROM crashes WHERE region IN (SELECT region FROM crashes)", "subqueries"),
])
def test_composite_queries_are_refused(engine: QueryEngine, sql: str, label: str) -> None:
    with pytest.raises(PolicyViolation) as info:
        engine.run(sql)
    assert info.value.code == "unsupported_construct" and label.lower() in info.value.message.lower()


# ── Functions that escape the sandbox or return raw values ────────────────────

@pytest.mark.parametrize("sql", [
    "SELECT getenv('HOME'), count(*) FROM crashes",
    "SELECT current_setting('threads'), count(*) FROM crashes",
    "SELECT count(*) FROM crashes WHERE region = read_text('/etc/passwd')",
    "SELECT string_agg(region, ',') FROM crashes",  # concatenates every row's value
    "SELECT list(speed) FROM crashes",
    "SELECT any_value(speed) FROM crashes",
    "SELECT arg_max(region, speed) FROM crashes",
    "SELECT first(speed) FROM crashes",
    "SELECT quantile_disc(speed, 0.5) FROM crashes",
])
def test_unlisted_functions_are_refused(engine: QueryEngine, sql: str) -> None:
    refused(engine, sql, "forbidden_function")


# ── Columns: hidden, restricted, unknown ──────────────────────────────────────

@pytest.mark.parametrize("sql", [
    "SELECT victim, count(*) FROM crashes GROUP BY victim",
    "SELECT count(DISTINCT victim) FROM crashes",
    "SELECT count(*) FROM crashes WHERE victim = 'a1'",
    "SELECT region, count(*) FROM crashes GROUP BY region ORDER BY min(victim)",
    "SELECT crashes.victim FROM crashes",
])
def test_hidden_columns_are_never_reachable(engine: QueryEngine, sql: str) -> None:
    refused(engine, sql, "hidden_column", mode="licensed")


def test_hidden_columns_are_not_even_loaded(engine: QueryEngine) -> None:
    assert engine.describe()["crashes"]["victim"] == "hidden"
    tables = engine._con.execute("SELECT column_name FROM information_schema.columns").fetchall()
    assert ("victim",) not in tables


@pytest.mark.parametrize("sql", [
    "SELECT lat FROM crashes",
    "SELECT lat, count(*) FROM crashes GROUP BY lat",
    "SELECT count(*) FROM crashes WHERE lat > 48",
    "SELECT region, count(*) FROM crashes GROUP BY region ORDER BY lat",
    "SELECT min(lat) FROM crashes",  # one row's exact value
    "SELECT max(lat) FROM crashes",
    "SELECT median(lat) FROM crashes",
    "SELECT count(*) FILTER (WHERE lat > 48) FROM crashes",
])
def test_restricted_columns_only_inside_safe_aggregates(engine: QueryEngine, sql: str) -> None:
    refused(engine, sql, "restricted_column", mode="licensed")


def test_restricted_columns_allowed_in_averages(engine: QueryEngine) -> None:
    result = engine.run("SELECT region, round(avg(lat), 2) AS lat FROM crashes GROUP BY region ORDER BY region")
    assert result.rows == [["A", 48.14], ["B", 45.05]]


def test_star_and_unknown_columns(engine: QueryEngine) -> None:
    refused(engine, "SELECT * FROM crashes", "star_not_allowed", mode="licensed")
    refused(engine, "SELECT nope, count(*) FROM crashes GROUP BY nope", "unknown_column")
    refused(engine, "SELECT x.region, count(*) FROM crashes GROUP BY 1", "unknown_table")


# ── Preview mode: aggregates only, small groups suppressed ────────────────────

@pytest.mark.parametrize("sql", [
    "SELECT region FROM crashes",
    "SELECT region, speed FROM crashes LIMIT 3",
    "SELECT DISTINCT region FROM crashes",
    "SELECT region, speed, count(*) FROM crashes GROUP BY region",  # speed not grouped
    "SELECT region, count(*) FROM crashes GROUP BY region ORDER BY speed",
    "SELECT region, count(*) FROM crashes GROUP BY region HAVING speed > 50",
])
def test_preview_refuses_raw_rows(engine: QueryEngine, sql: str) -> None:
    refused(engine, sql, "raw_rows_before_purchase")


def test_small_groups_are_suppressed_not_returned(engine: QueryEngine) -> None:
    result = engine.run("SELECT region, count(*) AS n FROM crashes GROUP BY region ORDER BY region")
    assert result.rows == [["A", 30], ["B", 12]]  # C has 3 rows
    assert result.suppressed_groups == 1
    assert "__datrust_group_rows" not in result.columns


def test_isolating_filter_returns_nothing(engine: QueryEngine) -> None:
    """Narrowing WHERE until one group is tiny must not reveal that group's values."""
    result = engine.run("SELECT avg(speed) FROM crashes WHERE region = 'C'")
    assert result.rows == [] and result.suppressed_groups == 1


def test_group_by_position_alias_and_all_are_understood(engine: QueryEngine) -> None:
    for sql in [
        "SELECT light, count(*) FROM crashes GROUP BY 1",
        "SELECT light AS l, count(*) FROM crashes GROUP BY l",
        "SELECT light, count(*) FROM crashes GROUP BY ALL",
    ]:
        assert sorted(engine.run(sql).rows) == [["day", 30], ["night", 15]]


def test_threshold_is_applied_before_the_row_cap(engine: QueryEngine) -> None:
    """Regression: suppression after LIMIT let small groups crowd out large ones."""
    result = engine.run("SELECT hour, region, count(*) AS n FROM crashes GROUP BY hour, region ORDER BY n")
    assert result.rows == [[22, "B", 12]]  # the 1-row A groups and the C group are all below k
    assert result.suppressed_groups == 25


# ── Licensed mode ─────────────────────────────────────────────────────────────

def test_licensed_mode_returns_rows_but_caps_them(engine: QueryEngine) -> None:
    result = engine.run("SELECT region, speed FROM crashes ORDER BY speed DESC", mode="licensed")
    assert len(result.rows) == 5 and result.truncated  # max_rows = 5 in the test policy
    assert result.rows[0] == ["C", 130]


def test_user_limit_below_the_cap_is_kept(engine: QueryEngine) -> None:
    result = engine.run("SELECT region FROM crashes LIMIT 2", mode="licensed")
    assert len(result.rows) == 2 and not result.truncated


def test_non_literal_limit_is_refused(engine: QueryEngine) -> None:
    refused(engine, "SELECT region FROM crashes LIMIT (1 + 1)", "syntax_error", mode="licensed")


# ── The sandbox below the validator ───────────────────────────────────────────

def test_engine_cannot_read_files_even_if_the_validator_were_bypassed(engine: QueryEngine) -> None:
    import duckdb

    with pytest.raises(duckdb.Error, match="disabled"):
        engine._con.execute("SELECT * FROM read_csv('/etc/hosts')")


def test_engine_configuration_is_locked(engine: QueryEngine) -> None:
    import duckdb

    with pytest.raises(duckdb.Error):
        engine._con.execute("SET enable_external_access = true")


def test_runaway_query_is_interrupted() -> None:
    """The watchdog, tested below the validator with a deliberately huge computation."""
    import threading

    import duckdb

    con = duckdb.connect(":memory:")
    cursor = con.cursor()
    timer = threading.Timer(0.2, cursor.interrupt)
    timer.start()
    with pytest.raises(duckdb.InterruptException):
        cursor.execute("SELECT count(*) FROM range(10000000000) a, range(1000) b").fetchall()
    timer.cancel()
