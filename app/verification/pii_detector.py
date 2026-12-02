"""
PII Detector: scans dataset columns for personally identifiable information.

Two layers:
  1. Column-name heuristics: keywords matched against the column's word tokens
     (split on separators and camelCase), never as raw substrings, so "age"
     flags `age` and `user_age` but not `average` or `percentage`.
  2. Content patterns, evaluated value by value (never on a joined string, which
     let patterns match across neighbouring values):
       - email, French phone: searched inside each value (catches free text)
       - card numbers, IBANs, French social-security numbers: checksum-validated
         (Luhn, mod 97), so random digit strings do not count
       - international phones, IPv4, passports: the whole value must match, and
         a meaningful share of the column must match
     Date and period values (ISO dates, months, weeks, quarters, dd/mm/yyyy) are
     skipped: a date alone is not personal data. Birth dates are caught by the
     column name instead.

Every flag blocks publication (see BLOCKING_PII_RISK), so precision matters as
much as recall. Returns a structured report used by the quality scorer.
"""
import re

import pandas as pd

# ── Column-name keywords ──────────────────────────────────────────────────────
# Multi-word keywords use "_" and match a contiguous run of tokens.

PII_COLUMN_KEYWORDS = {
    "high": [
        "ssn", "social_security", "nss", "passport", "national_id",
        "carte_identite", "credit_card", "card_number", "iban", "bic",
        "password", "mot_de_passe", "secret", "token",
    ],
    "medium": [
        "email", "mail", "phone", "tel", "mobile", "fax",
        "address", "adresse", "street", "rue", "zip", "postal",
        "ip", "ip_address", "device_id", "mac_address",
        "first_name", "last_name", "prenom", "nom", "full_name",
        "date_of_birth", "dob", "birth", "naissance", "age",
        "salary", "salaire", "income", "revenue",
        "health", "medical", "diagnosis", "condition", "disease",
        "religion", "political", "sexuality", "ethnic",
    ],
}

# "nom" is a surname on its own, but "nom_commune" / "nom_region" name a place or thing.
_NOM_NOT_PERSON = {
    "commune", "communes", "departement", "region", "ville", "pays", "produit", "produits",
    "entreprise", "societe", "etablissement", "station", "site", "zone", "projet", "variable",
}

# ── Content patterns ──────────────────────────────────────────────────────────

_EMAIL = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
# French numbers: 0X XX XX XX XX, +33 / 0033 prefix. Digit boundaries stop matches inside longer numbers.
_PHONE_FR = re.compile(r"(?<![\d+])(?:(?:\+|00)33[\s.\-]?|0)[1-9](?:[\s.\-]?\d{2}){4}(?!\d)")
# International: must start with + or 00; 8 to 15 digits (E.164).
_PHONE_INTL = re.compile(r"(?:\+|00)\d[\d\s\-().]{6,}\d")
_IPV4 = re.compile(r"(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)")
_PASSPORT = re.compile(r"[A-Z]{1,2}\d{6,9}")
# Card numbers: issuer prefix + length (Visa 13/16/19, Mastercard 16, Amex 15), then Luhn.
# Prefix and length matter: SIREN/SIRET company numbers are Luhn-valid too.
_CARD = re.compile(r"4(?:\d{12}|\d{15}|\d{18})|(?:5[1-5]\d{2}|2(?:2[2-9]\d|[3-6]\d{2}|7[01]\d|720))\d{12}|3[47]\d{13}")
_IBAN = re.compile(r"[A-Z]{2}\d{2}[A-Z0-9]{11,30}")
_FR_SSN = re.compile(r"[12]\s?\d{2}\s?(?:0[1-9]|1[0-2]|[2-9]\d)\s?(?:\d{2}|2[AB])\s?\d{3}\s?\d{3}\s?\d{2}")

# Dates and periods: skipped before any digit-based pattern.
_DATE_LIKE = re.compile(
    r"\d{4}-\d{2}(?:-\d{2})?(?:[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+\-]\d{2}:?\d{2})?)?"  # ISO date/datetime/month
    r"|\d{4}-?W\d{2}(?:-?\d)?"  # ISO week
    r"|\d{4}-?Q[1-4]"  # quarter
    r"|\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}"  # dd/mm/yyyy and variants
    r"|\d{4}[/.]\d{1,2}[/.]\d{1,2}"  # yyyy/mm/dd
)

# Share of scanned values that must fully match a loose pattern before the column is flagged.
_LOOSE_MIN_SHARE = 0.3

_HIGH_RISK_TYPES = {"email", "french_ssn", "credit_card", "iban", "passport"}


# ── Main scanner ──────────────────────────────────────────────────────────────

def scan_for_pii(df: pd.DataFrame, sample_size: int = 500) -> dict:
    """
    Scan a DataFrame for PII. Samples rows to keep it fast.

    Returns:
        {
          "pii_detected": bool,
          "risk_level": "none" | "low" | "medium" | "high",
          "flagged_columns": [ { "column", "risk_level", "pii_types", "match_count" } ],
          "summary": "..."
        }
    """
    sample = df.head(sample_size)
    flagged_columns = []
    overall_risk = "none"

    for col in sample.columns:
        col_flags = _check_column(sample[col], str(col))
        if col_flags:
            flagged_columns.append({"column": col, **col_flags})
            if col_flags["risk_level"] == "high":
                overall_risk = "high"
            elif col_flags["risk_level"] == "medium" and overall_risk != "high":
                overall_risk = "medium"
            elif col_flags["risk_level"] == "low" and overall_risk == "none":
                overall_risk = "low"

    pii_detected = len(flagged_columns) > 0

    summary_parts = []
    if not pii_detected:
        summary_parts.append("No PII patterns detected.")
    else:
        types = set()
        for fc in flagged_columns:
            types.update(fc.get("pii_types", []))
        summary_parts.append(
            f"Potential PII found in {len(flagged_columns)} column(s): "
            f"{', '.join(sorted(types))}."
        )
        if overall_risk == "high":
            summary_parts.append(
                "HIGH RISK: Dataset likely contains directly identifying information. "
                "GDPR compliance review strongly recommended before publishing."
            )
        elif overall_risk == "medium":
            summary_parts.append(
                "MEDIUM RISK: Dataset may contain quasi-identifying information. "
                "Consider anonymization or pseudonymization."
            )

    return {
        "pii_detected": pii_detected,
        "risk_level": overall_risk,
        "flagged_columns": flagged_columns,
        "summary": " ".join(summary_parts),
    }


# ── Column names ──────────────────────────────────────────────────────────────

def _tokens(column: str) -> list[str]:
    """'lastName' -> ['last', 'name']; 'Email Address' -> ['email', 'address']."""
    spaced = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", column)
    return [t for t in re.split(r"[^a-z0-9]+", spaced.lower()) if t]


def _keyword_in(tokens: list[str], keyword: str) -> bool:
    parts = keyword.split("_")
    n = len(parts)
    return any(tokens[i:i + n] == parts for i in range(len(tokens) - n + 1))


def _name_keywords(column: str) -> tuple[list[str], str]:
    tokens = _tokens(column)
    for level in ("high", "medium"):
        hits = [k for k in PII_COLUMN_KEYWORDS[level] if _keyword_in(tokens, k)]
        if "nom" in hits and _NOM_NOT_PERSON.intersection(tokens):
            hits.remove("nom")
        if hits:
            return [f"column_name:{k}" for k in hits], level
    return [], "none"


# ── Content ───────────────────────────────────────────────────────────────────

def _luhn_ok(number: str) -> bool:
    digits = [int(d) for d in number if d.isdigit()]
    if not 13 <= len(digits) <= 19:
        return False
    total = 0
    for i, d in enumerate(reversed(digits)):
        if i % 2:
            d = d * 2 - 9 if d > 4 else d * 2
        total += d
    return total % 10 == 0


def _iban_ok(value: str) -> bool:
    rearranged = value[4:] + value[:4]
    numeric = "".join(str(int(ch, 36)) for ch in rearranged)
    return int(numeric) % 97 == 1


def _fr_ssn_ok(value: str) -> bool:
    compact = value.replace(" ", "").upper().replace("2A", "19").replace("2B", "18")
    if len(compact) != 15 or not compact.isdigit():
        return False
    return 97 - int(compact[:13]) % 97 == int(compact[13:])


def _phone_digits_ok(value: str) -> bool:
    return 8 <= sum(ch.isdigit() for ch in value) <= 15


def _content_matches(values: list[str]) -> dict[str, int]:
    """Number of values matching each PII type."""
    counts: dict[str, int] = {}
    loose: dict[str, int] = {}

    def hit(kind: str, bucket: dict[str, int]) -> None:
        bucket[kind] = bucket.get(kind, 0) + 1

    scanned = 0
    for raw in values:
        value = raw.strip()
        if not value:
            continue
        scanned += 1
        # Strong signals: searched inside the value, one occurrence is enough.
        if _EMAIL.search(value):
            hit("email", counts)
        if _DATE_LIKE.fullmatch(value):
            continue  # a date or period: no digit-based pattern applies
        if _PHONE_FR.search(value):
            hit("phone_fr", counts)
        digits_only = re.sub(r"[ \-]", "", value)
        if digits_only.isdigit() and _CARD.fullmatch(digits_only) and _luhn_ok(digits_only):
            hit("credit_card", counts)
        compact = value.replace(" ", "").upper()
        if _IBAN.fullmatch(compact) and _iban_ok(compact):
            hit("iban", counts)
        if _FR_SSN.fullmatch(value) and _fr_ssn_ok(value):
            hit("french_ssn", counts)
        # Loose signals: the whole value must match; judged on the column's share below.
        if _PHONE_INTL.fullmatch(value) and _phone_digits_ok(value):
            hit("phone_intl", loose)
        if _IPV4.fullmatch(value):
            hit("ip_address", loose)
        if _PASSPORT.fullmatch(value):
            hit("passport", loose)

    for kind, n in loose.items():
        if scanned and n / scanned >= _LOOSE_MIN_SHARE:
            counts[kind] = n
    return counts


def _check_column(series: pd.Series, column: str) -> dict | None:
    pii_types, risk_level = _name_keywords(column)
    match_count = 0

    if series.dtype == object:
        values = series.dropna().astype(str).head(200).tolist()
        for pii_type, n in _content_matches(values).items():
            pii_types.append(pii_type)
            match_count += n
            if pii_type in _HIGH_RISK_TYPES:
                risk_level = "high"
            elif risk_level != "high":
                risk_level = "medium"

    if not pii_types:
        return None

    return {
        "risk_level": risk_level,
        "pii_types": sorted(set(pii_types)),
        "match_count": match_count,
    }
