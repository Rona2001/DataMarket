from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    alerts,
    auth,
    badge,
    billing,
    chat,
    contact,
    datasets,
    favorites,
    payments,
    reports,
    requests,
    reviews,
    sellers,
    users,
    verification,
)
from app.core.config import settings
from app.db.session import Base, engine
from app.models import alert, dataset, dataset_request, favorite, purchase, quality_report, review, subscription, user  # noqa: F401 — registers models with Base

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Secure GDPR-compliant dataset marketplace API",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Create DB tables on startup (runs alembic-free) ───────────────────────────
@app.on_event("startup")
def create_tables():
    Base.metadata.create_all(bind=engine)

# ── Routes ────────────────────────────────────────────────────────────────────
API_PREFIX = "/api/v1"

app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(datasets.router, prefix=API_PREFIX)
app.include_router(verification.router, prefix=API_PREFIX)
app.include_router(payments.router, prefix=API_PREFIX)
app.include_router(reports.router, prefix=API_PREFIX)
app.include_router(requests.router, prefix=API_PREFIX)
app.include_router(alerts.router, prefix=API_PREFIX)
app.include_router(badge.router, prefix=API_PREFIX)
app.include_router(sellers.router, prefix=API_PREFIX)
app.include_router(reviews.router, prefix=API_PREFIX)
app.include_router(chat.router, prefix=API_PREFIX)
app.include_router(favorites.router, prefix=API_PREFIX)
app.include_router(contact.router, prefix=API_PREFIX)
app.include_router(billing.router, prefix=API_PREFIX)

# ── Local object storage (dev/tests only, never in production) ─────────────────
if settings.STORAGE_BACKEND == "local":
    import os

    from fastapi.staticfiles import StaticFiles

    from app.core.storage import LocalStorage

    os.makedirs(settings.LOCAL_STORAGE_DIR, exist_ok=True)
    app.mount(LocalStorage.URL_PREFIX, StaticFiles(directory=settings.LOCAL_STORAGE_DIR), name="local-storage")

# ── Health check ──────────────────────────────────────────────────────────────
@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok", "version": settings.APP_VERSION}

# ── Dev entry point ───────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
