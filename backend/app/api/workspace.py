"""Studio workspace records: enquiries, leads, projects, quotations and the rest.

Enquiries, leads, appointments and projects use their own tables. Customers, designs,
quotations and testimonials are JSON documents in system_settings under
"<module>:<id>", because the current schema has no table (or lacks columns) for them.
"""
import logging
from datetime import date, datetime, time, timedelta
from typing import Annotated, Literal
from uuid import uuid4

import cloudinary.uploader
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, EmailStr, Field, StringConstraints, ValidationError
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.auth import current_user, db, passwords
from app.api.media import configure_cloudinary, save_upload
from app.core.config import get_settings
from app.infrastructure.database import (
    AdminSession, Appointment, AuditLog, Enquiry, Lead, MediaAsset, Project, SystemSetting, User,
)

router = APIRouter(prefix="/api/v1/workspace", tags=["workspace"])
IST = timedelta(hours=5, minutes=30)
DESIGN_FOLDER = "lakshmi-durga/designs/"
ROLES = ("owner", "manager", "designer", "sales", "editor")

# The single source of truth for who may use what; the admin UI displays this table.
ACCESS: dict[str, set[str]] = {
    "enquiries": {"owner", "manager", "sales"},
    "leads": {"owner", "manager", "sales"},
    "customers": {"owner", "manager", "sales"},
    "projects": {"owner", "manager", "designer"},
    "designs": {"owner", "manager", "designer"},
    "quotations": {"owner", "manager"},
    "appointments": {"owner", "manager", "sales"},
    "testimonials": {"owner", "editor"},
    "reports": {"owner", "manager"},
    "integrations": {"owner", "manager"},
    "website content": {"owner", "editor"},
    "employees": {"owner"},
    "audit-logs": {"owner"},
}
STATUSES = {
    "enquiries": ["New", "Contacted", "Qualified", "Converted", "Closed", "Spam"],
    "leads": ["New", "Contacted", "Qualified", "Converted"],
    "customers": ["Active", "Inactive"],
    "projects": ["Planning", "Design", "Approval", "Quotation", "Execution", "Completed", "On Hold"],
    "appointments": ["Requested", "Confirmed", "Rescheduled", "Completed", "Cancelled"],
    "designs": ["Draft", "In Review", "Customer Feedback", "Revision Required", "Approved", "Archived"],
    "quotations": ["Draft", "Sent", "Accepted", "Rejected", "Revised"],
    "testimonials": ["Pending", "Approved", "Rejected"],
}
DOCUMENTS = {"customers", "designs", "quotations", "testimonials"}

Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[+0-9 ()-]{0,32}$")]
Long = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
OptionalDate = date | None


class Record(BaseModel):
    name: Name
    phone: Phone = ""
    email: EmailStr | Literal[""] = ""
    service: Short = ""
    status: str
    date: OptionalDate = None
    time: str = Field(default="", pattern=r"^(?:([01]\d|2[0-3]):[0-5]\d)?$")
    assignee: Short = ""
    notes: Long = ""


class Line(BaseModel):
    description: Short = ""
    quantity: float = Field(ge=0, le=1e7)
    unit: Literal["sq ft", "unit", "running ft"] = "sq ft"
    rate: float = Field(ge=0, le=1e9)
    labour: float = Field(default=0, ge=0, le=1e9)


class QuotationBody(BaseModel):
    number: Name
    name: Name
    phone: Phone = ""
    project: Short = ""
    status: str
    lines: list[Line] = Field(min_length=1, max_length=100)
    extra: float = Field(default=0, ge=0, le=1e9)
    discount: float = Field(default=0, ge=0, le=1e9)
    tax: float = Field(default=0, ge=0, le=100)
    terms: Long = ""


class DesignFile(BaseModel):
    url: str = Field(pattern=r"^https://res\.cloudinary\.com/[\w-]+/image/upload/[\w./-]+$", max_length=500)
    public_id: str = Field(pattern=r"^lakshmi-durga/designs/[\w.-]+$", max_length=255)


class DesignVersion(BaseModel):
    version: int = Field(ge=1)
    status: Short
    date: Short


class DesignBody(BaseModel):
    name: Name
    customer: Short = ""
    assignee: Short = ""
    room: Short = ""
    scene: str = Field(default="", pattern=r"^(?:https://\S+)?$", max_length=500)
    status: str
    brief: Long = ""
    files: list[DesignFile] = Field(default_factory=list, max_length=20)
    evaluation: dict[Short, Short] = Field(default_factory=dict, max_length=30)
    comments: Long = ""
    evaluated: OptionalDate = None
    notes: Long = ""
    version: int = Field(default=1, ge=1, le=500)
    history: list[DesignVersion] = Field(default_factory=list, max_length=500)


class TestimonialBody(BaseModel):
    name: Name
    phone: Phone = ""
    service: Short = ""
    status: str
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3000)]
    notes: Long = ""


BODIES: dict[str, type[BaseModel]] = {
    "quotations": QuotationBody, "designs": DesignBody, "testimonials": TestimonialBody,
}


def check_access(user: User, area: str) -> None:
    if area not in ACCESS:
        raise HTTPException(404, "Unknown workspace area")
    if user.role not in ACCESS[area]:
        raise HTTPException(403, "Your role does not have access to this area")


def allow(area: str):
    def dependency(user: User = Depends(current_user)) -> User:
        check_access(user, area)
        return user
    return dependency


def audit(session: Session, user: User | None, action: str, entity: str, entity_id: str | None = None, description: str = "") -> None:
    session.add(AuditLog(
        actor_id=user.id if user else None, action=action, entity_type=entity, entity_id=entity_id,
        details={"description": description[:300]},
    ))


def parse(module: str, body: dict) -> BaseModel:
    try:
        data = BODIES.get(module, Record).model_validate(body)
    except ValidationError as exc:
        first = exc.errors()[0]
        field = " ".join(str(part) for part in first["loc"])
        raise HTTPException(422, f"Please check {field}: {first['msg']}") from None
    if data.status not in STATUSES[module]:
        raise HTTPException(422, "Choose a valid status")
    return data


def iso(value: datetime | None) -> str | None:
    return value.isoformat() + "Z" if value else None


def local_day(value: datetime) -> date:
    return (value + IST).date()


# --- reading -------------------------------------------------------------------------

def contact_view(row: Enquiry | None) -> dict:
    payload = (row.payload or {}) if row else {}
    return {
        "name": row.name if row else "Unknown contact", "phone": row.phone if row else "",
        "email": (row.email or "") if row else "", "service": payload.get("service", ""),
        "message": payload.get("message", ""), "sample": bool(payload.get("sample")),
    }


def enquiry_view(row: Enquiry) -> dict:
    p = row.payload or {}
    details = {key: p[key] for key in ("propertyType", "location", "size", "budget") if p.get(key)}
    return {**contact_view(row), "id": row.id, "status": row.status, "date": p.get("date") or str(local_day(row.created_at)),
            "time": "", "assignee": p.get("assignee", ""), "notes": p.get("notes", ""), "source": p.get("kind", "manual"),
            "details": details, "created": iso(row.created_at)}


def lead_view(row: Lead, contact: Enquiry | None) -> dict:
    extra = ((contact.payload or {}) if contact else {}).get("lead", {})
    return {**contact_view(contact), "id": row.id, "status": row.status, "date": extra.get("date") or str(local_day(row.created_at)),
            "time": "", "assignee": extra.get("assignee", ""), "notes": row.notes or "", "created": iso(row.created_at)}


def appointment_view(row: Appointment, contact: Enquiry | None) -> dict:
    extra = ((contact.payload or {}) if contact else {}).get("appointment", {})
    return {**contact_view(contact), "id": row.id, "status": row.status, "date": str(row.starts_at.date()),
            "time": row.starts_at.strftime("%H:%M"), "assignee": extra.get("assignee", ""), "notes": row.notes or "",
            "created": iso(row.created_at)}


def project_view(row: Project) -> dict:
    d = row.details or {}
    return {"id": row.id, "name": row.title, "status": row.status, "phone": d.get("phone", ""), "email": d.get("email", ""),
            "service": d.get("service", ""), "date": d.get("date") or str(local_day(row.created_at)), "time": "",
            "assignee": d.get("assignee", ""), "notes": d.get("notes", ""), "sample": bool(d.get("sample")),
            "created": iso(row.created_at)}


def document_view(row: SystemSetting) -> dict:
    return {**row.value, "id": row.key.split(":", 1)[1], "created": iso(row.created_at)}


def origin(contact: Enquiry | None) -> str:
    """'lead'/'appointment' marks a contact created only to back that record."""
    return ((contact.payload or {}) if contact else {}).get("origin", "enquiry")


def documents(session: Session, module: str) -> list[dict]:
    rows = session.scalars(select(SystemSetting).where(SystemSetting.key.startswith(module + ":"))).all()
    return [document_view(row) for row in rows]


def read_all(session: Session, module: str) -> list[dict]:
    if module in DOCUMENTS:
        result = documents(session, module)
    elif module == "projects":
        result = [project_view(row) for row in session.scalars(select(Project))]
    elif module == "enquiries":
        result = [enquiry_view(row) for row in session.scalars(select(Enquiry)) if origin(row) == "enquiry"]
    elif module == "leads":
        rows = session.execute(select(Lead, Enquiry).outerjoin(Enquiry, Lead.enquiry_id == Enquiry.id)).all()
        result = [lead_view(lead, contact) for lead, contact in rows if origin(contact) != "appointment"]
    else:
        rows = session.execute(
            select(Appointment, Enquiry).outerjoin(Lead, Appointment.lead_id == Lead.id).outerjoin(Enquiry, Lead.enquiry_id == Enquiry.id)
        ).all()
        result = [appointment_view(row, contact) for row, contact in rows]
    return sorted(result, key=lambda item: item["created"] or "", reverse=True)


# --- writing -------------------------------------------------------------------------

def starts_at(data: Record) -> datetime:
    if data.date is None:
        raise HTTPException(422, "Choose an appointment date")
    return datetime.combine(data.date, time.fromisoformat(data.time or "10:00"))


def fill_contact(contact: Enquiry, data: Record, **payload) -> None:
    contact.name, contact.phone, contact.email = data.name, data.phone, data.email or None
    contact.payload = {**(contact.payload or {}), "service": data.service, **payload}


def create_record(session: Session, module: str, data: BaseModel, extra: dict | None = None) -> str:
    """Adds one record without committing. `extra` holds fields the editor cannot set."""
    extra = extra or {}
    if module in DOCUMENTS:
        record_id = str(uuid4())
        session.add(SystemSetting(key=f"{module}:{record_id}", value={**data.model_dump(mode="json"), **extra}))
        return record_id
    day = str(data.date) if data.date else None
    if module == "projects":
        row = Project(title=data.name, status=data.status, details={
            **data.model_dump(mode="json", include={"phone", "email", "service", "date", "assignee", "notes"}), **extra})
        session.add(row); session.flush()
        return row.id
    contact = Enquiry(name=data.name, phone=data.phone, email=data.email or None, status="New", payload={"service": data.service, **extra})
    session.add(contact)
    if module == "enquiries":
        contact.status = data.status
        contact.payload = {**contact.payload, "date": day, "assignee": data.assignee, "notes": data.notes}
        session.flush()
        return contact.id
    kind = "lead" if module == "leads" else "appointment"
    contact.payload = {**contact.payload, "origin": kind, kind: {"assignee": data.assignee, "date": day}}
    when = starts_at(data) if module == "appointments" else None
    session.flush()
    lead = Lead(enquiry_id=contact.id, status=data.status if module == "leads" else "New", notes=data.notes)
    session.add(lead); session.flush()
    if module == "leads":
        return lead.id
    row = Appointment(lead_id=lead.id, starts_at=when, status=data.status, notes=data.notes)
    session.add(row); session.flush()
    return row.id


TABLES = {"enquiries": Enquiry, "leads": Lead, "appointments": Appointment, "projects": Project}


def find(session: Session, module: str, record_id: str):
    if module in DOCUMENTS:
        row = session.scalar(select(SystemSetting).where(SystemSetting.key == f"{module}:{record_id}"))
    else:
        row = session.get(TABLES[module], record_id)
    if row is None:
        raise HTTPException(404, "This record no longer exists. Reload the page.")
    return row


def contact_of(session: Session, row: Lead | Appointment) -> Enquiry | None:
    lead = session.get(Lead, row.lead_id) if isinstance(row, Appointment) and row.lead_id else row
    return session.get(Enquiry, lead.enquiry_id) if isinstance(lead, Lead) and lead.enquiry_id else None


def view(session: Session, module: str, row) -> dict:
    if module in DOCUMENTS: return document_view(row)
    if module == "projects": return project_view(row)
    if module == "enquiries": return enquiry_view(row)
    contact = contact_of(session, row)
    return lead_view(row, contact) if module == "leads" else appointment_view(row, contact)


def discard_files(files: list[dict]) -> None:
    """Best effort: a leftover image is better than a failed save."""
    if not files:
        return
    try:
        configure_cloudinary()
        for item in files:
            if item["public_id"].startswith(DESIGN_FOLDER):
                cloudinary.uploader.destroy(item["public_id"], resource_type="image", invalidate=True)
    except Exception:
        logging.getLogger(__name__).warning("Could not remove unused design images")


@router.get("/records/{module}")
def list_records(module: str, user: User = Depends(current_user), session: Session = Depends(db)):
    if module not in STATUSES: raise HTTPException(404, "Unknown workspace area")
    check_access(user, module)
    return {"statuses": STATUSES[module], "records": read_all(session, module)}


@router.post("/records/{module}", status_code=201)
def add_record(module: str, body: dict, user: User = Depends(current_user), session: Session = Depends(db)):
    if module not in STATUSES: raise HTTPException(404, "Unknown workspace area")
    check_access(user, module)
    data = parse(module, body)
    record_id = create_record(session, module, data)
    audit(session, user, "Created", module, record_id, data.name)
    session.commit()
    return view(session, module, find(session, module, record_id))


@router.put("/records/{module}/{record_id}")
def save_record(module: str, record_id: str, body: dict, user: User = Depends(current_user), session: Session = Depends(db)):
    if module not in STATUSES: raise HTTPException(404, "Unknown workspace area")
    check_access(user, module)
    data = parse(module, body)
    row = find(session, module, record_id)
    dropped: list[dict] = []
    if module in DOCUMENTS:
        value = {**row.value, **data.model_dump(mode="json")}
        if module == "testimonials":
            value["message"] = row.value["message"]  # a customer's own words are never edited
        if module == "designs":
            kept = {item["public_id"] for item in value["files"]}
            dropped = [item for item in row.value.get("files", []) if item["public_id"] not in kept]
        row.value = value
    elif module == "projects":
        row.title, row.status = data.name, data.status
        row.details = {**(row.details or {}), **data.model_dump(mode="json", include={"phone", "email", "service", "date", "assignee", "notes"})}
    elif module == "enquiries":
        fill_contact(row, data, date=str(data.date) if data.date else None, assignee=data.assignee, notes=data.notes)
        row.status = data.status
    else:
        kind = "lead" if module == "leads" else "appointment"
        contact = contact_of(session, row)
        if contact:
            fill_contact(contact, data, **{kind: {"assignee": data.assignee, "date": str(data.date) if data.date else None}})
        if module == "appointments":
            row.starts_at = starts_at(data)
        row.status, row.notes = data.status, data.notes
    audit(session, user, "Updated", module, record_id, f"{data.name} · {data.status}")
    session.commit()
    discard_files(dropped)
    return view(session, module, row)


@router.delete("/records/{module}/{record_id}", status_code=204)
def delete_record(module: str, record_id: str, user: User = Depends(current_user), session: Session = Depends(db)):
    if module not in STATUSES: raise HTTPException(404, "Unknown workspace area")
    check_access(user, module)
    row = find(session, module, record_id)
    label = view(session, module, row)["name"]
    dropped = row.value.get("files", []) if module == "designs" else []
    contact = contact_of(session, row) if module in {"leads", "appointments"} else None
    lead = session.get(Lead, row.lead_id) if module == "appointments" and row.lead_id else None
    if module == "enquiries" and session.scalar(select(Lead.id).where(Lead.enquiry_id == row.id).limit(1)):
        raise HTTPException(409, "This enquiry has a lead. Delete the lead first.")
    if module == "leads" and session.scalar(select(Appointment.id).where(Appointment.lead_id == row.id).limit(1)):
        raise HTTPException(409, "This lead has an appointment. Delete the appointment first.")
    session.delete(row); session.flush()
    # Remove the hidden contact that only existed to back this record.
    if contact and origin(contact) == ("lead" if module == "leads" else "appointment"):
        if lead: session.delete(lead); session.flush()
        session.delete(contact)
    audit(session, user, "Deleted", module, record_id, label)
    session.commit()
    discard_files(dropped)


@router.post("/enquiries/{record_id}/convert")
def convert_enquiry(record_id: str, user: User = Depends(allow("leads")), session: Session = Depends(db)):
    enquiry = find(session, "enquiries", record_id)
    lead = session.scalar(select(Lead).where(Lead.enquiry_id == enquiry.id))
    if lead is None:
        payload = enquiry.payload or {}
        lead = Lead(enquiry_id=enquiry.id, status="New", notes=payload.get("notes") or payload.get("message", ""))
        enquiry.payload = {**payload, "lead": {"assignee": payload.get("assignee", ""), "date": payload.get("date")}}
        session.add(lead); session.flush()
        audit(session, user, "Converted to lead", "enquiries", enquiry.id, enquiry.name)
    enquiry.status = "Converted"
    session.commit()
    return lead_view(lead, enquiry)


@router.post("/files", dependencies=[Depends(allow("designs"))])
async def upload_design_file(image: UploadFile = File(...)):
    result = await save_upload(image, "designs")
    return {"url": result["secure_url"], "public_id": result["public_id"]}


# --- overview --------------------------------------------------------------------------

@router.get("/summary")
def summary(start: OptionalDate = None, end: OptionalDate = None, user: User = Depends(current_user), session: Session = Depends(db)):
    if user.role not in ROLES:
        raise HTTPException(403, "Your role does not have access to this area")
    if start or end:
        check_access(user, "reports")

    def inside(item: dict) -> bool:
        day = local_day(datetime.fromisoformat(item["created"].removesuffix("Z")))
        return (not start or day >= start) and (not end or day <= end)

    data = {module: [r for r in read_all(session, module) if inside(r)] for module in ("enquiries", "leads", "projects", "quotations", "appointments")}
    today = local_day(datetime.utcnow())
    anchor = min(end, today) if end else today
    months = []
    for back in range(5, -1, -1):
        year, month = divmod(anchor.year * 12 + anchor.month - 1 - back, 12)
        prefix = f"{year}-{month + 1:02d}"
        months.append({"month": date(year, month + 1, 1).strftime("%b"), "enquiries": sum(
            str(local_day(datetime.fromisoformat(e["created"].removesuffix("Z")))).startswith(prefix) for e in data["enquiries"])})
    count = lambda module, *states: sum(r["status"] in states for r in data[module])
    return {
        "metrics": {
            "enquiries": len(data["enquiries"]), "new_enquiries": count("enquiries", "New"),
            "active_leads": count("leads", "New", "Contacted", "Qualified"),
            "active_projects": count("projects", "Planning", "Design", "Approval", "Quotation", "Execution"),
            "completed_projects": count("projects", "Completed"),
            "pending_quotations": count("quotations", "Draft", "Sent", "Revised"),
            "upcoming_appointments": sum(a["date"] >= str(today) and a["status"] in {"Requested", "Confirmed", "Rescheduled"} for a in data["appointments"]),
        },
        "months": months,
        "projects": [{"name": s, "value": count("projects", s)} for s in STATUSES["projects"] if count("projects", s)],
        # Customer details only for roles that may open Enquiries.
        "enquiries": (data["enquiries"] if start or end else data["enquiries"][:5]) if user.role in ACCESS["enquiries"] else [],
    }


@router.get("/access")
def access(user: User = Depends(current_user)):
    return {"roles": ROLES, "areas": [{"area": area, "roles": [r for r in ROLES if r in allowed]} for area, allowed in ACCESS.items()],
            "mine": [area for area, allowed in ACCESS.items() if user.role in allowed]}


@router.get("/audit-logs", dependencies=[Depends(allow("audit-logs"))])
def audit_logs(session: Session = Depends(db)):
    rows = session.execute(select(AuditLog, User.display_name).outerjoin(User, AuditLog.actor_id == User.id)
                           .order_by(AuditLog.created_at.desc()).limit(200)).all()
    return [{"id": row.id, "user": name or "System", "action": row.action, "entity": row.entity_type,
             "description": (row.details or {}).get("description", ""), "created": iso(row.created_at)} for row, name in rows]


@router.get("/integrations", dependencies=[Depends(allow("integrations"))])
def integrations(session: Session = Depends(db)):
    settings = get_settings()
    contact = session.scalar(select(SystemSetting).where(SystemSetting.key == "published_company_sections"))
    website = [row for row in read_all(session, "enquiries") if row["source"] != "manual" and not row["sample"]]
    images = session.scalar(select(func.count()).select_from(MediaAsset)) or 0
    has_media = bool(settings.cloudinary_cloud_name and settings.cloudinary_api_key and settings.cloudinary_api_secret)
    whatsapp = (((contact.value or {}).get("content") or {}).get("contact") or {}).get("whatsapp") if contact else None
    return [
        {"name": "Website enquiries", "connected": True, "detail": f"{len(website)} received from the website forms.",
         "last": website[0]["created"] if website else None},
        {"name": "Database", "connected": True, "detail": "Studio records are saved here.", "last": None},
        {"name": "Cloudinary images", "connected": has_media, "detail": f"{images} images stored." if has_media else "Add the Cloudinary keys on the server.", "last": None},
        {"name": "WhatsApp", "connected": True, "detail": "Opens a chat with the message filled in" + (f" ({whatsapp})." if whatsapp else ".") + " You press send yourself.", "last": None},
        {"name": "Email", "connected": False, "detail": "No email service is set up, so the site cannot send emails.", "last": None},
        {"name": "Meta", "connected": False, "detail": "No Meta account is linked.", "last": None},
    ]


# --- employees -------------------------------------------------------------------------

class EmployeeCreate(BaseModel):
    name: Name
    email: EmailStr
    role: Literal["owner", "manager", "designer", "sales", "editor"]
    password: str = Field(min_length=12, max_length=128)


class EmployeeUpdate(BaseModel):
    name: Name
    role: Literal["owner", "manager", "designer", "sales", "editor"]
    active: bool
    password: str | None = Field(default=None, min_length=12, max_length=128)


def employee_view(row: User) -> dict:
    return {"id": row.id, "name": row.display_name, "email": row.email, "role": row.role, "active": bool(row.is_active),
            "sample": row.email.endswith("@example.com"), "created": iso(row.created_at)}


@router.get("/employees", dependencies=[Depends(allow("employees"))])
def employees(session: Session = Depends(db)):
    return [employee_view(row) for row in session.scalars(select(User).where(User.role.in_(ROLES)).order_by(User.created_at))]


@router.post("/employees", status_code=201)
def add_employee(body: EmployeeCreate, user: User = Depends(allow("employees")), session: Session = Depends(db)):
    row = User(email=body.email.lower(), display_name=body.name, role=body.role, is_active=True, password_hash=passwords.hash(body.password))
    session.add(row)
    try:
        session.flush()
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, "An account with this email already exists") from None
    audit(session, user, "Created", "employees", row.id, f"{row.display_name} · {row.role}")
    session.commit()
    return employee_view(row)


@router.put("/employees/{employee_id}")
def save_employee(employee_id: str, body: EmployeeUpdate, user: User = Depends(allow("employees")), session: Session = Depends(db)):
    row = session.get(User, employee_id)
    if not row or row.role not in ROLES: raise HTTPException(404, "Employee was not found")
    if row.id == user.id and (body.role != row.role or not body.active or body.password):
        raise HTTPException(409, "You cannot change your own role or access here. Use Settings to change your password.")
    if body.active and not row.password_hash.startswith("$") and not body.password:
        raise HTTPException(422, "Set a password before activating this account")
    row.display_name, row.role, row.is_active = body.name, body.role, body.active
    if body.password: row.password_hash = passwords.hash(body.password)
    if body.password or not body.active:
        session.execute(update(AdminSession).where(AdminSession.user_id == row.id, AdminSession.revoked_at.is_(None)).values(revoked_at=datetime.utcnow()))
    audit(session, user, "Updated", "employees", row.id, f"{row.display_name} · {row.role} · {'active' if body.active else 'inactive'}")
    session.commit()
    return employee_view(row)


@router.delete("/employees/{employee_id}", status_code=204)
def delete_employee(employee_id: str, user: User = Depends(allow("employees")), session: Session = Depends(db)):
    row = session.get(User, employee_id)
    if not row or row.role not in ROLES: raise HTTPException(404, "Employee was not found")
    if row.id == user.id: raise HTTPException(409, "You cannot delete your own account")
    used = any(session.scalar(select(column).where(column == row.id).limit(1)) for column in (AdminSession.user_id, AuditLog.actor_id, MediaAsset.owner_id))
    if used: raise HTTPException(409, "This person has used the workspace. Turn off their access instead.")
    session.delete(row)
    audit(session, user, "Deleted", "employees", employee_id, row.display_name)
    session.commit()
