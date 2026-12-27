import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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
