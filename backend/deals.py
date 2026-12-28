from datetime import date
from typing import Annotated, Any, Literal

import sqlalchemy as sa
from fastapi import APIRouter
from pydantic import BaseModel, Field

from backend.auth import CurrentUser
from backend.database import engine
from backend.history import history_of
from backend.inputs import Name, RecordId, check_today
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

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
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
    stage: Stage
    value: Annotated[int, Field(ge=0, le=1_000_000_000)]
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    # The form keeps a won or lost deal's date out of the future, as only it knows
    # what day it is for the person.
    close_date: date

    def checked_values(self, connection: sa.Connection) -> dict[str, Any]:
        linked_record(connection, organizations, self.organization_id)
        linked_record(connection, contacts, self.contact_id)
        values = self.model_dump()
        if self.probability is None or self.stage not in OPEN_STAGES:
            values["probability"] = USUAL_PROBABILITY[self.stage]
        return values


class MoveInput(BaseModel):
    stage: Stage
    before_id: RecordId | None = None  # the card just below, or none at the end
    today: date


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


def lock_board(connection: sa.Connection) -> None:
    """Lets one person move a card at a time, and nobody change a deal meanwhile.

    By id, as deleting an organization or contact locks its deals. Only the column's
    own deals wouldn't do: a card that arrived during the wait would lose its place.
    """
    # shortcut: locks every deal, so give each column a lock past a few thousand.
    in_order = sa.select(deals.c.id).order_by(deals.c.id)
    connection.scalars(in_order.with_for_update()).all()


def make_room(connection: sa.Connection, body: MoveInput, id: int) -> int:
    """A free position where the card was dropped: the end if none is below it there."""
    in_column = deals.c.stage == body.stage
    card_below = sa.select(deals.c.position).where(
        in_column, deals.c.id == body.before_id
    )
    below = connection.scalar(card_below)
    if below is None:
        last = sa.select(sa.func.max(deals.c.position)).where(in_column)
        position = connection.scalar(last)
        return 0 if position is None else position + 1
    # Cards can share a position, so the ones above it there have to stay.
    place = sa.tuple_(deals.c.position, deals.c.id)
    from_here_down = place >= sa.tuple_(below, body.before_id)
    connection.execute(
        deals.update()
        # Not the moved card, as save_record updates it, and must be the only one to.
        .where(in_column, from_here_down, deals.c.id != id)
        .values(position=deals.c.position + 2)
    )
    return below + 1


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


@router.post("/{id}/move")
def move_deal(id: RecordId, body: MoveInput, user: CurrentUser) -> dict[str, Any]:
    with writing(user) as write:
        check_today(body.today, write.at)
        lock_board(write.connection)
        old_stage = get_record(write.connection, DEALS, id)["stage"]
        position = make_room(write.connection, body, id)
        values: dict[str, Any] = {"position": position}
        if body.stage != old_stage:
            values["stage"] = body.stage
            values["probability"] = USUAL_PROBABILITY[body.stage]
            if body.stage not in OPEN_STAGES:
                values["close_date"] = body.today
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
