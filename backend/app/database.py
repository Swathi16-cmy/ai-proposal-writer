from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from .config import settings

def _normalize_url(url: str) -> str:
    # Some hosts (Heroku, older Render/Neon dashboards) hand out "postgres://", which SQLAlchemy 2 rejects.
    return "postgresql://" + url[len("postgres://"):] if url.startswith("postgres://") else url


engine = create_engine(_normalize_url(settings.DATABASE_URL), pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
