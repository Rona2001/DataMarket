"""
Shared test fixtures.

Tests run against a real Postgres (the production engine), never SQLite, so
UUID columns, enums and JSON behave as in production.

Database selection, in order:
  1. TEST_DATABASE_URL (CI sets it to a Postgres service container)
  2. an embedded Postgres started with `pgserver` (local dev, no Docker needed)

The environment is fixed BEFORE the app is imported: background tasks open
their own SessionLocal from DATABASE_URL, so overriding get_db alone would let
them reach whatever database .env points at. For the same reason, every
outbound integration key is blanked, so no test can send a real email or LLM call.
"""
import os
import tempfile
from unittest.mock import MagicMock, patch

import pytest


def _test_database_url() -> str:
    url = os.environ.get("TEST_DATABASE_URL")
    if url:
        return url
    try:
        import pgserver
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError(
            "No test database: set TEST_DATABASE_URL or `pip install -r requirements-dev.txt`"
        ) from exc
    srv = pgserver.get_server(os.path.join(tempfile.gettempdir(), "datrust-pgtest"), cleanup_mode="stop")
    from sqlalchemy import create_engine, text

    admin = create_engine(srv.get_uri(), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        if not conn.execute(text("SELECT 1 FROM pg_database WHERE datname = 'datrust_test'")).scalar():
            conn.execute(text("CREATE DATABASE datrust_test"))
    admin.dispose()
    return srv.get_uri().replace("/postgres?", "/datrust_test?")


TEST_DB_URL = _test_database_url()
if "test" not in TEST_DB_URL.rsplit("/", 1)[-1].split("?")[0]:
    raise RuntimeError(f"Refusing to run tests against a database whose name lacks 'test': {TEST_DB_URL}")

os.environ.update({
    "DATABASE_URL": TEST_DB_URL,
    "SECRET_KEY": "test-secret-key-for-tests-only-32-chars!",
    "STORAGE_BACKEND": "local",
    "LOCAL_STORAGE_DIR": tempfile.mkdtemp(prefix="datrust-storage-"),
    "STRIPE_SECRET_KEY": "sk_test_dummy",
    "STRIPE_WEBHOOK_SECRET": "whsec_dummy",
    # No real outbound calls from tests.
    "BREVO_API_KEY": "",
    "GROQ_API_KEY": "",
    "MISTRAL_API_KEY": "",
    "CHAT_PROVIDER": "groq",
    "SUPABASE_URL": "https://test.supabase.invalid",
    "SUPABASE_SERVICE_KEY": "",
})

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.db.migrate import run_migrations  # noqa: E402
from app.db.session import Base, SessionLocal, engine  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _schema():
    """Build the schema through the real migrations, exactly as production does."""
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    run_migrations(engine)
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def setup_database(_schema):
    """Empty every table after each test (much faster than recreating the schema)."""
    yield
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


# ── Fixtures ──────────────────────────────────────────────────────────────────

@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def buyer_data():
    return {
        "email": "buyer@test.com",
        "password": "Buyer1234",
        "full_name": "Test Buyer",
        "role": "buyer",
    }


@pytest.fixture
def seller_data():
    return {
        "email": "seller@test.com",
        "password": "Seller1234",
        "full_name": "Test Seller",
        "role": "seller",
    }


@pytest.fixture
def registered_buyer(client, buyer_data):
    res = client.post("/api/v1/auth/register", json=buyer_data)
    assert res.status_code == 201
    return res.json()


@pytest.fixture
def registered_seller(client, seller_data):
    res = client.post("/api/v1/auth/register", json=seller_data)
    assert res.status_code == 201
    return res.json()


@pytest.fixture
def buyer_token(client, registered_buyer, buyer_data):
    res = client.post("/api/v1/auth/login", data={
        "username": buyer_data["email"],
        "password": buyer_data["password"],
    })
    return res.json()["access_token"]


@pytest.fixture
def seller_token(client, registered_seller, seller_data):
    res = client.post("/api/v1/auth/login", data={
        "username": seller_data["email"],
        "password": seller_data["password"],
    })
    return res.json()["access_token"]


@pytest.fixture
def auth_buyer(buyer_token):
    return {"Authorization": f"Bearer {buyer_token}"}


@pytest.fixture
def auth_seller(seller_token):
    return {"Authorization": f"Bearer {seller_token}"}


@pytest.fixture
def sample_csv_bytes():
    """A small, PII-free CSV (aggregated housing figures) that passes verification."""
    content = (
        "commune,year,surface_m2,rooms,price_eur\n"
        "Paris,2024,48,2,512000\n"
        "Lyon,2024,65,3,298000\n"
        "Marseille,2023,72,3,231000\n"
    )
    return content.encode("utf-8")


@pytest.fixture
def pii_csv_bytes():
    """A CSV with direct identifiers: the publication gate must reject it."""
    content = (
        "id,full_name,email,phone\n"
        "1,Alice Martin,alice.martin@example.com,+33 6 12 34 56 78\n"
        "2,Bob Durand,bob.durand@example.com,+33 6 98 76 54 32\n"
        "3,Chloe Petit,chloe.petit@example.com,+33 7 11 22 33 44\n"
    )
    return content.encode("utf-8")


@pytest.fixture
def mock_storage():
    """Kept for test signatures: storage is the local backend, so nothing to mock."""
    yield None


@pytest.fixture
def mock_stripe():
    """Mock Stripe API calls."""
    with patch("app.core.stripe_client.stripe") as mock:
        intent = MagicMock()
        intent.id = "pi_test_123"
        intent.client_secret = "pi_test_123_secret_abc"
        intent.status = "requires_payment_method"
        mock.PaymentIntent.create.return_value = intent
        mock.PaymentIntent.retrieve.return_value = intent

        refund = MagicMock()
        refund.id = "re_test_123"
        refund.status = "succeeded"
        refund.amount = 1000
        mock.Refund.create.return_value = refund

        account = MagicMock()
        account.id = "acct_test_123"
        account.charges_enabled = True
        account.payouts_enabled = True
        account.details_submitted = True
        mock.Account.create.return_value = account
        mock.Account.retrieve.return_value = account

        link = MagicMock()
        link.url = "https://connect.stripe.com/onboarding/test"
        mock.AccountLink.create.return_value = link
        yield mock
