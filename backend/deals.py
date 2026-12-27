from datetime import date
from typing import Annotated, Any, Literal

import sqlalchemy as sa
from fastapi import APIRouter
from pydantic import BaseModel, Field

from backend.auth import CurrentUser
from backend.database import engine
from backend.history import history_of
from backend.inputs import Name, RecordId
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
    writing,
)
from backend.tables import activities, contacts, deals, organizations

OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}
OWN_FIELDS = ("name", "stage", "value", "probability", "close_date", "position")

router = APIRouter(prefix="/deals")


class DealInput(BaseModel):
    name: Name
    organization_id: RecordId | None = None
    contact_id: RecordId | None = None
    stage: Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
    value: Annotated[int, Field(ge=0, le=1_000_000_000)]
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    # The form keeps a won or lost deal's date out of the future, as only it knows
    # what day it is for the person.
    close_date: date

    def checked_values(self, connection: sa.Connection) -> dict[str, Any]:
        linked_record(
            connection,
            organizations,
            self.organization_id,
            "That organization no longer exists. Choose another.",
        )
        linked_record(
            connection,
            contacts,
            self.contact_id,
            "That contact no longer exists. Choose another.",
        )
        values = self.model_dump()
        if self.probability is None or self.stage not in OPEN_STAGES:
            values["probability"] = USUAL_PROBABILITY[self.stage]
        return values


def select_deals() -> sa.Select:
    return (
        select_with_people(deals)
        .add_columns(
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    )


def to_deal(row: sa.RowMapping) -> dict[str, Any]:
    return {
        "id": row["id"],
        **{field: row[field] for field in OWN_FIELDS},
        "organization": linked(row, "organization"),
        "contact": linked(row, "contact"),
        **audit(row),
    }


DEALS = Section(
    kind="deal",
    table=deals,
    select=select_deals,
    to_record=to_deal,
    fields=(
        "name",
        "organization",
        "contact",
        "stage",
        "value",
        "probability",
        "close_date",
    ),
)


def top_of(connection: sa.Connection, stage: str) -> int:
    """The position above every deal in this stage's column."""
    in_column = sa.select(sa.func.min(deals.c.position)).where(deals.c.stage == stage)
    first = connection.scalar(in_column)
    return 0 if first is None else first - 1


@router.get("")
def list_deals() -> list[dict[str, Any]]:
    with engine().connect() as connection:
        return list_records(connection, DEALS)


@router.post("", status_code=201)
def add_deal(body: DealInput, user: CurrentUser) -> dict[str, Any]:
    with writing(user) as write:
        values = body.checked_values(write.connection)
        values["position"] = top_of(write.connection, body.stage)
        return add_record(write, DEALS, values)


@router.get("/{id}")
def get_deal(id: RecordId) -> dict[str, Any]:
    with engine().connect() as connection:
        return get_record(connection, DEALS, id)


@router.put("/{id}")
def save_deal(id: RecordId, body: DealInput, user: CurrentUser) -> dict[str, Any]:
    with writing(user) as write:
        values = body.checked_values(write.connection)
        # Before reading the stage, which someone else may be changing.
        lock_record(write, deals, id)
        if get_record(write.connection, DEALS, id)["stage"] != body.stage:
            values["position"] = top_of(write.connection, body.stage)
        return save_record(write, DEALS, id, values)


@router.delete("/{id}", status_code=204)
def delete_deal(id: RecordId, user: CurrentUser) -> None:
    with writing(user) as write:
        delete_record(write, DEALS, id)


@router.get("/{id}/links")
def count_links(id: RecordId) -> dict[str, int]:
    with engine().connect() as connection:
        return count_linked(connection, DEALS, id, (activities,))


@router.get("/{id}/history")
def deal_history(id: RecordId) -> list[dict[str, Any]]:
    with engine().connect() as connection:
        get_record(connection, DEALS, id)
        return history_of(connection, "deal", id)
