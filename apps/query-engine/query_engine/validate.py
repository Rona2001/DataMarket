"""
SQL policy check: parse with sqlglot, walk the AST, allow only what is listed.

Every rule is an allowlist, never a blocklist: a construct nobody thought of is
refused by default. The query that runs is re-generated from the checked AST
(never the caller's text), with the group-size column and the row cap added.

v1 deliberately refuses subqueries, CTEs, joins, set operations and window
functions: each widens what has to be reasoned about (and windows can return
row-level values such as LAG), for little gain in a pre-purchase preview.
"""
from __future__ import annotations

from dataclasses import dataclass

import sqlglot
from sqlglot import exp
from sqlglot.errors import ParseError

from query_engine.policy import AccessMode, DatasetPolicy, Registry

GROUP_ROWS = "__datrust_group_rows"

AGGREGATES: tuple[type[exp.Expression], ...] = (
    exp.Count, exp.Sum, exp.Avg, exp.Min, exp.Max, exp.Median,
    exp.Stddev, exp.StddevPop, exp.StddevSamp, exp.Variance, exp.VariancePop,
)
# Order statistics return one row's actual value: refused on restricted columns.
ORDER_STATISTICS: tuple[type[exp.Expression], ...] = (exp.Min, exp.Max, exp.Median)
SCALARS: tuple[type[exp.Expression], ...] = (
    exp.Round, exp.Abs, exp.Floor, exp.Ceil, exp.Lower, exp.Upper, exp.Length, exp.Concat,
    exp.Coalesce, exp.Nullif, exp.Greatest, exp.Least, exp.Cast, exp.TryCast, exp.Case, exp.If,
    exp.Year, exp.Month, exp.Day, exp.Extract, exp.TimestampTrunc, exp.DateTrunc, exp.TimeToStr,
)
# sqlglot models AND / OR / XOR as function nodes.
CONNECTORS: tuple[type[exp.Expression], ...] = (exp.And, exp.Or, exp.Xor)
ALLOWED_FUNCTIONS = AGGREGATES + SCALARS + CONNECTORS
REFUSED_NODES: dict[type[exp.Expression], str] = {
    exp.Subquery: "subqueries", exp.With: "WITH / CTEs", exp.Join: "joins",
    exp.Union: "UNION", exp.Intersect: "INTERSECT", exp.Except: "EXCEPT",
    exp.Window: "window functions", exp.Lateral: "LATERAL", exp.Unnest: "UNNEST",
    exp.Values: "VALUES", exp.Pivot: "PIVOT", exp.TableSample: "TABLESAMPLE",
    exp.Placeholder: "parameters", exp.Into: "SELECT INTO", exp.Lambda: "lambdas",
}


class PolicyViolation(Exception):
    """The query breaks a rule. `code` is stable and machine-readable (for the agent and the audit log)."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class Plan:
    dataset: DatasetPolicy
    sql: str  # re-generated from the checked AST
    mode: AccessMode
    group_rows_column: str | None  # present in preview mode
    row_cap: int
    suppressed_sql: str | None = None  # preview: counts the groups the threshold removed


def plan(sql: str, registry: Registry, mode: AccessMode) -> Plan:
    root = _parse_single_select(sql)
    _refuse_constructs(root)
    dataset, table_alias = _single_table(root, registry)
    _check_functions(root)
    aliases = {p.alias for p in root.expressions if isinstance(p, exp.Alias)}
    _check_columns(root, dataset, table_alias, aliases)
    cap = registry.limits.max_rows
    if mode != "preview":
        _apply_row_cap(root, cap)
        return Plan(dataset, root.sql(dialect="duckdb"), mode, None, cap)

    _check_aggregate_only(root, aliases)
    k = registry.limits.min_group_size
    root = root.select(exp.alias_(exp.Count(this=exp.Star()), GROUP_ROWS, quoted=True), append=True, copy=False)
    # How many groups the threshold removes: our own wrapper around the checked query.
    groups = root.copy()
    for arg in ("order", "limit", "offset"):
        groups.set(arg, None)
    suppressed = (
        exp.select(exp.Count(this=exp.Star()))
        .from_(groups.subquery("g"))
        .where(exp.LT(this=exp.column(GROUP_ROWS, quoted=True), expression=exp.Literal.number(k)))
    )
    # The threshold runs inside the query, before LIMIT, so the cap never hides a large group.
    root = root.having(exp.GTE(this=exp.Count(this=exp.Star()), expression=exp.Literal.number(k)), copy=False)
    _apply_row_cap(root, cap)
    return Plan(dataset, root.sql(dialect="duckdb"), mode, GROUP_ROWS, cap, suppressed.sql(dialect="duckdb"))


# ── Statement shape ───────────────────────────────────────────────────────────

def _parse_single_select(sql: str) -> exp.Select:
    try:
        statements = [s for s in sqlglot.parse(sql, dialect="duckdb") if s is not None]
    except ParseError as exc:
        raise PolicyViolation("syntax_error", f"could not parse the query: {exc}") from exc
    if len(statements) != 1:
        raise PolicyViolation("multiple_statements", "exactly one statement is allowed")
    root = statements[0]
    for kind, label in ((exp.Union, "UNION"), (exp.Intersect, "INTERSECT"), (exp.Except, "EXCEPT")):
        if isinstance(root, kind):
            raise PolicyViolation("unsupported_construct", f"{label} is not allowed")
    if not isinstance(root, exp.Select):
        raise PolicyViolation("not_select", f"only SELECT is allowed, got {type(root).__name__.upper()}")
    return root


def _refuse_constructs(root: exp.Select) -> None:
    for node in root.walk():
        for kind, label in REFUSED_NODES.items():
            if isinstance(node, kind):
                raise PolicyViolation("unsupported_construct", f"{label} are not allowed")
        if isinstance(node, exp.Select) and node is not root:
            raise PolicyViolation("unsupported_construct", "subqueries are not allowed")
        if isinstance(node, exp.Star) and not isinstance(node.parent, exp.Count):
            raise PolicyViolation("star_not_allowed", "SELECT * is not allowed: name the columns")


def _single_table(root: exp.Select, registry: Registry) -> tuple[DatasetPolicy, str]:
    tables = list(root.find_all(exp.Table))
    if len(tables) != 1:
        raise PolicyViolation("unsupported_construct", "query exactly one dataset")
    table = tables[0]
    # A function (read_csv(...)) or a quoted path ('x.csv') is not a registered name.
    if not isinstance(table.this, exp.Identifier) or table.args.get("db") or table.args.get("catalog"):
        raise PolicyViolation("unknown_table", "only catalog datasets can be queried, by their id")
    dataset = registry.datasets.get(table.name)
    if dataset is None:
        raise PolicyViolation("unknown_table", f"unknown dataset '{table.name}'")
    return dataset, table.alias_or_name


# ── Functions and columns ─────────────────────────────────────────────────────

def _check_functions(root: exp.Select) -> None:
    for func in root.find_all(exp.Func):
        if not isinstance(func, ALLOWED_FUNCTIONS):
            name = func.name if isinstance(func, exp.Anonymous) else func.sql_name()
            raise PolicyViolation("forbidden_function", f"function {name.upper()} is not allowed")


def _aggregate_ancestor(node: exp.Expression) -> exp.Expression | None:
    return node.find_ancestor(*AGGREGATES)


def _check_columns(root: exp.Select, dataset: DatasetPolicy, table_alias: str, aliases: set[str]) -> None:
    for column in root.find_all(exp.Column):
        if column.table and column.table not in (table_alias, dataset.name):
            raise PolicyViolation("unknown_table", f"unknown table qualifier '{column.table}'")
        access = dataset.access(column.name)
        if access is None:
            if column.name in aliases and not column.table:
                continue  # reference to a projection alias (ORDER BY / HAVING)
            raise PolicyViolation("unknown_column", f"unknown column '{column.name}'")
        if access == "hidden":
            raise PolicyViolation("hidden_column", f"column '{column.name}' is not available")
        if access == "restricted":
            agg = _aggregate_ancestor(column)
            if agg is None:
                raise PolicyViolation(
                    "restricted_column", f"column '{column.name}' can only be used inside an aggregate"
                )
            if isinstance(agg, ORDER_STATISTICS):
                raise PolicyViolation(
                    "restricted_column", f"MIN/MAX/MEDIAN would reveal a single value of '{column.name}'"
                )


# ── Preview: aggregates only ──────────────────────────────────────────────────

def _check_aggregate_only(root: exp.Select, aliases: set[str]) -> None:
    projections = list(root.expressions)
    if not any(p.find(*AGGREGATES) for p in projections):
        raise PolicyViolation(
            "raw_rows_before_purchase", "before purchase, queries must aggregate (COUNT, SUM, AVG, ...)"
        )
    grouped = _grouped_columns(root, projections, aliases)
    clauses = [*projections, root.args.get("having"), root.args.get("order")]
    for clause in clauses:
        if clause is None:
            continue
        for column in clause.find_all(exp.Column):
            if _aggregate_ancestor(column) is not None or column.name in grouped:
                continue
            if column.name in aliases and not column.table:
                continue
            raise PolicyViolation(
                "raw_rows_before_purchase",
                f"column '{column.name}' must be aggregated or listed in GROUP BY before purchase",
            )


def _grouped_columns(root: exp.Select, projections: list[exp.Expression], aliases: set[str]) -> set[str]:
    group = root.args.get("group")
    if group is None:
        return set()
    if group.args.get("all"):  # DuckDB GROUP BY ALL: every non-aggregated projection
        keys = [p for p in projections if not p.find(*AGGREGATES)]
    else:
        keys = []
        by_alias = {p.alias: p for p in projections if isinstance(p, exp.Alias)}
        for key in group.expressions:
            if isinstance(key, exp.Literal) and key.is_int:  # GROUP BY 1
                index = int(key.this) - 1
                if not 0 <= index < len(projections):
                    raise PolicyViolation("syntax_error", f"GROUP BY position {key.this} is out of range")
                key = projections[index]
            elif isinstance(key, exp.Column) and not key.table and key.name in by_alias:
                key = by_alias[key.name]
            keys.append(key)
    for key in keys:
        if key.find(*AGGREGATES):
            raise PolicyViolation("syntax_error", "aggregates cannot be grouped on")
    return {c.name for key in keys for c in key.find_all(exp.Column)}


def _apply_row_cap(root: exp.Select, cap: int) -> None:
    """Fetch at most cap + 1 rows so truncation is detectable."""
    offset = root.args.get("offset")
    if offset is not None and not (isinstance(offset.expression, exp.Literal) and offset.expression.is_int):
        raise PolicyViolation("syntax_error", "OFFSET must be a whole number")
    limit = root.args.get("limit")
    if limit is not None:
        value = limit.expression
        if not (isinstance(value, exp.Literal) and value.is_int):
            raise PolicyViolation("syntax_error", "LIMIT must be a whole number")
        if int(value.this) <= cap:
            return
    root.limit(cap + 1, copy=False)
