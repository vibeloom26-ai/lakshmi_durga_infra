"""Public website: request forms, approved reviews and home page text."""
import re
import time as clock
from collections import defaultdict, deque
from datetime import date as Day
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field, StringConstraints, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.auth import db
from app.api.products import require_editor
from app.api.workspace import Record, TestimonialBody, create_record, documents, starts_at
from app.infrastructure.database import Appointment, Enquiry, Lead, SystemSetting

router = APIRouter(prefix="/api/v1", tags=["public website"])
Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
PREFERRED = {"Morning": "10:00", "Afternoon": "14:00", "Evening": "17:00", "": ""}
WINDOW, LIMIT = 600, 30
_recent: dict[str, deque[float]] = defaultdict(deque)


def limit_requests(request: Request) -> None:
    """Slows floods from one address. Per process, so a proxy or CDN limit is still wise."""
    now, key = clock.monotonic(), request.client.host if request.client else "unknown"
    if len(_recent) > 5000: _recent.clear()
    hits = _recent[key]
    while hits and now - hits[0] > WINDOW: hits.popleft()
    if len(hits) >= LIMIT: raise HTTPException(429, "Too many requests. Please call us or try again later.")
    hits.append(now)


class PublicRequest(BaseModel):
    kind: Literal["enquiry", "consultation", "feedback", "quote"]
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    phone: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[+0-9 ()-]{8,16}$")]
    email: EmailStr | Literal[""] = ""
    service: Annotated[str, StringConstraints(strip_whitespace=True, max_length=600)] = ""
    propertyType: Text = ""
    location: Text = ""
    size: Text = ""
    budget: Text = ""
    date: Day | None = None
    time: Literal["Morning", "Afternoon", "Evening", ""] = ""
    message: Annotated[str, StringConstraints(strip_whitespace=True, max_length=3000)] = ""
    website: str = Field(default="", max_length=300)  # hidden from people; only bots fill it

    @field_validator("date", mode="before")
    @classmethod
    def empty_date(cls, value): return value or None

    @field_validator("phone")
    @classmethod
    def enough_digits(cls, value):
        if len(re.sub(r"\D", "", value)) < 8: raise ValueError("Enter a valid phone number")
        return value


@router.post("/enquiries", status_code=201, dependencies=[Depends(limit_requests)])
def receive(body: PublicRequest, session: Session = Depends(db)):
    if body.website: return {"received": True}
    if body.kind == "feedback":
        if not body.message: raise HTTPException(422, "Please write your feedback")
        create_record(session, "testimonials", TestimonialBody(name=body.name, phone=body.phone, service=body.service[:200], status="Pending", message=body.message))
    else:
        details = body.model_dump(include={"kind", "service", "propertyType", "location", "size", "budget", "message"})
        enquiry = Enquiry(name=body.name, phone=body.phone, email=body.email or None, status="New", payload=details)
        session.add(enquiry)
        if body.kind == "consultation":
            if not body.date: raise HTTPException(422, "Choose a preferred date")
            when = starts_at(Record(name=body.name, status="Requested", date=body.date, time=PREFERRED[body.time]))
            session.flush()
            lead = Lead(enquiry_id=enquiry.id, status="New", notes=body.message)
            session.add(lead); session.flush()
            session.add(Appointment(lead_id=lead.id, starts_at=when, status="Requested", notes=f"Preferred time: {body.time or 'not given'}"))
    session.commit()
    return {"received": True}


@router.get("/testimonials")
def reviews(session: Session = Depends(db)):
    items = sorted(documents(session, "testimonials"), key=lambda r: r["created"], reverse=True)
    return [{"id": r["id"], "name": r["name"], "service": r["service"], "message": r["message"]}
            for r in items if r["status"] == "Approved" and not r.get("sample")]


HOME_KEY = "published_home_content"


class HomeContent(BaseModel):
    headline: Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)] = ""
    seoTitle: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""
    metaDescription: Annotated[str, StringConstraints(strip_whitespace=True, max_length=320)] = ""
    featured: list[Annotated[str, StringConstraints(pattern=r"^[a-z0-9-]{1,100}$")]] = Field(default_factory=list, max_length=50)


class HomeUpdate(BaseModel):
    revision: int = Field(ge=0)
    content: HomeContent


@router.get("/home-content")
def read_home(response: Response, session: Session = Depends(db)):
    response.headers["Cache-Control"] = "no-store"
    row = session.scalar(select(SystemSetting).where(SystemSetting.key == HOME_KEY))
    return row.value if row else {"revision": 0, "content": HomeContent().model_dump()}


@router.put("/home-content", dependencies=[Depends(require_editor)])
def publish_home(body: HomeUpdate, session: Session = Depends(db)):
    row = session.scalar(select(SystemSetting).where(SystemSetting.key == HOME_KEY).with_for_update())
    if body.revision != (row.value["revision"] if row else 0):
        raise HTTPException(409, "Home page content changed. Reload before publishing.")
    value = {"revision": body.revision + 1, "content": body.content.model_dump()}
    if row: row.value = value
    else: session.add(SystemSetting(key=HOME_KEY, value=value))
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, "Home page content changed. Reload before publishing.") from None
    return value
