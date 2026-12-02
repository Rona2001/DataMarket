"""
PII detector precision and recall.

Every flag blocks publication (BLOCKING_PII_RISK), so a false positive turns a
legitimate dataset away. These cases come from real failures: ISO dates read as
phone numbers, and column-name keywords matched inside unrelated words.
"""
import pandas as pd
import pytest

from app.verification.pii_detector import scan_for_pii


def flagged(df: pd.DataFrame) -> list[str]:
    return [c["column"] for c in scan_for_pii(df)["flagged_columns"]]


# ── Must NOT be flagged ───────────────────────────────────────────────────────

@pytest.mark.parametrize(
    "values",
    [
        [f"2024-{m:02d}-{d:02d}" for m in range(1, 4) for d in range(1, 29)],  # ISO dates
        [f"{y}-{m:02d}" for y in (2022, 2023, 2024) for m in range(1, 13)],  # year-month
        [f"2024-W{w:02d}" for w in range(1, 53)],  # ISO weeks
        [f"2024-Q{q}" for q in range(1, 5)] * 5,  # quarters
        [f"{d:02d}/03/2024" for d in range(1, 29)],  # dd/mm/yyyy observation dates
        [f"2024-03-{d:02d}T08:30:00" for d in range(1, 29)],  # ISO datetimes
    ],
    ids=["iso-date", "year-month", "iso-week", "quarter", "dd-mm-yyyy", "iso-datetime"],
)
def test_date_columns_are_not_pii(values):
    assert flagged(pd.DataFrame({"period": values})) == []


def test_numeric_codes_are_not_joined_into_phone_numbers():
    # Previously values were joined with spaces, so "100234 100235 ..." matched a phone pattern.
    df = pd.DataFrame({"sku": [str(100234 + i) for i in range(50)], "qty": [str(i) for i in range(50)]})
    assert flagged(df) == []


@pytest.mark.parametrize(
    "column",
    ["average_price", "percentage", "description", "hotel_rooms", "storage_gb",
     "page_views", "shipping_days", "nominal_value", "economy_class", "nom_commune"],
)
def test_keywords_do_not_match_inside_other_words(column):
    assert flagged(pd.DataFrame({column: ["a", "b", "c"]})) == []


def test_aggregated_open_data_table_passes():
    df = pd.DataFrame({
        "region": ["Bretagne", "Normandie", "Corse"] * 10,
        "month": [f"2023-{m:02d}" for m in range(1, 11)] * 3,
        "consumption_mwh": [1234.5 + i for i in range(30)],
        "average_price_eur": [0.21] * 30,
    })
    assert scan_for_pii(df)["risk_level"] == "none"


# ── Must STILL be flagged ─────────────────────────────────────────────────────

@pytest.mark.parametrize(
    "column",
    ["first_name", "lastName", "Email Address", "phone_number", "tel", "birth_date",
     "date_of_birth", "client_ip", "age", "user_age", "iban", "prenom", "nom", "adresse_postale"],
)
def test_personal_column_names_are_flagged(column):
    assert flagged(pd.DataFrame({column: ["x", "y", "z"]})) == [column]


@pytest.mark.parametrize(
    "values",
    [
        ["06 12 34 56 78", "07.98.76.54.32", "0612345678"],
        ["+33 6 12 34 56 78", "+33612345678", "0033 6 12 34 56 78"],
        ["+44 20 7946 0958", "+1 (415) 555-0132", "+49 30 901820"],
    ],
    ids=["fr-national", "fr-international", "international"],
)
def test_phone_numbers_in_neutral_column_are_flagged(values):
    assert flagged(pd.DataFrame({"contact": values})) == ["contact"]


def test_email_inside_free_text_is_flagged_high():
    notes = ["delivered on time"] * 99 + ["write to alice.martin@example.com for access"]
    result = scan_for_pii(pd.DataFrame({"notes": notes}))
    assert result["risk_level"] == "high"
    assert flagged(pd.DataFrame({"notes": notes})) == ["notes"]


def test_phone_inside_free_text_is_flagged():
    notes = ["ok"] * 50 + ["call me back on 06 12 34 56 78 please"]
    assert flagged(pd.DataFrame({"remarks": notes})) == ["remarks"]


def test_valid_card_number_flagged_but_luhn_failure_is_not():
    assert flagged(pd.DataFrame({"ref": ["4111111111111111", "5500005555555559"]})) == ["ref"]
    assert flagged(pd.DataFrame({"ref": ["4111111111111112", "5500005555555550"]})) == []


def test_company_registry_numbers_are_not_cards():
    # SIREN (9 digits) and SIRET (14 digits) are Luhn-valid but identify companies, not people.
    df = pd.DataFrame({"siret": ["73282932000074", "55210055400013", "44306184100047"],
                       "siren": ["732829320", "552100554", "443061841"]})
    assert flagged(df) == []


def test_card_numbers_with_spaces_are_flagged():
    assert flagged(pd.DataFrame({"ref": ["4111 1111 1111 1111", "3782 822463 10005"]})) == ["ref"]


def test_valid_iban_flagged_but_checksum_failure_is_not():
    assert flagged(pd.DataFrame({"ref": ["FR7630006000011234567890189", "DE89370400440532013000"]})) == ["ref"]
    assert flagged(pd.DataFrame({"ref": ["FR7630006000011234567890188", "DE89370400440532013001"]})) == []


def test_ipv4_addresses_flagged():
    assert flagged(pd.DataFrame({"source": ["192.168.1.1", "10.0.0.42", "172.16.0.1"]})) == ["source"]
