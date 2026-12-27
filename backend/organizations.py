import re
from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.auth import CurrentUser
from backend.database import engine
from backend.history import history_of
from backend.inputs import LongText, Name, RecordId, ShortText
from backend.records import (
    Section,
    add_record,
    audit,
    delete_record,
    get_record,
    list_records,
    lock_record,
    save_record,
    select_with_people,
    unlink,
    writing,
)
from backend.tables import contacts, deals, organizations

SCHEME = re.compile(r"[a-z][a-z0-9+.-]*://", re.IGNORECASE)
WEB_ADDRESS = re.compile(
    r"https?://[\w-]+(\.[\w-]+)+(:\d{1,5})?([/?#]\S*)?", re.IGNORECASE
)
LONGEST_WEB_ADDRESS = 200
FIELDS = ("name", "website", "industry", "notes")

router = APIRouter(prefix="/organizations")


class OrganizationInput(BaseModel):
    name: Name
    website: ShortText = None
    industry: ShortText = None
    notes: LongText = None

    def values(self) -> dict[str, Any]:
        return self.model_dump() | {"website": web_address(self.website)}


def web_address(typed: str | None) -> str | None:
    if typed is None:
        return None
    address = typed if SCHEME.match(typed) else f"https://{typed}"
    if len(address) > LONGEST_WEB_ADDRESS or not WEB_ADDRESS.fullmatch(address):
        raise HTTPException(422, "Enter a web address, such as acme.com.")
    return address


def to_organization(row: sa.RowMapping) -> dict[str, Any]:
    return {field: row[field] for field in ("id", *FIELDS)} | audit(row)


ORGANIZATIONS = Section(
    kind="organization",
    table=organizations,
    select=lambda: select_with_people(organizations),
    to_record=to_organization,
    fields=FIELDS,
)


def linked_section(kind: str, table: sa.Table) -> Section:
    """Just enough of a section to empty its links to an organization."""
    return Section(
        kind=kind,
        table=table,
        select=lambda: sa.select(
            table.c.id, table.c.organization_id, organizations.c.name
        ).join(organizations, table.c.organization_id == organizations.c.id),
        to_record=lambda row: {
            "id": row["id"],
            "organization": {"id": row["organization_id"], "name": row["name"]},
        },
        fields=("organization",),
    )


CONTACTS = linked_section("contact", contacts)
DEALS = linked_section("deal", deals)


@router.get("")
def list_organizations() -> list[dict[str, Any]]:
    with engine().connect() as connection:
        return list_records(connection, ORGANIZATIONS)


@router.post("", status_code=201)
def add_organization(body: OrganizationInput, user: CurrentUser) -> dict[str, Any]:
    with writing(user) as write:
        return add_record(write, ORGANIZATIONS, body.values())


@router.get("/{id}")
def get_organization(id: RecordId) -> dict[str, Any]:
    with engine().connect() as connection:
        return get_record(connection, ORGANIZATIONS, id)


@router.put("/{id}")
def save_organization(
    id: RecordId, body: OrganizationInput, user: CurrentUser
) -> dict[str, Any]:
    with writing(user) as write:
        return save_record(write, ORGANIZATIONS, id, body.values())


@router.delete("/{id}", status_code=204)
def delete_organization(id: RecordId, user: CurrentUser) -> None:
    with writing(user) as write:
        # First, so that nobody can link another record to it meanwhile.
        lock_record(write, organizations, id)
        unlink(write, CONTACTS, "organization", id)
        unlink(write, DEALS, "organization", id)
        delete_record(write, ORGANIZATIONS, id)


@router.get("/{id}/links")
def count_links(id: RecordId) -> dict[str, int]:
    with engine().connect() as connection:
        get_record(connection, ORGANIZATIONS, id)
        return {
            table.name: connection.scalars(
                sa.select(sa.func.count()).where(table.c.organization_id == id)
            ).one()
            for table in (contacts, deals)
        }


@router.get("/{id}/history")
def organization_history(id: RecordId) -> list[dict[str, Any]]:
    with engine().connect() as connection:
        get_record(connection, ORGANIZATIONS, id)
        return history_of(connection, "organization", id)
