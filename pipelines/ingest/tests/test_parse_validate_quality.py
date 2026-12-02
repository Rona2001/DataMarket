from datetime import date
from pathlib import Path

import pandas as pd
import pytest
from datrust_ingest.manifest import Source
from datrust_ingest.parse import ParseError, coerce, parse
from datrust_ingest.quality import grade, score
from datrust_ingest.validate import validate

FIXTURES = Path(__file__).parent / "fixtures"


def test_sdmx_is_renamed_typed_and_invalid_values_counted(sdmx_source: Source) -> None:
    parsed = parse(sdmx_source, (FIXTURES / "sdmx.csv").read_bytes())
    frame = parsed.frame
    assert list(frame.columns) == ["geo", "period", "value", "flag"]
    assert frame["period"].iloc[0] == pd.Timestamp("2024-01-01")
    assert parsed.invalid["value"] == 1  # "n/a" is present but not a number
    assert parsed.source_meta["publisher_last_update"] == "02/12/26 11:00:00"


def test_worldbank_aggregates_without_iso3_get_the_world_bank_code(worldbank_source: Source) -> None:
    frame = parse(worldbank_source, (FIXTURES / "worldbank.json").read_bytes()).frame
    assert frame["iso3"].tolist() == ["JPN", "XD", "XY"]
    assert frame["value"].isna().tolist() == [False, False, True]


def test_paginated_worldbank_response_is_refused(worldbank_source: Source) -> None:
    payload = b'[{"pages": 2}, []]'
    with pytest.raises(ParseError, match="paginated"):
        parse(worldbank_source, payload)


def test_french_csv_decimal_comma_and_dropped_columns(csv_source: Source) -> None:
    parsed = parse(csv_source, (FIXTURES / "fr.csv").read_bytes())
    assert parsed.frame["conso"].tolist() == [21345.5, 24010.0, 22001.9]
    assert "geo_shape" not in parsed.frame.columns and parsed.extra_columns == []


@pytest.mark.parametrize(
    ("values", "kind", "invalid"),
    [(["1", "2.5", "x"], "integer", 2), (["1999", "3000", ""], "year", 1), (["2024-01", "2024-13"], "month", 1)],
)
def test_coercion_counts_values_that_do_not_fit(values: list[str], kind: str, invalid: int) -> None:
    _, bad = coerce(pd.Series(values), kind)  # type: ignore[arg-type]
    assert bad == invalid


def test_validation_errors_and_warnings(sdmx_source: Source) -> None:
    parsed = parse(sdmx_source, (FIXTURES / "sdmx.csv").read_bytes())
    result = validate(sdmx_source, parsed)
    # 1 invalid value out of 4 = 25%: above the 5% tolerance, so it blocks the dataset.
    assert not result.ok and any("not coercible" in e for e in result.errors)

    parsed.frame = pd.concat([parsed.frame, parsed.frame.iloc[[0]]])
    parsed.invalid["value"] = 0
    result = validate(sdmx_source, parsed)
    assert result.duplicate_keys == 1 and any("duplicate rows" in e for e in result.errors)


def test_row_count_outside_expected_range_is_an_error(csv_source: Source) -> None:
    narrow = csv_source.model_copy(update={"expected_rows": csv_source.expected_rows.model_copy(update={"min": 5})})
    result = validate(narrow, parse(narrow, (FIXTURES / "fr.csv").read_bytes()))
    assert any("expected between 5" in e for e in result.errors)


def test_quality_is_deterministic_and_ignores_optional_columns(worldbank_source: Source) -> None:
    parsed = parse(worldbank_source, (FIXTURES / "worldbank.json").read_bytes())
    validation = validate(worldbank_source, parsed)
    first = score(worldbank_source, parsed, validation, as_of=date(2023, 6, 1))
    assert first == score(worldbank_source, parsed, validation, as_of=date(2023, 6, 1))
    # `value` is optional, so its null does not cost completeness.
    assert first["dimensions"]["completeness"] == 100.0
    assert first["dimensions"]["timeliness"] == 100.0  # 2022 data, snapshot mid-2023

    stale = score(worldbank_source, parsed, validation, as_of=date(2028, 1, 1))
    assert 0 < stale["dimensions"]["timeliness"] < 100 and stale["score"] < first["score"]


def test_grades() -> None:
    assert [grade(v) for v in (95, 85, 70, 55, 10)] == ["A", "B", "C", "D", "E"]
