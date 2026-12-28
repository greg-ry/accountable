"""Reading and writing records. Every write says who did it, in the history too."""

from collections.abc import Callable, Generator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.dialects import postgresql, sqlite

from backend.auth import User
from backend.database import engine
from backend.history import (
    changes_between,
    id_or_value,
    record_changes,
    record_history,
)
from backend.tables import activities, contacts, deals, organizations, people

INSERT = {"postgresql": postgresql.insert, "sqlite": sqlite.insert}
ONE_OF = {
    organizations: "organization",
    contacts: "contact",
    deals: "deal",
    activities: "activity",
}

adder = people.alias("adder")
changer = people.alias("changer")


@dataclass(frozen=True)
class Write:
    connection: sa.Connection
    person_id: str
    at: datetime


@dataclass(frozen=True)
class Section:
    kind: str
    table: sa.Table
    select: Callable[[], sa.Select]
    to_record: Callable[[sa.RowMapping], dict[str, Any]]
    fields: tuple[str, ...]  # the ones history follows, named as in the record


@contextmanager
def writing(user: User) -> Generator[Write]:
    """One transaction, saved when the block ends and undone if it raises."""
    with engine().begin() as connection:
        add_or_rename_person(connection, user)
        yield Write(connection, person_id=user.id, at=datetime.now(UTC))


def add_or_rename_person(connection: sa.Connection, user: User) -> None:
    insert = INSERT[connection.dialect.name](people)
    connection.execute(
        insert.values(id=user.id, name=user.name).on_conflict_do_update(
            index_elements=["id"], set_={"name": user.name}
        )
    )


def select_with_people(table: sa.Table) -> sa.Select:
    """Every column of the table, with the names that `audit` reads."""
    return sa.select(
        table,
        adder.c.name.label("added_by_name"),
        changer.c.name.label("changed_by_name"),
    ).select_from(
        table.join(adder, table.c.added_by == adder.c.id).join(
            changer, table.c.changed_by == changer.c.id
        )
    )


def audit(row: sa.RowMapping) -> dict[str, Any]:
    return {
        "added_by": row["added_by_name"],
        "added_at": row["added_at"],
        "changed_by": row["changed_by_name"],
        "changed_at": row["changed_at"],
    }


def linked(row: sa.RowMapping, field: str) -> dict[str, Any] | None:
    """The record a link points to, from its `_id` and `_name` columns."""
    if row[f"{field}_id"] is None:
        return None
    return {"id": row[f"{field}_id"], "name": row[f"{field}_name"]}


def list_records(connection: sa.Connection, section: Section) -> list[dict[str, Any]]:
    rows = connection.execute(section.select().order_by(section.table.c.id))
    return [section.to_record(row) for row in rows.mappings()]


def get_record(
    connection: sa.Connection, section: Section, record_id: int
) -> dict[str, Any]:
    this_record = section.table.c.id == record_id
    row = connection.execute(section.select().where(this_record)).mappings().first()
    if row is None:
        raise gone(section.table)
    return section.to_record(row)


def lock_to_link(connection: sa.Connection, table: sa.Table, record_id: int) -> bool:
    """Keeps a record from being deleted until the transaction ends. False if gone."""
    this_record = sa.select(table.c.id).where(table.c.id == record_id)
    # The lock a foreign key takes, so two saves with the same link don't wait.
    keep = this_record.with_for_update(read=True, key_share=True)
    return connection.scalar(keep) is not None


def linked_record(
    connection: sa.Connection, table: sa.Table, record_id: int | None
) -> None:
    """Refuses a link to a record that doesn't exist, and keeps it from being deleted.

    Call it before locking the record that has the link: a delete locks organizations,
    then contacts, then deals, and another order could end one of the two saves.
    """
    if record_id is not None and not lock_to_link(connection, table, record_id):
        message = f"That {ONE_OF[table]} no longer exists. Choose another."
        raise HTTPException(422, message)


def count_linked(
    connection: sa.Connection,
    section: Section,
    record_id: int,
    tables: tuple[sa.Table, ...],
) -> dict[str, int]:
    get_record(connection, section, record_id)
    return {
        table.name: connection.scalars(
            sa.select(sa.func.count()).where(table.c[f"{section.kind}_id"] == record_id)
        ).one()
        for table in tables
    }


def lock_record(write: Write, table: sa.Table, record_id: int) -> None:
    """Makes anyone else saving this record wait until this transaction ends."""
    lock = sa.select(table.c.id).where(table.c.id == record_id).with_for_update()
    if write.connection.scalar(lock) is None:
        raise gone(table)


def insert_record(write: Write, table: sa.Table, values: dict[str, Any]) -> int:
    added = {"added_by": write.person_id, "added_at": write.at}
    return write.connection.execute(
        table.insert().values(values | added | changed_now(write)).returning(table.c.id)
    ).scalar_one()


def add_record(
    write: Write, section: Section, values: dict[str, Any]
) -> dict[str, Any]:
    new_id = insert_record(write, section.table, values)
    record_history(write, section.kind, new_id, "added")
    return get_record(write.connection, section, new_id)


def is_change(section: Section, old: dict[str, Any], values: dict[str, Any]) -> bool:
    """Whether a field that history follows gets another value."""
    by_field = {column.removesuffix("_id"): value for column, value in values.items()}
    return any(
        id_or_value(old[field]) != by_field[field]
        for field in section.fields
        if field in by_field
    )


def save_record(
    write: Write, section: Section, record_id: int, values: dict[str, Any]
) -> dict[str, Any]:
    lock_record(write, section.table, record_id)
    update = section.table.update().where(section.table.c.id == record_id)
    old = get_record(write.connection, section, record_id)
    if is_change(section, old, values):
        values = values | changed_now(write)
    # Once only: on a second update Postgres locks every record this one links to,
    # which is out of order and could end this save or a delete.
    write.connection.execute(update.values(values))
    new = get_record(write.connection, section, record_id)
    changes = changes_between(old, new, section.fields)
    if not changes:
        return new
    stages = {}
    if old.get("stage") != new.get("stage"):
        stages = {"from_stage": old["stage"], "to_stage": new["stage"]}
    record_history(write, section.kind, record_id, "changed", changes=changes, **stages)
    return new


def unlink(write: Write, section: Section, field: str, linked_id: int) -> None:
    """Empties the link in every record that has it, before the linked one is deleted."""
    table = section.table
    link = table.c[f"{field}_id"]
    has_link = link == linked_id
    in_order = sa.select(table.c.id).where(has_link).order_by(table.c.id)
    if not write.connection.scalars(in_order.with_for_update()).all():
        return
    rows = write.connection.execute(section.select().where(has_link)).mappings()
    records = [section.to_record(row) for row in rows]
    write.connection.execute(
        table.update().where(has_link).values({link: None, **changed_now(write)})
    )
    changes = {
        record["id"]: changes_between(record, {field: None}, (field,))
        for record in records
    }
    record_changes(write, section.kind, changes)


def delete_record(write: Write, section: Section, record_id: int) -> None:
    table = section.table
    deleted = write.connection.execute(table.delete().where(table.c.id == record_id))
    if deleted.rowcount == 0:
        raise gone(table)


def changed_now(write: Write) -> dict[str, Any]:
    return {"changed_by": write.person_id, "changed_at": write.at}


def gone(table: sa.Table) -> HTTPException:
    return HTTPException(404, f"This {ONE_OF[table]} no longer exists.")
