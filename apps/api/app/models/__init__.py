"""
Model registry.

Importing this package imports every model module, so Base.metadata always
knows every table. Alembic autogenerate, the startup migration and the tests
all depend on that; a model that is not registered silently gets no table.
"""
from app.models import (  # noqa: F401
    alert,
    chat,
    dataset,
    dataset_request,
    favorite,
    purchase,
    quality_report,
    review,
    subscription,
    user,
)
