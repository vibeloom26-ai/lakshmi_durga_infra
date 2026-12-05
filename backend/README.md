# Backend API

Run this service independently from the frontend.

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install --upgrade pip
pip install -r requirements-dev.txt
Copy-Item .env.example .env
```

Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and a long random `JWT_SECRET` in `.env`. Add Cloudinary values when image uploads are enabled.

Apply database migrations only after confirming the TiDB database is reachable:

```powershell
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

API documentation: `http://127.0.0.1:8000/api/docs`.
