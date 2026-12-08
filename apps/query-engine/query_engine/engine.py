"""
Execution on a locked-down, in-memory DuckDB.

Defence in depth: the validator is the first wall, not the only one.
  1. Hidden columns are never loaded: a validator bug still cannot reach them.
  2. After loading, external access (files, network) and extension
     auto-install/load are disabled and the configuration is locked, so even a
     query that slipped past the validator cannot read a file or change a setting.
  3. Memory and thread limits; a watchdog interrupts queries past the timeout.
  4. Preview mode drops any group covering fewer than `min_group_size` rows,
     after execution, so the threshold holds whatever the query computed.
  5. Row cap, with truncation reported.
"""
from __future__ import annotations

import datetime as dt
import decimal
import threading
import time
from dataclasses import dataclass, field
from typing import Any

import duckdb

from query_engine.policy import AccessMode, Registry
from query_engine.validate import PolicyViolation, plan


class QueryTimeout(Exception):
    """The query ran longer than the policy allows and was interrupted."""


class QueryFailed(Exception):
    """The query passed the policy but DuckDB rejected it (type error, bad cast...)."""


@dataclass
class QueryResult:
    dataset: str
    mode: AccessMode
    columns: list[str]
    rows: list[list[Any]]
    suppressed_groups: int
    truncated: bool
    executed_sql: str
    elapsed_ms: float
    notes: list[str] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return {
            "dataset": self.dataset, "mode": self.mode, "columns": self.columns, "rows": self.rows,
            "row_count": len(self.rows), "suppressed_groups": self.suppressed_groups,
            "truncated": self.truncated, "executed_sql": self.executed_sql,
            "elapsed_ms": self.elapsed_ms, "notes": self.notes,
        }


def _json_safe(value: Any) -> Any:
    if isinstance(value, decimal.Decimal):
        return float(value)
    if isinstance(value, dt.datetime | dt.date):
        return value.isoformat()
    return value


class QueryEngine:
    def __init__(self, registry: Registry) -> None:
        self.registry = registry
        limits = registry.limits
        self._con = duckdb.connect(":memory:", config={
            "threads": limits.threads,
            "memory_limit": limits.memory_limit,
            "autoinstall_known_extensions": False,
            "autoload_known_extensions": False,
        })
        for name, dataset in registry.datasets.items():
            columns = ", ".join(f'"{c}"' for c in dataset.loadable)
            self._con.execute(
                f'CREATE TABLE "{name}" AS SELECT {columns} FROM read_parquet(?)', [str(dataset.parquet)]
            )
        self._con.execute("SET enable_external_access = false")
        self._con.execute("SET lock_configuration = true")

    def run(self, sql: str, mode: AccessMode = "preview") -> QueryResult:
        """Check `sql` against the policy, then execute it. Raises PolicyViolation, QueryTimeout, QueryFailed."""
        checked = plan(sql, self.registry, mode)
        start = time.perf_counter()
        cursor = self._con.cursor()
        timed_out = threading.Event()

        def interrupt() -> None:
            timed_out.set()
            cursor.interrupt()

        watchdog = threading.Timer(self.registry.limits.timeout_s, interrupt)
        watchdog.start()
        try:
            cursor.execute(checked.sql)
            columns = [d[0] for d in cursor.description or []]
            raw = cursor.fetchmany(checked.row_cap + 1)
            suppressed = 0
            if checked.suppressed_sql:
                cursor.execute(checked.suppressed_sql)
                counted = cursor.fetchone()
                suppressed = int(counted[0]) if counted else 0
        except duckdb.InterruptException as exc:
            raise QueryTimeout(f"query exceeded {self.registry.limits.timeout_s}s") from exc
        except duckdb.Error as exc:
            if timed_out.is_set():
                raise QueryTimeout(f"query exceeded {self.registry.limits.timeout_s}s") from exc
            raise QueryFailed(str(exc).splitlines()[0]) from exc
        finally:
            watchdog.cancel()
            cursor.close()
        elapsed = round((time.perf_counter() - start) * 1000, 1)

        truncated = len(raw) > checked.row_cap
        rows = [list(r) for r in raw[: checked.row_cap]]
        notes: list[str] = []
        if checked.group_rows_column:
            index = columns.index(checked.group_rows_column)
            k = self.registry.limits.min_group_size
            # Second check: the HAVING clause already enforces k; a group below k here is a bug.
            if any(r[index] < k for r in rows):
                raise QueryFailed("internal check failed: a group below the minimum size reached the result")
            rows = [r[:index] + r[index + 1:] for r in rows]
            columns = columns[:index] + columns[index + 1:]
            if suppressed:
                notes.append(f"{suppressed} group(s) covering fewer than {k} rows were suppressed")
        if truncated:
            notes.append(f"result truncated to {checked.row_cap} rows")
        return QueryResult(
            dataset=checked.dataset.name, mode=mode, columns=columns,
            rows=[[_json_safe(v) for v in r] for r in rows], suppressed_groups=suppressed,
            truncated=truncated, executed_sql=checked.sql, elapsed_ms=elapsed, notes=notes,
        )

    def describe(self) -> dict[str, dict[str, str]]:
        """What a caller may query: datasets and the access level of each column."""
        return {name: dict(d.columns) for name, d in self.registry.datasets.items()}


__all__ = ["PolicyViolation", "QueryEngine", "QueryFailed", "QueryResult", "QueryTimeout"]
