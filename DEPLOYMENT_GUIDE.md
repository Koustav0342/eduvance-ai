# EDUVANCE AI — Local & Render Deployment Guide

## Hosting on Render (`render.yaml` Blueprint)

### What `render.yaml` Provisions
1. **`eduvance-postgres`** — Managed PostgreSQL database (`plan: free`).
2. **`eduvance-api`** — Dockerized FastAPI backend (`backend/Dockerfile` with Python 3.12, `tesseract-ocr`, `libpq5`, and automatic `alembic upgrade head`).
3. **`eduvance-web`** — Vite/React Static Site (`frontend/dist`) with SPA rewrite `/* -> /index.html` and automatic `VITE_API_HOST` binding via Render `fromService`.

> **Important Storage Note:** Free-tier Render web services use `/tmp/eduvance_uploads` (files reset when the container restarts). To persist uploaded PDFs/notes long-term, configure S3 / Cloudflare R2 (`STORAGE_PROVIDER=s3`) or upgrade `eduvance-api` to `plan: starter` and uncomment the `disk:` mount in `render.yaml`.

### Deploy Steps
1. **Commit and push your clean repo to GitHub** (see `.gitignore` & `backend/.dockerignore` — local `.venv/`, `*.db`, and `node_modules/` are excluded automatically):
   ```bash
   git add -A
   git commit -m "Ready for Render deployment"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. In Render Dashboard, click **New + → Blueprint**, select your GitHub repo, and click **Apply**.
3. Wait for `eduvance-postgres`, `eduvance-api`, and `eduvance-web` to build.
4. *(Optional)* In `eduvance-api → Environment`, set `LLM_PROVIDER=gemini` and add `GEMINI_API_KEY` (or `openai` + `OPENAI_API_KEY`) and click **Save Changes**.
5. Verify `GET https://<your-api-service>.onrender.com/health` returns `"status": "healthy"`, `"database": "connected"`, and `"ocr_tesseract_available": true`.

---

## Local Development Setup

### Backend (`127.0.0.1:8012`)
```bash
cd backend
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8012
```

### Frontend (`127.0.0.1:5173`)
```powershell
cd frontend
npm install
$env:API_PROXY_TARGET="http://127.0.0.1:8012"; npm run dev -- --port 5173 --host 127.0.0.1
```
