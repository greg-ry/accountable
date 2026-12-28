"""What happened with a contact or a deal: its activities and its changes of stage."""

from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter

from backend.activities import select_activities, to_activity
from backend.contacts import CONTACTS
from backend.database import engine
from backend.deals import DEALS
from backend.inputs import RecordId
from backend.records import get_record, linked
from backend.tables import activities, deals, history, people

router = APIRouter()


# `newest` is how many to read. Each picks them in the order of newest_first.
def activity_items(
    connection: sa.Connection,
    *where: sa.ColumnElement[bool],
    newest: int | None = None,
) -> list[dict[str, Any]]:
    in_order = (
        select_activities()
        .where(*where)
        .order_by(activities.c.happened_at.desc(), activities.c.id.desc())
    )
    rows = connection.execute(in_order.limit(newest)).mappings()
    return [
        {"kind": "activity", "at": row["happened_at"], "activity": to_activity(row)}
        for row in rows
    ]


def stage_items(
    connection: sa.Connection,
    *where: sa.ColumnElement[bool],
    newest: int | None = None,
) -> list[dict[str, Any]]:
    entries = (
        sa.select(
            history.c.id,
            history.c.at,
            people.c.name.label("person"),
            history.c.deal_id,
            deals.c.name.label("deal_name"),
            history.c.from_stage,
            history.c.to_stage,
        )
        .join(people, history.c.person_id == people.c.id)
        .join(deals, history.c.deal_id == deals.c.id)
        .where(history.c.to_stage.is_not(None), *where)
        .order_by(history.c.at.desc(), history.c.id.desc())
        .limit(newest)
    )
    return [
        {
            "kind": "stage",
            "id": row["id"],
            "at": row["at"],
            "person": row["person"],
            "deal": linked(row, "deal"),
            "from_stage": row["from_stage"],
            "to_stage": row["to_stage"],
        }
        for row in connection.execute(entries).mappings()
    ]


def newest_first(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # At equal times, changes of stage come before activities, then the highest id.
    def recency(item: dict[str, Any]) -> tuple:
        is_stage = item["kind"] == "stage"
        id = item["id"] if is_stage else item["activity"]["id"]
        return item["at"], is_stage, id

    return sorted(items, key=recency, reverse=True)


@router.get("/contacts/{id}/timeline")
def contact_timeline(id: RecordId) -> list[dict[str, Any]]:
    with engine().connect() as connection:
        get_record(connection, CONTACTS, id)
        on_their_deal = deals.c.contact_id == id
        on_them = activities.c.contact_id == id
        return newest_first(
            activity_items(connection, sa.or_(on_them, on_their_deal))
            + stage_items(connection, on_their_deal)
        )


@router.get("/deals/{id}/timeline")
def deal_timeline(id: RecordId) -> list[dict[str, Any]]:
    with engine().connect() as connection:
        get_record(connection, DEALS, id)
        return newest_first(
            activity_items(connection, activities.c.deal_id == id)
            + stage_items(connection, history.c.deal_id == id)
        )
