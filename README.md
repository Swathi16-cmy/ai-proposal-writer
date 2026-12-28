# AI Proposal Writer

**[Live demo](https://ai-proposal-writer-wocl.onrender.com)** · [Portfolio](https://balaswathi-portfolio.vercel.app)

[![CI](https://github.com/Swathi16-cmy/ai-proposal-writer/actions/workflows/ci.yml/badge.svg)](https://github.com/Swathi16-cmy/ai-proposal-writer/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-SQLAlchemy-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![JWT](https://img.shields.io/badge/Auth-JWT%20%2B%20bcrypt-black?logo=jsonwebtokens)

A full-stack web app that turns structured client and project details into a polished,
ten-section business proposal using AI, then lets you review, edit, approve and export it as a PDF.
Built for freelancers, agencies and sales teams who need to respond to leads quickly.

**Flow:** Login → enter project details → generate with AI → review/edit → approve → download PDF.

### Highlights

- **FastAPI REST backend** with JWT authentication, bcrypt password hashing and per-user authorization checks
- **AI generation** via the Anthropic API with a strict JSON contract, plus an automatic offline fallback generator, so the app runs end to end without an API key
- **Version history** for every AI generation and manual edit, with preview and restore
- **PDF export** with ReportLab and a bundled Unicode font (₹ and non-Latin text render correctly)
- **React dashboard** with analytics, clients, templates and light/dark themes
- **17 automated API tests** (pytest) run on every push by GitHub Actions

No Docker required to develop: it runs directly with Python and Node.js. A `Dockerfile` is included for deployment.

## Live demo

**Try it: https://ai-proposal-writer-wocl.onrender.com** (register any email to start; the free server may take up to a minute to wake up)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Swathi16-cmy/ai-proposal-writer)

The app deploys to [Render](https://render.com) for free with the included `render.yaml` Blueprint:
one Docker web service (FastAPI API and React frontend on a single URL) plus a free PostgreSQL database.

1. Click **Deploy to Render** above (or Render dashboard → **New → Blueprint** → choose this repository).
2. When asked for `ANTHROPIC_API_KEY`, leave it **blank** for a public demo. The app then uses its built-in
   template generator, so every feature works and no API credits can be spent by visitors.
3. Click **Apply**. The first build takes a few minutes; the app is then live at `https://ai-proposal-writer-xxxx.onrender.com`.

Free-plan notes: the service sleeps after 15 minutes without traffic (the next visit takes about a minute to wake it),
and Render's free PostgreSQL expires after 30 days. For a database that doesn't expire, create a free one at
[neon.tech](https://neon.tech) and paste its connection string into the service's `DATABASE_URL` setting.

Run the same container locally:

```bash
docker build -t ai-proposal-writer .
docker run -p 8000:8000 -e DATABASE_URL=postgresql://user:pass@host:5432/db -e SECRET_KEY=$(openssl rand -hex 32) ai-proposal-writer
```

---

## Stack

| Layer      | Technology |
|------------|------------|
| Frontend   | React 18 + Vite, React Router |
| Backend    | FastAPI (Python) |
| Database   | PostgreSQL (SQLAlchemy ORM) |
| AI         | Anthropic API, with an automatic offline fallback generator |
| PDF export | ReportLab |
| Auth       | JWT (python-jose) + bcrypt password hashing |

## Project structure

```
ai-proposal-writer/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, startup
│   │   ├── config.py            # Settings (reads .env)
│   │   ├── database.py          # SQLAlchemy engine/session
│   │   ├── models.py            # User, Proposal, ProposalVersion
│   │   ├── schemas.py           # Pydantic request/response models
│   │   ├── security.py          # Password hashing + JWT
│   │   ├── ai_service.py        # AI prompt + fallback generator
│   │   ├── pdf_service.py       # ReportLab PDF builder
│   │   └── routers/
│   │       ├── auth.py          # /auth/register, /auth/login, /auth/me
│   │       └── proposals.py     # /proposals/* CRUD + generate + pdf
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── pages/                # Login, Register, Dashboard, Proposals, CreateProposal, ProposalWorkspace,
│   │   │                         # Clients, ClientDetail, Templates, TemplateDetail, Analytics, Settings
│   │   ├── components/           # Layout (sidebar + top bar), ThemeToggle, ConfirmDialog, Charts, Icon, ...
│   │   ├── context/              # AuthContext, ThemeContext (light/dark/system), ToastContext
│   │   ├── lib/                  # format helpers, client grouping, proposal templates
│   │   ├── api/client.js         # fetch wrapper for the backend API
│   │   └── styles/               # theme.css (light + dark design tokens) + app.css
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
├── start-backend.sh              # convenience script (creates venv, installs deps, runs uvicorn)
├── start-frontend.sh             # convenience script (npm install, runs vite dev server)
└── README.md
```

---

## Prerequisites

- **Python 3.10+**
- **Node.js 18+** and npm
- **PostgreSQL** installed and running locally (or access to any Postgres instance)

Check what you have:

```bash
python3 --version
node --version
psql --version
```

---

## 1. Set up the database

Open `psql` (or any Postgres client) and create a database and user:

```sql
CREATE USER proposal_user WITH PASSWORD 'proposal_pass';
CREATE DATABASE proposal_writer OWNER proposal_user;
```

If you already have a Postgres instance (local, cloud, etc.), you can skip this and
just point `DATABASE_URL` at it in step 2 instead.

---

## 2. Run the backend

### Option A — convenience script

```bash
cd ai-proposal-writer
./start-backend.sh
```

This creates a virtual environment, installs dependencies, copies `.env.example` to
`.env` on first run, and starts the API on `http://localhost:8000`.

### Option B — manual steps

```bash
cd ai-proposal-writer/backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env             # then edit DATABASE_URL, SECRET_KEY, ANTHROPIC_API_KEY, etc.

uvicorn app.main:app --reload --port 8000
```

Database tables are created automatically on startup. Once running:
- API base: `http://localhost:8000`
- Interactive docs (Swagger UI): `http://localhost:8000/docs`

**Before running**, open `backend/.env` and confirm `DATABASE_URL` matches the
database you created in step 1, e.g.:

```
DATABASE_URL=postgresql://proposal_user:proposal_pass@localhost:5432/proposal_writer
```

---

## 3. Run the frontend

Open a **second terminal** (keep the backend running in the first one).

### Option A — convenience script

```bash
cd ai-proposal-writer
./start-frontend.sh
```

### Option B — manual steps

```bash
cd ai-proposal-writer/frontend
npm install
cp .env.example .env             # defaults to http://localhost:8000, edit if your API runs elsewhere
npm run dev
```

Open `http://localhost:5173` in your browser, register an account, and start
creating proposals.

---

## AI generation — with or without an API key

`ai_service.py` builds a strict prompt that instructs the model to:
- organize the client's own facts (price, timeline, requirements) into the ten
  proposal sections, without inventing numbers or commitments that weren't provided
- return structured JSON matching the section schema used throughout the app

If `ANTHROPIC_API_KEY` is left blank in `backend/.env` (or the AI call fails for any
reason — no network, invalid key, rate limit), the backend automatically falls back
to a deterministic, template-based generator (`_template_fallback` in `ai_service.py`)
that produces a complete, correctly-structured proposal from the same input. This
means the whole app — including generate, edit, approve, and PDF export — is fully
testable and demoable without any external API key.

To use it with real AI output, set in `backend/.env`:

```
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-6
```

Output limits scale with the Length setting (3000 / 5000 / 8000 tokens). If the AI call fails or is cut off, the app falls back to the template **and tells the user**.

To use a different provider entirely, replace the body of `_call_anthropic()` in
`backend/app/ai_service.py` with a call to your provider of choice, keeping the same
JSON-in/JSON-out contract.

---

## What's in the app (navigation)

| Page | Route | What it does |
|------|-------|--------------|
| Dashboard | `/` | Greeting, clickable stat cards, pipeline bar, "needs your attention" list, recent proposals |
| Proposals | `/proposals` | Search, status filter chips, sort, table/card view, duplicate and delete (filters live in the URL) |
| Create Proposal | `/proposals/new` | Form with live summary; can be pre-filled from a template or a client |
| Proposal workspace | `/proposals/:id` | Tabs: **Document** (edit, regenerate, approve, PDF, copy text, outline), **Details** (edit the client/project facts), **History** (preview and restore any version) |
| Clients | `/clients`, `/clients/:key` | Clients are derived automatically from your proposals; detail page shows stats, history and "New proposal for this client" |
| Templates | `/templates`, `/templates/:id` | Six starter briefs (website, e-commerce, mobile, branding, SEO, custom software) |
| Analytics | `/analytics` | Approval rate, average value/timeline, status donut, proposals per month, top clients, tone mix |
| Settings | `/settings` | Edit profile, theme (Light / Dark / System), change password, export all data as JSON |

The sun/moon button in the top bar (and on the login screens) toggles light/dark. The choice is saved in
`localStorage` and applied before first paint, so there is no flash on reload.

## Core features implemented

- User registration and login (JWT auth, bcrypt password hashing)
- Dashboard with proposal statistics (total, draft, generated/edited, approved, pipeline value)
- Create Proposal form capturing client + project facts
- AI proposal generation, structured into 10 sections
- Editable proposal preview (edit any section inline)
- Regenerate, with tone (professional / friendly / formal / persuasive) and length (short / standard / detailed) controls
- Version history per proposal (every AI generation and manual save is stored)
- PDF export (ReportLab) of the current approved/edited content
- Human approval step before a proposal is considered final
- Light / dark / system theme, toast notifications, confirm dialogs, responsive layout with a mobile drawer
- Duplicate a proposal (copy needs re-approval), edit a proposal's facts after creation, restore an older version
- Profile editing and password change
- Authorization checks so one user cannot read or modify another user's proposals
- Clear warning in the UI (and a "Template draft" label in version history) whenever the built-in template was used instead of AI
- Input validation: non-negative budget, sane timeline, section text only, status changed only via generate/edit/approve
- PDF export uses a bundled Unicode font (DejaVu Sans), so symbols like ₹ and non-Latin text render correctly

## API reference

| Method | Path                          | Description |
|--------|-------------------------------|--------------|
| POST   | `/auth/register`              | Create an account, returns a JWT |
| POST   | `/auth/login`                 | Log in, returns a JWT |
| GET    | `/auth/me`                    | Current user |
| PUT    | `/auth/me`                    | Update full name / company |
| POST   | `/auth/change-password`       | Change password (needs the current one) |
| GET    | `/proposals/stats`            | Dashboard statistics |
| POST   | `/proposals`                  | Create a proposal |
| GET    | `/proposals`                  | List the current user's proposals (includes client company/email, tone, length, has_content) |
| GET    | `/proposals/{id}`             | Get one proposal |
| PUT    | `/proposals/{id}`             | Update proposal fields |
| DELETE | `/proposals/{id}`             | Delete a proposal |
| POST   | `/proposals/{id}/generate`    | Generate (or regenerate) with AI |
| POST   | `/proposals/{id}/duplicate`   | Copy a proposal (and its current content) into a new one |
| PUT    | `/proposals/{id}/content`     | Save manual edits to the current draft |
| POST   | `/proposals/{id}/approve`     | Mark a proposal as approved |
| GET    | `/proposals/{id}/versions`    | Version history |
| GET    | `/proposals/{id}/pdf`         | Download the current draft as a PDF |

Full interactive docs (Swagger UI) are always available at `/docs` while the backend is running.

## Troubleshooting

- **`psycopg2` fails to install / build errors on Linux** — install Postgres dev headers first, e.g. `sudo apt install libpq-dev` (Debian/Ubuntu) or `brew install postgresql` (macOS).
- **`connection to server ... failed`** — Postgres isn't running, or `DATABASE_URL` in `backend/.env` doesn't match your database's user/password/host/port.
- **Frontend loads but API calls fail / CORS errors** — check `VITE_API_BASE_URL` in `frontend/.env` matches where the backend is actually running, and `FRONTEND_ORIGIN` in `backend/.env` matches where the frontend is running.
- **Port already in use** — change `--port 8000` (backend) or run `npm run dev -- --port 5174` (frontend), and update the corresponding `.env` values.

## Running the tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest                      # uses a throwaway SQLite file
TEST_DATABASE_URL=postgresql://proposal_user:proposal_pass@localhost:5432/proposal_writer pytest   # run this one before releasing
```

SQLite is more lenient than Postgres (it accepts non-UUID ids and oversized numbers), so the Postgres run is the one that counts. The suite makes no network calls; the AI client is mocked.

## Notes on production readiness

This is a demo-ready MVP matching the scope in the project document. Before going to
production, consider:
- Replacing `Base.metadata.create_all()` in `main.py` with proper Alembic migrations
- Adding rate limiting / request size limits around `/proposals/{id}/generate`
- Rotating `SECRET_KEY` and storing secrets in a secrets manager rather than `.env`
- Adding refresh tokens / shorter-lived access tokens
- Adding frontend tests (Vitest/RTL); backend tests are in `backend/tests`
- Setting `ENVIRONMENT=production` in `backend/.env` (the app then refuses to start with the default `SECRET_KEY`)
- Currency is still hard-coded to USD (`$`) in the form, dashboard and PDF
- Running the frontend as a production build (`npm run build`) served behind a real web server (Nginx, Caddy, etc.) rather than the Vite dev server

---

## Author

**Bala Swathi**, Python Backend Developer · Guntur, Andhra Pradesh, India

- Portfolio: [balaswathi-portfolio.vercel.app](https://balaswathi-portfolio.vercel.app)
- GitHub: [@Swathi16-cmy](https://github.com/Swathi16-cmy)
- LinkedIn: [linkedin.com/in/balaswathi](https://www.linkedin.com/in/balaswathi/)
- Email: [swathibala16@gmail.com](mailto:swathibala16@gmail.com)
