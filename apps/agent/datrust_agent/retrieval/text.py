"""Text normalisation shared by indexing and querying (the two must match exactly)."""
import unicodedata


def fold(text: str) -> str:
    """Lowercase and strip accents: 'Électricité' -> 'electricite'. Postgres `unaccent` is not
    available everywhere (embedded test server), so folding happens here, on both sides."""
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch)).lower()
