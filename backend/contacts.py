import re
from typing import Any, Literal

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.auth import CurrentUser
from backend.database import engine
from backend.history import history_of
from backend.inputs import Name, RecordId, ShortText
from backend.records import (
    Section,
    add_record,
    audit,
    count_linked,
    delete_record,
    get_record,
    linked,
    linked_record,
    list_records,
    lock_record,
    save_record,
    select_with_people,
    unlink,
    writing,
)
from backend.tables import activities, contacts, deals, organizations

EMAIL = re.compile(r"[^\s@]+@[^\s@]+")
OWN_FIELDS = ("name", "email", "phone", "job_title", "status")

router = APIRouter(prefix="/contacts")


class ContactInput(BaseModel):
    name: Name
    email: ShortText = None
    phone: ShortText = None
    job_title: ShortText = None
    organization_id: RecordId | None = None
    status: Literal["lead", "qualified", "customer"]

    def checked_values(self, connection: sa.Connection) -> dict[str, Any]:
        if self.email and not EMAIL.fullmatch(self.email):
            raise HTTPException(422, "Enter an email address, such as ana@example.com.")
        linked_record(
            connection,
            organizations,
            self.organization_id,
            "That organization no longer exists. Choose another.",
        )
        return self.model_dump()


def select_contacts() -> sa.Select:
    return (
        select_with_people(contacts)
        .add_columns(organizations.c.name.label("organization_name"))
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )


def to_contact(row: sa.RowMapping) -> dict[str, Any]:
    return {
        "id": row["id"],
        **{field: row[field] for field in OWN_FIELDS},
        "organization": linked(row, "organization"),
        **audit(row),
    }


CONTACTS = Section(
    kind="contact",
    table=contacts,
    select=select_contacts,
    to_record=to_contact,
    fields=("name", "email", "phone", "job_title", "organization", "status"),
)

# Just enough of a section to empty a deal's links.
DEALS = Section(
    kind="deal",
    table=deals,
    select=lambda: (
        sa.select(
            deals.c.id,
            deals.c.organization_id,
            organizations.c.name.label("organization_name"),
            deals.c.contact_id,
            contacts.c.name.label("contact_name"),
        )
        .select_from(deals)
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    ),
    to_record=lambda row: {
        "id": row["id"],
        "organization": linked(row, "organization"),
        "contact": linked(row, "contact"),
    },
    fields=("organization", "contact"),
)


@router.get("")
def list_contacts() -> list[dict[str, Any]]:
    with engine().connect() as connection:
        return list_records(connection, CONTACTS)


@router.post("", status_code=201)
def add_contact(body: ContactInput, user: CurrentUser) -> dict[str, Any]:
    with writing(user) as write:
        return add_record(write, CONTACTS, body.checked_values(write.connection))


@router.get("/{id}")
def get_contact(id: RecordId) -> dict[str, Any]:
    with engine().connect() as connection:
        return get_record(connection, CONTACTS, id)


@router.put("/{id}")
def save_contact(id: RecordId, body: ContactInput, user: CurrentUser) -> dict[str, Any]:
    with writing(user) as write:
        return save_record(write, CONTACTS, id, body.checked_values(write.connection))


@router.delete("/{id}", status_code=204)
def delete_contact(id: RecordId, user: CurrentUser) -> None:
    with writing(user) as write:
        # First, so that nobody can link another record to it meanwhile.
        lock_record(write, contacts, id)
        unlink(write, DEALS, "contact", id)
        delete_record(write, CONTACTS, id)


@router.get("/{id}/links")
def count_links(id: RecordId) -> dict[str, int]:
    with engine().connect() as connection:
        return count_linked(connection, CONTACTS, id, (deals, activities))


@router.get("/{id}/history")
def contact_history(id: RecordId) -> list[dict[str, Any]]:
    with engine().connect() as connection:
        get_record(connection, CONTACTS, id)
        return history_of(connection, "contact", id)
