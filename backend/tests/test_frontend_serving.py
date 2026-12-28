"""The Docker image serves the React build from FastAPI (FRONTEND_DIST). Make sure page loads get
index.html while the frontend's own fetch calls to the same paths still reach the API."""
import pytest

from .conftest import _register

HTML = {"Accept": "text/html,application/xhtml+xml,*/*;q=0.8"}


@pytest.fixture()
def dist(tmp_path, monkeypatch):
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html><div id=root></div>")
    (tmp_path / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path / "favicon.svg").write_text("<svg/>")
    monkeypatch.setenv("FRONTEND_DIST", str(tmp_path))
    return tmp_path


def test_page_loads_get_index_html(client, dist):
    for path in ["/", "/proposals", "/proposals/new", "/clients/acme", "/settings", "/no-such-page"]:
        r = client.get(path, headers=HTML)
        assert r.status_code == 200, path
        assert "id=root" in r.text, path


def test_root_serves_app_for_any_accept_header(client, dist):
    assert "id=root" in client.get("/").text


def test_static_files_are_served(client, dist):
    r = client.get("/assets/app.js")
    assert r.status_code == 200 and "console.log" in r.text
    assert "immutable" in r.headers["cache-control"]
    assert client.get("/favicon.svg").status_code == 200


def test_api_calls_still_reach_the_api(client, dist):
    headers = _register(client, "spa@example.com")
    r = client.get("/proposals", headers=headers)  # fetch() default Accept is */*
    assert r.status_code == 200 and r.json() == []
    assert client.get("/proposals").status_code == 401
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/docs", headers=HTML).text.lower().count("swagger") > 0


def test_cannot_escape_the_build_folder(client, dist):
    (dist.parent / "secret.txt").write_text("nope")
    r = client.get("/..%2Fsecret.txt")
    assert "nope" not in r.text


def test_disabled_without_frontend_dist(client, monkeypatch):
    monkeypatch.delenv("FRONTEND_DIST", raising=False)
    assert client.get("/proposals", headers=HTML).status_code == 401
