# CollegeVision AI — Automated Facial Recognition Attendance System

Full-stack institutional face-recognition attendance management system built with **FastAPI**, **InsightFace (SCRFD + ArcFace 512-D embeddings)**, **React**, **Tailwind CSS**, and **MySQL**.

---

## Key Features

- **Administrator Console:** Student registration & biometric enrollment, custom batch creation & management, faculty account management, timetable/academic setup, attendance reports/exports, authentication audit logs, and read-only **Scanner Test Mode**.
- **Faculty Portal:** Clean dashboard overview, dedicated session setup & locked live attendance capture flow, real cosine similarity match reporting, present/absent rosters with manual overrides, posted session registers, allotted subjects, and profile view.
- **Security:** Argon2id password hashing, JWT Bearer authentication with token versioning & lockouts, environment-driven secrets & CORS policy, and strict exclusion of secrets/biometrics from version control.

---

## Project Structure

```text
ATTENDANCE_FACE/
├── ai/                      # Recognition models, weights & bulk enrollment scripts
├── backend/                 # FastAPI REST API, SQLAlchemy models & route modules
├── frontend/                # React + Vite + Tailwind CSS application
│   ├── src/                 # Components, context, API client & types
│   ├── .env.example         # Frontend environment template
│   └── package.json
├── scripts/                 # Operational scripts (create_admin, reset_database, bat helpers)
├── tests/                   # Automated security & isolation tests
├── bulk_enrollment/         # CSV template & photo drop zone (photos gitignored)
├── data/                    # Runtime data directory (private biometrics gitignored)
├── backups/                 # Local SQL dumps & archived secret backups (gitignored)
├── legacy/                  # Archived old route backups & unused mock backend (gitignored)
├── .env.example             # Unified backend environment template
├── requirements.txt         # Python dependencies
├── run_backend.bat          # Windows backend launcher
└── start_full_system.bat    # Windows full-stack launcher
```

---

## Deployment Setup

### 1. Environment Variables
Copy `.env.example` to `.env` in the project root and set real values:
```bash
cp .env.example .env
```
Required settings:
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (or a single `DATABASE_URL`)
- `JWT_SECRET_KEY` — at least 64 random hex characters:
  ```bash
  python -c "import secrets; print(secrets.token_hex(32))"
  ```
- `CORS_ORIGINS` — comma-separated origins allowed to call the API (e.g. `https://attendance.yourcollege.edu`)
- `APP_ENV=production` and `ENABLE_API_DOCS=false` for production deployments
- `PRIVATE_DATA_DIR` — path to persistent biometric storage (`embeddings.npz`, `students.json`, `enrollment/`) on Linux/Docker/cloud hosts

For the frontend, copy `frontend/.env.example` to `frontend/.env` if hosting on a separate origin and set `VITE_API_BASE_URL` (never put secrets in `VITE_*` variables).

### 2. Database Initialization
Create the MySQL database and either restore your backup dump or run `backend/init_db.py`:
```sql
CREATE DATABASE face_attendance CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```
To create the initial administrator interactively when the database is empty:
```bash
python scripts/create_admin.py
```

### 3. Run Backend
```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

### 4. Build & Serve Frontend
```bash
cd frontend
npm install
npm run build
```
Serve `frontend/dist/` behind a reverse proxy (Nginx/Caddy/Vercel/Netlify) and proxy `/api` to the FastAPI backend (or set `VITE_API_BASE_URL` before running `npm run build`).
