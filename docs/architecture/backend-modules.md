# Backend modules

- `app/main.py`: application composition, API versioning, and health endpoints.
- `app/core`: settings and cross-cutting configuration.
- `app/infrastructure/database.py`: TiDB-compatible SQLAlchemy metadata, engine/session boundary, and persistence models.
- `app/infrastructure/media`: future Cloudinary adapter boundary; credentials stay in environment variables.
- `tests`: isolated API behaviour tests.

Business use cases and routers are added only after the frontend contracts are approved.
