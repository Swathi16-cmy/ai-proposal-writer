import json
from types import SimpleNamespace as NS

from app import ai_service, pdf_service
from app.config import settings
from .conftest import PAYLOAD


# ---------- auth & access control ----------

def test_auth_flow(client):
    r = client.post("/auth/register", json={"full_name": "A B", "email": "a@x.com", "password": "password123"})
    assert r.status_code == 201
    assert client.post("/auth/register", json={"full_name": "A B", "email": "a@x.com", "password": "password123"}).status_code == 400
    assert client.post("/auth/login", json={"email": "a@x.com", "password": "wrong"}).status_code == 401
    assert client.get("/auth/me").status_code == 401


def test_other_user_cannot_touch_proposal(client, alice, bob, proposal_id):
    assert client.get(f"/proposals/{proposal_id}", headers=bob).status_code == 403
    assert client.put(f"/proposals/{proposal_id}", json={"project_title": "x"}, headers=bob).status_code == 403
    assert client.delete(f"/proposals/{proposal_id}", headers=bob).status_code == 403
    assert client.get(f"/proposals/{proposal_id}/pdf", headers=bob).status_code == 403


# ---------- bug 2: ids and numeric limits ----------

def test_non_uuid_id_is_404_not_500(client, alice):
    assert client.get("/proposals/not-a-uuid", headers=alice).status_code == 404


def test_budget_and_timeline_limits(client, alice):
    for bad in ({"budget": -5}, {"budget": 1e15}, {"timeline_weeks": -3}, {"timeline_weeks": 0}):
        r = client.post("/proposals", json={**PAYLOAD, **bad}, headers=alice)
        assert r.status_code == 422, (bad, r.status_code)


# ---------- update endpoint hardening ----------

def test_update_rejects_null_required_fields_and_status(client, alice, proposal_id):
    assert client.put(f"/proposals/{proposal_id}", json={"client_name": None}, headers=alice).status_code == 422
    r = client.put(f"/proposals/{proposal_id}", json={"status": "approved"}, headers=alice)
    assert r.status_code == 200 and r.json()["status"] == "draft"  # status field is ignored
    assert client.put(f"/proposals/{proposal_id}", json={"project_title": "New"}, headers=alice).json()["project_title"] == "New"


# ---------- generation, editing, approval, versions ----------

def test_full_flow_with_fallback(client, alice, proposal_id):
    assert client.post(f"/proposals/{proposal_id}/approve", headers=alice).status_code == 400
    assert client.get(f"/proposals/{proposal_id}/pdf", headers=alice).status_code == 400

    r = client.post(f"/proposals/{proposal_id}/generate", json={"length": "short"}, headers=alice)
    assert r.status_code == 200
    body = r.json()
    assert len(body["current_content"]) == 10
    assert "12,000" in body["current_content"]["pricing"] and "8 weeks" in body["current_content"]["timeline"]
    # bug 1 (visibility): falling back to the template must be reported, not silent
    assert body["generation_notice"] and "template" in body["generation_notice"]

    versions = client.get(f"/proposals/{proposal_id}/versions", headers=alice).json()
    assert [v["source"] for v in versions] == ["template"]

    content = dict(body["current_content"], scope="Edited scope")
    r = client.put(f"/proposals/{proposal_id}/content", json={"content": content}, headers=alice)
    assert r.status_code == 200 and r.json()["status"] == "edited"
    r = client.post(f"/proposals/{proposal_id}/approve", headers=alice)
    assert r.status_code == 200 and r.json()["status"] == "approved"

    pdf = client.get(f"/proposals/{proposal_id}/pdf", headers=alice)
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF"
    stats = client.get("/proposals/stats", headers=alice).json()
    assert stats["approved"] == 1 and stats["total_pipeline_value"] == 12000.0


def test_edit_content_validation(client, alice, proposal_id):
    put = lambda c: client.put(f"/proposals/{proposal_id}/content", json={"content": c}, headers=alice)
    assert put({"scope": ["a", "b"]}).status_code == 422       # non-string value
    assert put({"executive_summary": 123}).status_code == 422
    assert put({"hacker_key": "x"}).status_code == 422          # unknown section
    assert put({"scope": None}).status_code == 200              # null becomes empty text
    # whatever was accepted must always be exportable
    assert client.get(f"/proposals/{proposal_id}/pdf", headers=alice).status_code == 200


# ---------- PDF ----------

def test_pdf_special_chars_unicode_and_filename(client, alice):
    payload = {**PAYLOAD, "project_title": 'A/B "Test" & <Co>\r\nx', "client_name": "O'Brien & <Sons>"}
    pid = client.post("/proposals", json=payload, headers=alice).json()["id"]
    client.post(f"/proposals/{pid}/generate", json={}, headers=alice)
    client.put(f"/proposals/{pid}/content", headers=alice,
               json={"content": {"executive_summary": "Budget ₹5,00,000 – “quoted” ✓ Привет"}})
    r = client.get(f"/proposals/{pid}/pdf", headers=alice)
    assert r.status_code == 200
    disp = r.headers["content-disposition"]
    assert disp.count('"') == 2 and "/" not in disp and "\n" not in disp


def test_pdf_uses_unicode_font():
    assert pdf_service.BASE_FONT == "DejaVuSans", "bundled font failed to load; non-Latin text would render as boxes"


# ---------- AI response handling (mocked; no network) ----------

class _Blk:
    def __init__(self, text):
        self.type, self.text = "text", text


def _mock_model(monkeypatch, text, stop_reason="end_turn"):
    import anthropic

    class FakeClient:
        def __init__(self, **kw):
            self.messages = self
            self.last_kwargs = None

        def create(self, **kw):
            FakeClient.last_kwargs = kw
            return NS(content=[_Blk(text)], stop_reason=stop_reason)

    monkeypatch.setattr(anthropic, "Anthropic", FakeClient)
    monkeypatch.setattr(settings, "ANTHROPIC_API_KEY", "test-key")
    return FakeClient


FULL = {k: "text" for k in ai_service.SECTION_KEYS}


def test_ai_valid_and_fenced_json(monkeypatch):
    _mock_model(monkeypatch, json.dumps(FULL))
    assert ai_service._call_anthropic("p")[0] == FULL
    _mock_model(monkeypatch, "```json\n" + json.dumps(FULL) + "\n```")
    assert ai_service._call_anthropic("p")[0] == FULL


def test_ai_list_values_become_text(monkeypatch):
    _mock_model(monkeypatch, json.dumps(dict(FULL, deliverables=["a", "b"])))
    data, _ = ai_service._call_anthropic("p")
    assert data["deliverables"] == "- a\n- b"


def test_ai_truncated_response_reports_reason(monkeypatch):
    _mock_model(monkeypatch, json.dumps(FULL)[:-40], stop_reason="max_tokens")
    data, reason = ai_service._call_anthropic("p", "detailed")
    assert data is None and "cut off" in reason


def test_detailed_gets_a_big_token_budget(monkeypatch):
    fake = _mock_model(monkeypatch, json.dumps(FULL))
    ai_service._call_anthropic("p", "detailed")
    assert fake.last_kwargs["max_tokens"] >= 6000  # old value of 2000 truncated detailed proposals


def test_generate_uses_ai_when_available(client, alice, proposal_id, monkeypatch):
    _mock_model(monkeypatch, json.dumps(FULL))
    r = client.post(f"/proposals/{proposal_id}/generate", json={}, headers=alice).json()
    assert r["generation_notice"] is None and r["current_content"]["scope"] == "text"
    assert client.get(f"/proposals/{proposal_id}/versions", headers=alice).json()[-1]["source"] == "ai"


# ---------- profile, password, duplicate, richer list ----------

def test_profile_and_password_change(client, alice):
    r = client.put("/auth/me", json={"full_name": "  Alice Smith ", "company_name": "Acme"}, headers=alice)
    assert r.status_code == 200 and r.json()["full_name"] == "Alice Smith" and r.json()["company_name"] == "Acme"
    assert client.put("/auth/me", json={"full_name": None}, headers=alice).status_code == 422
    assert client.put("/auth/me", json={"company_name": ""}, headers=alice).json()["company_name"] is None

    bad = client.post("/auth/change-password", json={"current_password": "nope", "new_password": "newpassword1"}, headers=alice)
    assert bad.status_code == 400
    assert client.post("/auth/change-password", json={"current_password": "password123", "new_password": "short"}, headers=alice).status_code == 422
    ok = client.post("/auth/change-password", json={"current_password": "password123", "new_password": "newpassword1"}, headers=alice)
    assert ok.status_code == 204
    assert client.post("/auth/login", json={"email": "alice@example.com", "password": "newpassword1"}).status_code == 200
    assert client.post("/auth/login", json={"email": "alice@example.com", "password": "password123"}).status_code == 401


def test_duplicate_proposal(client, alice, bob, proposal_id):
    # without content: becomes a fresh draft
    r = client.post(f"/proposals/{proposal_id}/duplicate", headers=alice)
    assert r.status_code == 201
    d = r.json()
    assert d["id"] != proposal_id and d["project_title"].endswith("(copy)") and d["status"] == "draft"

    # with content: content is copied but must be re-approved
    client.post(f"/proposals/{proposal_id}/generate", json={}, headers=alice)
    client.post(f"/proposals/{proposal_id}/approve", headers=alice)
    d2 = client.post(f"/proposals/{proposal_id}/duplicate", headers=alice).json()
    assert d2["status"] == "edited" and d2["current_content"]
    assert len(client.get(f"/proposals/{d2['id']}/versions", headers=alice).json()) == 1

    # other users cannot duplicate it
    assert client.post(f"/proposals/{proposal_id}/duplicate", headers=bob).status_code == 403


def test_list_includes_client_details(client, alice, proposal_id):
    item = client.get("/proposals", headers=alice).json()[0]
    assert item["client_company"] == "Northwind" and item["client_email"] == "am@nw.com"
    assert item["has_content"] is False and item["timeline_weeks"] == 8
