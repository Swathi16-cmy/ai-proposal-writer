import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .config import settings, INSECURE_SECRETS
from .database import Base, engine
from . import models  # noqa: F401 (ensures models are registered on Base)
from .routers import auth, proposals

logger = logging.getLogger("proposal_writer")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.SECRET_KEY in INSECURE_SECRETS:
        if settings.ENVIRONMENT.lower() == "production":
            raise RuntimeError("SECRET_KEY is still the default value. Set a strong random SECRET_KEY before running in production.")
        logger.warning("SECRET_KEY is the default dev value. Set a strong random one (openssl rand -hex 32) before deploying.")
    # For a fresh demo/dev setup. For production, use Alembic migrations instead.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="AI Proposal Writer API",
    description="Backend API for generating, editing and exporting client proposals with AI assistance.",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(proposals.router)


@app.get("/health", tags=["health"])
def health_check():
    return {"status": "ok"}


# --- Optional: serve the built React frontend from this same app (used by the Docker image) ---
# Set FRONTEND_DIST to the Vite build folder. Real files (JS, CSS, favicon) are served as-is.
# Browser page loads (Accept: text/html) get index.html so React Router can handle routes such as
# /proposals that share a path with the API; the frontend's own fetch calls never ask for HTML,
# so they still reach the API.
_API_DOCS = {"/docs", "/redoc", "/openapi.json", "/docs/oauth2-redirect"}


def _frontend_dir() -> Path | None:
    raw = os.environ.get("FRONTEND_DIST", "").strip()
    if not raw:
        return None
    path = Path(raw).resolve()
    return path if (path / "index.html").is_file() else None


@app.middleware("http")
async def serve_frontend(request: Request, call_next):
    dist = _frontend_dir()
    if dist is None or request.method not in ("GET", "HEAD") or request.url.path in _API_DOCS:
        return await call_next(request)

    relative = request.url.path.lstrip("/")
    if relative:
        candidate = (dist / relative).resolve()
        if candidate.is_file() and candidate.is_relative_to(dist):
            headers = {"Cache-Control": "public, max-age=31536000, immutable"} if relative.startswith("assets/") else None
            return FileResponse(candidate, headers=headers)

    # "/" has no API route, so always serve the app there (link checkers and previews often send Accept: */*).
    if request.url.path == "/" or "text/html" in request.headers.get("accept", ""):
        return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})

    return await call_next(request)
