# Render Production Deployment Guide

## 1. Blueprint Overview (`render.yaml`)
`render.yaml` provisions three coordinated Render resources on the **Free** plan by default (zero credit card required):
1. **`eduvance-postgres`**: Managed PostgreSQL database (`eduvance`, `plan: free`).
2. **`eduvance-api`**: Dockerized FastAPI web service (`backend/Dockerfile`, includes `tesseract-ocr`, `libpq5`, and runs `alembic upgrade head` automatically before starting Uvicorn on `$PORT`).
3. **`eduvance-web`**: Static React/Vite bundle (`frontend/dist`) with SPA rewrite `/* -> /index.html`, automatically wired to `eduvance-api` via `fromService` (`VITE_API_HOST`).

> **Persistent Uploads Option:** On the Free tier, `LOCAL_STORAGE_DIR` points to `/tmp/eduvance_uploads` (ephemeral across container restarts). For persistent file uploads across restarts, either configure S3 / Cloudflare R2 (`STORAGE_PROVIDER=s3`), or upgrade `eduvance-api` to `plan: starter` and uncomment the `disk:` block in `render.yaml`.

## 2. Step-by-Step Hosting on Render
1. **Push this repository to GitHub:**
   ```bash
   git add -A
   git commit -m "Prepare EDUVANCE AI for Render deployment"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **Create Blueprint in Render Dashboard:**
   - Open [https://dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint**.
   - Connect your GitHub account and select your repository.
   - Render detects `render.yaml` automatically and previews `eduvance-postgres`, `eduvance-api`, and `eduvance-web`.
   - Click **Apply**.
3. **Optional Environment Variables (`eduvance-api`):**
   - `LLM_PROVIDER`: Set to `gemini` or `openai` (defaults to `none` for source-grounded extractive mode).
   - `GEMINI_API_KEY` or `OPENAI_API_KEY`: Add your API key in Render Environment if enabling an external LLM.
   - `CORS_ORIGIN_REGEX`: Already set to `^https://.*\.onrender\.com$` in `render.yaml` so renamed `.onrender.com` URLs work without CORS errors (add custom domains to `CORS_ORIGINS` if used).

## 3. Health Verification
Once both `eduvance-api` and `eduvance-web` finish deploying:
- Visit `https://<your-api-host>/health` → expects `"status": "healthy"`, `"database": "connected"`, and `"ocr_tesseract_available": true`.
- Open `https://<your-web-host>/` → verify Landing Page, create an account or launch the Sample Engineering Workspace.
