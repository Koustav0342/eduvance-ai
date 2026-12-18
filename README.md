# বর্ধমানের পুজো পরিক্রমা ২০২৬ — Bardhaman Durga Puja Parikrama 2026

> **"শহরের অলিগলি, আলোর মেলা, ঢাকের তালে মায়ের আগমনী।"**  
> A full-stack Bengali-first (with English toggle) digital festival guide, pandal discovery platform, smart road-route planner, GIS map, food & cafe directory, tourist sightseeing guide, 2026 Panjika calendar, and verification-backed admin CMS for **Bardhaman (Burdwan), Purba Bardhaman, West Bengal**.

---

## Live Deployment & Links

- **Live Website (Hosted on Render):** [https://eduvance-web.onrender.com](https://eduvance-web.onrender.com)
- **Local Web App (Next.js):** `http://localhost:3000`
- **Local API Server (FastAPI + Swagger Docs):** `http://127.0.0.1:8000` • `http://127.0.0.1:8000/docs`

---

## Core Features

| Module | Route | Highlights |
| :--- | :--- | :--- |
| **Editorial Homepage** | `/` | Luxury Sharodotsav collector-edition parchment & royal velvet theme, rotating Alpona mandala, live DB metrics, interactive **1433 BS Bengali Calendar**, curated circuit modals, unified temples/travel spotlight, Sitabhog/Mihidana showcase, 16-quote Sharadiya carousel, and continuous Dhak audio player. |
| **Top 30 Bardhaman Pandals** | `/pandals`, `/pandals/[slug]` | 30 distinct Bardhaman-town committees with OpenStreetMap Nominatim locality coordinates, road distances from Burdwan Railway Station (`BWN`), verification badges, and honest fallbacks for unverified 2026 themes/photos. |
| **Smart GPS Short-Route Studio** | `/routes` | Choose starting point via **GPS**, **Click Anywhere on Map**, or Bardhaman presets; browse **Pujo Pandals** and **Tour Places/Temples** separately sorted by distance; optimize shortest road sequences across 5 modes, insert food breaks, print timelines, or launch multi-stop **Google Maps** navigation. |
| **Full Bardhaman GIS Map** | `/map` | GPS & map-click origin picker, separated nearby Pandals & Tour Places checklists with one-click shortest-route calculation, complete 30-pandal parikrama overlay, toggleable layers for **24 Food/Cafe/Sweet spots (`🍽`)** and **13 Temples & Travel Places (`🏛`)**, with Google Maps JS & Leaflet OpenStreetMap parity. |
| **Food, Cafes & Sweets** | `/food` | Verified Bardhaman sweet shops (GI-tagged **Sitabhog & Mihidana** since 1904 — Ganesh, Bhairab, Deshbandhu, Soudamini, Radhaballav), famous cafes (Gol Table, Cafellery, 7th Heaven, Just Baked, Dui Prithibi, Bakechapters), biryani, and street food with one-click `"Add Food Stop"` route integration. |
| **Temples, Thakur Baris & Travel** | `/tourist-places` | Unified directory with filter tabs grouping **7 Historic Temples & Thakur Baris** (Sarbamangala Mata Bari, 108 Shiva Temples, Rajbari Lakshminarayan Jiu, Radhaballav & Shyam Sundar, Kankaleshwari, Kamalakanta Kalibari, Bardhamaneshwar) and **6 Sightseeing Places** (Curzon Gate, Krishnasayar Eco Park, Ramnabagan, Golapbag, Science Centre, Sher Afghan Tomb). |
| **2026 Puja Schedule** | `/schedule` | Verified Bisuddha Siddhanta Panjika 2026 (1433 BS) dates & tithi timings from Mahalaya (Oct 10) through Vijaya Dashami (Oct 21), including Sandhi Puja (`10:28 AM – 11:16 AM IST`). |
| **Gallery & Cultural Stories** | `/gallery`, `/stories` | CC-licensed Wikimedia Commons photography with attribution & lightbox, plus cited essays on Bardhaman's royal and barowari Puja heritage. |
| **Travel Guide & Search** | `/travel-guide`, Global Search | Burdwan Junction arrival/toto/walking guidance and instant Bengali + English autocomplete search across pandals, localities, themes, and food. |
| **Continuous Dhak Audio Player** | Floating (`শুনুন পুজোর সুর`) | Persistent loop playback across navigation with Wikimedia Commons CC-licensed Dhak/Shankha recordings and multi-layered Web Audio API Dhak+Kansor synthesis fallback. |
| **Admin Verification CMS** | `/admin` | Protected by PBKDF2-SHA256 + HMAC-signed sessions; full CRUD for pandals, restaurants, quotes, verification statuses (`verified`, `partially_verified`, `unverified`, `archived`), audit logs, and direct image uploads. |

---

## Architecture & Tech Stack

```
bardhaman-durga-puja-parikrama/
├── frontend/          # Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Leaflet
├── backend/           # FastAPI (Python 3.14), SQLAlchemy 2.x, Alembic Migrations (23 tables), Pydantic v2
├── data/              # Researched JSON datasets (pandals, restaurants, routes, schedules, tourist_places, stories, sources)
├── docs/              # API reference (docs/API.md) & Deployment guide (docs/DEPLOYMENT.md)
├── scripts/           # Local Windows launcher (scripts/start_local.ps1)
├── render.yaml        # Render Free Tier Blueprint (API + Web + PostgreSQL)
└── .env.example       # Environment variable template
```

---

## Local Development Setup

### 1. Backend (FastAPI + SQLite / PostgreSQL)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python -m app.database.seed
uvicorn app.main:app --reload --port 8000
```
Run backend tests:
```bash
pytest -v
```

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

> **Quick Start (Windows):** Run `scripts\start_local.ps1` after setup to launch both `http://127.0.0.1:8000` and `http://localhost:3000`.

---

## Environment Configuration (`.env.example`)

- `DATABASE_URL` — Defaults locally to SQLite; automatically receives Render PostgreSQL connection string in production.
- `AUTH_SECRET`, `ADMIN_DEFAULT_USERNAME`, `ADMIN_DEFAULT_PASSWORD` — Admin authentication settings.
- `GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `GOOGLE_DIRECTIONS_API_KEY`, `GOOGLE_PLACES_API_KEY` — Optional Google Maps Platform keys. When omitted, the app transparently runs interactive OpenStreetMap + Leaflet GIS and OSRM road routing.

---

## Render Deployment (`render.yaml`) & Git Upload

1. Initialize or link your GitHub repository and push the `main` branch:
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. In the [Render Dashboard](https://dashboard.render.com/), click **New → Blueprint** and select your GitHub repository.
3. Render automatically creates and connects:
   - `bardhaman-puja-db` (PostgreSQL Free Tier)
   - `bardhaman-puja-api` (FastAPI Python service — runs `pip install -r requirements.txt && alembic upgrade head && python -m app.database.seed`)
   - `bardhaman-puja-web` (Next.js frontend — `NEXT_PUBLIC_API_URL` is auto-wired to `bardhaman-puja-api`)
4. *(Optional)* In Render Environment Variables, add `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (on `bardhaman-puja-web`) and `GOOGLE_MAPS_API_KEY` / `GOOGLE_DIRECTIONS_API_KEY` (on `bardhaman-puja-api`) to switch on Google Maps JS API & Directions API.
5. Sign in at `/admin` and open **Account Security** to set your personal owner username & password.

---

## License & Attribution

- Source code licensed under the [MIT License](LICENSE).
- Geographic data & road routing powered by OpenStreetMap / Nominatim / OSRM and Google Maps Platform.
- Cultural media & audio sourced from Wikimedia Commons under Creative Commons (`CC BY` / `CC BY-SA`) licenses with full attribution.
