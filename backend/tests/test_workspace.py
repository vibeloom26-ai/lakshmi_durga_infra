import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api import public
from app.api.auth import current_user, db
from app.infrastructure.database import Appointment, AuditLog, Base, Enquiry, Lead, User
from app.main import app

API = "/api/v1/workspace"
PERSON = {"name": "Test Person", "phone": "9000000000", "service": "Flooring", "status": "New", "date": "2030-01-02", "notes": "hello"}


@pytest.fixture
def studio():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        session.add(User(id="u1", email="o@test.dev", password_hash="$x", display_name="Owner", role="owner")); session.commit()

    def database():
        with Session(engine) as session: yield session

    def sign_in(role): app.dependency_overrides[current_user] = lambda: User(id="u1", role=role, display_name="T")

    app.dependency_overrides[db] = database
    public._recent.clear()
    sign_in("owner")
    with TestClient(app) as client: yield client, sign_in, engine
    app.dependency_overrides.clear(); engine.dispose()


@pytest.mark.parametrize("module,status", [("enquiries", "Contacted"), ("leads", "Qualified"), ("customers", "Active"), ("projects", "Design"), ("appointments", "Confirmed")])
def test_people_records_round_trip(studio, module, status):
    client, _, engine = studio
    url = f"{API}/records/{module}"
    body = {**PERSON, "status": status, "time": "15:30"}
    made = client.post(url, json=body); assert made.status_code == 201, made.text
    item = made.json()
    saved = client.put(f"{url}/{item['id']}", json={**body, "name": "Renamed", "assignee": "Asha", "date": "2030-02-03"})
    assert saved.status_code == 200, saved.text
    [row] = client.get(url).json()["records"]
    assert (row["name"], row["assignee"], row["date"], row["notes"], row["status"]) == ("Renamed", "Asha", "2030-02-03", "hello", status)
    if module == "appointments": assert row["time"] == "15:30"
    # A lead or appointment must not show up as an enquiry, nor an appointment as a lead.
    for other in {"enquiries", "leads"} - {module}: assert client.get(f"{API}/records/{other}").json()["records"] == []
    assert client.put(f"{url}/{item['id']}", json={**body, "status": "Nope"}).status_code == 422
    assert client.delete(f"{url}/{item['id']}").status_code == 204
    assert client.get(url).json()["records"] == []
    with Session(engine) as session:
        assert not session.scalars(select(Enquiry)).all() and not session.scalars(select(Lead)).all()
        assert [a.action for a in session.scalars(select(AuditLog).order_by(AuditLog.created_at))] == ["Created", "Updated", "Deleted"]


def test_consultation_creates_linked_records_that_delete_in_order(studio):
    client, _, engine = studio
    sent = {"kind": "consultation", "name": "Visitor", "phone": "+91 90000 00000", "email": "v@test.dev", "date": "2030-05-01", "time": "Evening", "message": "Kitchen"}
    assert client.post("/api/v1/enquiries", json={**sent, "date": ""}).status_code == 422
    assert client.post("/api/v1/enquiries", json=sent).status_code == 201
    get = lambda module: client.get(f"{API}/records/{module}").json()["records"]
    [enquiry], [lead], [appointment] = get("enquiries"), get("leads"), get("appointments")
    assert enquiry["source"] == "consultation" and appointment["time"] == "17:00" and lead["name"] == "Visitor"
    assert client.delete(f"{API}/records/enquiries/{enquiry['id']}").status_code == 409
    assert client.delete(f"{API}/records/leads/{lead['id']}").status_code == 409
    for module, row in (("appointments", appointment), ("leads", lead), ("enquiries", enquiry)):
        assert client.delete(f"{API}/records/{module}/{row['id']}").status_code == 204
    with Session(engine) as session: assert not session.scalars(select(Appointment)).all()


def test_public_forms_validate_ignore_bots_and_limit(studio, monkeypatch):
    client, _, _ = studio
    url, body = "/api/v1/enquiries", {"kind": "enquiry", "name": "Visitor", "phone": "9000000000", "message": "Hi"}
    assert client.post(url, json={**body, "phone": "--------"}).status_code == 422
    assert client.post(url, json={**body, "website": "spam"}).status_code == 201
    assert client.get(f"{API}/records/enquiries").json()["records"] == []
    monkeypatch.setattr(public, "LIMIT", 3)
    assert [client.post(url, json=body).status_code for _ in range(2)] == [201, 429]


def test_reviews_are_public_only_after_approval_and_hide_phone(studio):
    client, _, _ = studio
    client.post("/api/v1/enquiries", json={"kind": "feedback", "name": "Visitor", "phone": "9000000000", "message": "Lovely work"})
    assert client.get("/api/v1/testimonials").json() == []
    [row] = client.get(f"{API}/records/testimonials").json()["records"]
    client.put(f"{API}/records/testimonials/{row['id']}", json={**row, "status": "Approved", "message": "changed"})
    [shown] = client.get("/api/v1/testimonials").json()
    assert shown["message"] == "Lovely work" and "phone" not in shown


def test_convert_is_repeatable(studio):
    client, _, _ = studio
    item = client.post(f"{API}/records/enquiries", json=PERSON).json()
    first, second = (client.post(f"{API}/enquiries/{item['id']}/convert").json() for _ in range(2))
    assert first["id"] == second["id"]
    assert client.get(f"{API}/records/enquiries").json()["records"][0]["status"] == "Converted"


def test_quotation_design_and_summary(studio):
    client, _, _ = studio
    quote = {"number": "Q1", "name": "A", "status": "Draft", "lines": [{"description": "x", "quantity": 2, "rate": 10, "labour": 5}]}
    assert client.post(f"{API}/records/quotations", json=quote).status_code == 201
    assert client.post(f"{API}/records/quotations", json={**quote, "tax": 101}).status_code == 422
    design = {"name": "D", "status": "Draft", "scene": "javascript:alert(1)"}
    assert client.post(f"{API}/records/designs", json=design).status_code == 422
    assert client.post(f"{API}/records/designs", json={**design, "scene": ""}).status_code == 201
    client.post(f"{API}/records/enquiries", json=PERSON)
    data = client.get(f"{API}/summary").json()
    assert data["metrics"]["enquiries"] == 1 and data["metrics"]["pending_quotations"] == 1
    assert data["months"][-1]["enquiries"] == 1 and len(data["months"]) == 6
    assert client.get(f"{API}/summary?end=2001-01-01").json()["metrics"]["enquiries"] == 0


def test_roles_are_enforced(studio):
    client, sign_in, _ = studio
    client.post(f"{API}/records/enquiries", json=PERSON)
    for role, module, code in [("designer", "enquiries", 403), ("designer", "projects", 200), ("sales", "quotations", 403), ("editor", "testimonials", 200), ("customer", "projects", 403)]:
        sign_in(role); assert client.get(f"{API}/records/{module}").status_code == code, (role, module)
    sign_in("designer")
    assert client.get(f"{API}/summary").json()["enquiries"] == []
    for path in ("employees", "audit-logs", "integrations"): assert client.get(f"{API}/{path}").status_code == 403
    sign_in("customer"); assert client.get(f"{API}/summary").status_code == 403


def test_employees(studio):
    client, _, _ = studio
    url = f"{API}/employees"
    body = {"name": "New", "email": "New@test.dev", "role": "sales", "password": "long-password-1"}
    made = client.post(url, json=body); assert made.status_code == 201 and "password" not in made.text
    assert client.post(url, json=body).status_code == 409
    assert client.put(f"{url}/u1", json={"name": "Owner", "role": "sales", "active": True}).status_code == 409
    person = made.json()["id"]
    assert client.put(f"{url}/{person}", json={"name": "New", "role": "designer", "active": False}).json()["active"] is False
    assert client.delete(f"{url}/{person}").status_code == 204
    assert client.delete(f"{url}/u1").status_code == 409


def test_home_content_and_publish_audit(studio):
    client, _, _ = studio
    update = {"revision": 0, "content": {"headline": "Hello", "featured": ["apcpdcl"]}}
    assert client.put("/api/v1/home-content", json=update).status_code == 200
    assert client.put("/api/v1/home-content", json=update).status_code == 409
    assert client.get("/api/v1/home-content").json()["content"]["headline"] == "Hello"
    logs = client.get(f"{API}/audit-logs").json()
    assert [(entry["action"], entry["entity"]) for entry in logs] == [("Published", "home-content")]


def test_sample_records_are_valid():
    from scripts.seed_samples import SAMPLES
    from app.api.workspace import parse
    for module, rows in SAMPLES.items():
        assert 2 <= len(rows) <= 3
        for row in rows: parse(module, row)
