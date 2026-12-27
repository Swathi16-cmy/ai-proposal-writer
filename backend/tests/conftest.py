import os
import sys

# Tests use their own database. Override with TEST_DATABASE_URL to run against Postgres, e.g.
#   TEST_DATABASE_URL=postgresql://proposal_user:proposal_pass@localhost:5432/proposal_writer pytest
# Default is a throwaway SQLite file. NOTE: SQLite is more lenient than Postgres (e.g. it accepts
# non-UUID ids and oversized numbers), so run against Postgres before releasing.
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "sqlite:////tmp/apw_pytest.db")
os.environ["ANTHROPIC_API_KEY"] = ""
os.environ["SECRET_KEY"] = "test-secret-not-default"
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from fastapi.testclient import TestClient

from app.database import Base, engine
from app.main import app


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


def _register(client, email):
    r = client.post("/auth/register", json={"full_name": "Test User", "email": email, "password": "password123"})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def alice(client):
    return _register(client, "alice@example.com")


@pytest.fixture()
def bob(client):
    return _register(client, "bob@example.com")


PAYLOAD = {
    "client_name": "Amelia Chen", "client_company": "Northwind", "client_email": "am@nw.com",
    "project_title": "E-commerce Rebuild", "requirements": "Auth\nCatalog, payments\nAdmin panel",
    "budget": 12000, "timeline_weeks": 8, "technology_preferences": "React, FastAPI",
}


@pytest.fixture()
def proposal_id(client, alice):
    r = client.post("/proposals", json=PAYLOAD, headers=alice)
    assert r.status_code == 201, r.text
    return r.json()["id"]
