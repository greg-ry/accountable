from datetime import UTC, date, datetime
from typing import Annotated, Any, Literal, Self

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException
from pydantic import AfterValidator, AwareDatetime, BaseModel, Field, model_validator

from backend.auth import CurrentUser, User
from backend.history import activity_note, changes_between, record_history
from backend.inputs import RecordId, Text
from backend.records import (
    Section,
    Write,
    audit,
    changed_now,
    delete_record,
    get_record,
    gone,
    insert_record,
    linked,
    lock_record,
    lock_to_link,
    select_with_people,
    writing,
)
from backend.tables import activities, contacts, deals

OWN_FIELDS = ("type", "description", "happened_at", "follow_up_on", "done")
PARENTS = {"contact": contacts, "deal": deals}

router = APIRouter(prefix="/activities")


def utc_minute(time: datetime) -> datetime:
    try:
        return time.astimezone(UTC).replace(second=0, microsecond=0)
    except OverflowError as error:
        raise ValueError("This time is too early or too late") from error


class ActivityChange(BaseModel):
    type: Literal["note", "call", "email"]
    description: Annotated[Text, Field(min_length=1, max_length=10_000)]
    happened_at: Annotated[AwareDatetime, AfterValidator(utc_minute)]
    follow_up_on: date | None = None
    done: bool = False


class ActivityInput(ActivityChange):
    contact_id: RecordId | None = None
    deal_id: RecordId | None = None

    @model_validator(mode="after")
    def has_one_parent(self) -> Self:
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("An activity belongs to one contact or one deal")
        return self


class DoneInput(BaseModel):
    done: bool


def select_activities() -> sa.Select:
    return (
        select_with_people(activities)
        .add_columns(
            contacts.c.name.label("contact_name"), deals.c.name.label("deal_name")
        )
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
    )


def to_activity(row: sa.RowMapping) -> dict[str, Any]:
    return {
        "id": row["id"],
        **{field: row[field] for field in OWN_FIELDS},
        "contact": linked(row, "contact"),
        "deal": linked(row, "deal"),
        **audit(row),
    }


ACTIVITIES = Section(
    kind="activity",
    table=activities,
    select=select_activities,
    to_record=to_activity,
    fields=OWN_FIELDS,
)


def parent_of(activity: dict[str, Any]) -> tuple[str, int]:
    kind = "contact" if activity["contact"] else "deal"
    return kind, activity[kind]["id"]


def lock_parent(write: Write, kind: str, parent_id: int) -> None:
    table = PARENTS[kind]
    if not lock_to_link(write.connection, table, parent_id):
        raise HTTPException(422, gone(table).detail)


def locked_activity(write: Write, id: int) -> dict[str, Any]:
    """The activity as it is once nobody else can change it."""
    # Its contact or deal first, as deleting that one locks them in this order.
    lock_parent(write, *parent_of(get_record(write.connection, ACTIVITIES, id)))
    lock_record(write, activities, id)
    return get_record(write.connection, ACTIVITIES, id)


def done_only_with_a_date(values: dict[str, Any]) -> dict[str, Any]:
    return values | {"done": values["done"] and values["follow_up_on"] is not None}


def record_on_parent(
    write: Write, action: str, activity: dict[str, Any], **details: Any
) -> None:
    note = activity_note(activity["type"], activity["description"])
    record_history(write, *parent_of(activity), action, note=note, **details)


def change_activity(user: User, id: int, values: dict[str, Any]) -> dict[str, Any]:
    with writing(user) as write:
        old = locked_activity(write, id)
        new = done_only_with_a_date(old | values)
        changes = changes_between(old, new, OWN_FIELDS)
        if not changes:
            return old
        update = activities.update().where(activities.c.id == id)
        own_values = {field: new[field] for field in OWN_FIELDS}
        write.connection.execute(update.values(own_values | changed_now(write)))
        record_on_parent(write, "activity_changed", new, changes=changes)
        return get_record(write.connection, ACTIVITIES, id)


@router.post("", status_code=201)
def add_activity(body: ActivityInput, user: CurrentUser) -> dict[str, Any]:
    with writing(user) as write:
        if body.contact_id is not None:
            lock_parent(write, "contact", body.contact_id)
        if body.deal_id is not None:
            lock_parent(write, "deal", body.deal_id)
        values = done_only_with_a_date(body.model_dump())
        id = insert_record(write, activities, values)
        activity = get_record(write.connection, ACTIVITIES, id)
        record_on_parent(write, "activity_added", activity)
        return activity


@router.put("/{id}")
def save_activity(
    id: RecordId, body: ActivityChange, user: CurrentUser
) -> dict[str, Any]:
    # Without done it stays as it is, so that an older form can't undo a tick.
    return change_activity(user, id, body.model_dump(exclude_unset=True))


@router.put("/{id}/done")
def mark_done(id: RecordId, body: DoneInput, user: CurrentUser) -> dict[str, Any]:
    return change_activity(user, id, body.model_dump())


@router.delete("/{id}", status_code=204)
def delete_activity(id: RecordId, user: CurrentUser) -> None:
    with writing(user) as write:
        activity = locked_activity(write, id)
        delete_record(write, ACTIVITIES, id)
        record_on_parent(write, "activity_deleted", activity)
