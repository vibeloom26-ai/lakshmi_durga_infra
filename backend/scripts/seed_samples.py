"""Adds three clearly marked sample records per workspace area, or removes them.

Run from backend:
    .venv\\Scripts\\python.exe scripts\\seed_samples.py
    .venv\\Scripts\\python.exe scripts\\seed_samples.py --remove
Safe to repeat: an area that already has samples is skipped. Samples use made-up
people, empty phone numbers and example.com addresses, and never appear on the website.
"""
from datetime import date, timedelta
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from app.api.workspace import STATUSES, audit, create_record, delete_record, parse, read_all
from app.infrastructure.database import User, session_factory

today = date.today()
day = lambda offset: str(today + timedelta(days=offset))
PEOPLE = [("Ananya Rao", "Modular Kitchens"), ("Kiran Kumar", "Interior Decoration"), ("Priya Sharma", "Wooden Flooring")]


def people(statuses, notes, offsets=(0, 0, 0), titles=None):
    return [{"name": titles[i] if titles else name, "service": service, "status": statuses[i], "date": day(offsets[i]),
             "assignee": "", "notes": notes[i]} for i, (name, service) in enumerate(PEOPLE)]


SAMPLES = {
    "enquiries": people(["New", "Contacted", "Qualified"], ["Interested in a warm oak finish.", "Asked for a consultation.", "Needs material samples."]),
    "leads": people(["New", "Contacted", "Qualified"], ["Call to discuss budget.", "Site visit to be planned.", "Send flooring samples."], (2, 3, 5)),
    "customers": people(["Active"] * 3, ["Prefers evening calls.", "", "Repeat customer."]),
    "projects": people(["Design", "Execution", "Completed"], ["Layout in progress.", "Work started on site.", "Handover done."], (30, 14, 0),
                       ["Rao residence kitchen", "Kumar apartment interiors", "Sharma flooring"]),
    "appointments": [{**item, "time": at} for item, at in zip(
        people(["Requested", "Confirmed", "Completed"], ["Home visit.", "Studio meeting.", "Measurements taken."], (3, 6, 0)), ("10:00", "14:30", "11:00"))],
    "quotations": [
        {"number": "SAMPLE-QT-001", "name": "Ananya Rao", "project": "Rao residence kitchen", "status": "Draft", "tax": 18,
         "lines": [{"description": "Kitchen cabinets", "quantity": 120, "unit": "sq ft", "rate": 1450, "labour": 12000}]},
        {"number": "SAMPLE-QT-002", "name": "Kiran Kumar", "project": "Kumar apartment interiors", "status": "Sent", "tax": 18, "discount": 5000,
         "lines": [{"description": "False ceiling", "quantity": 400, "unit": "sq ft", "rate": 95, "labour": 8000}]},
        {"number": "SAMPLE-QT-003", "name": "Priya Sharma", "project": "Sharma flooring", "status": "Accepted", "tax": 18,
         "lines": [{"description": "Wooden flooring", "quantity": 300, "unit": "sq ft", "rate": 210, "labour": 9000}]},
    ],
    "designs": [
        {"name": "Oak kitchen concept", "customer": "Ananya Rao", "room": "Kitchen", "status": "Draft", "brief": "Warm oak with a stone counter."},
        {"name": "Calm living room", "customer": "Kiran Kumar", "room": "Living Room", "status": "In Review", "brief": "Neutral tones and hidden lighting."},
        {"name": "Bedroom flooring study", "customer": "Priya Sharma", "room": "Bedroom", "status": "Customer Feedback", "brief": "Compare three wood finishes."},
    ],
    "testimonials": [
        {"name": name, "service": service, "status": "Pending", "message": "Sample text to show how a review looks here. Not a real customer review."}
        for name, service in PEOPLE
    ],
}
EMPLOYEES = [("Sample Manager", "manager"), ("Sample Designer", "designer"), ("Sample Sales", "sales")]


def main() -> None:
    remove = "--remove" in sys.argv[1:]
    with session_factory()() as session:
        owner = session.scalar(select(User).where(User.role == "owner", User.is_active.is_(True)))
        if remove and owner is None: raise SystemExit("An active owner account is needed to remove samples.")
        assert set(SAMPLES) == set(STATUSES)
        for module, rows in SAMPLES.items():
            existing = [r for r in read_all(session, module) if r.get("sample")]
            if remove:
                for row in existing: delete_record(module, row["id"], owner, session)
                print(f"{module}: removed {len(existing)}")
            elif existing:
                print(f"{module}: samples already there")
            else:
                for row in rows: create_record(session, module, parse(module, row), {"sample": True})
                audit(session, None, "Added samples", module, None, f"{len(rows)} sample records")
                session.commit()
                print(f"{module}: added {len(rows)}")
        for name, role in EMPLOYEES:
            email = role + ".sample@example.com"
            row = session.scalar(select(User).where(User.email == email))
            if remove and row: session.delete(row)
            # "!" is not a valid hash and the account is inactive, so nobody can sign in with it.
            elif not remove and not row: session.add(User(email=email, display_name=name, role=role, is_active=False, password_hash="!"))
        session.commit()
        print("employees: done")


if __name__ == "__main__":
    main()
