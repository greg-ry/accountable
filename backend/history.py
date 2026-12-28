"""What changed on a record, when, and who did it."""

import re
from collections.abc import Sequence
from datetime import date
from typing import TYPE_CHECKING, Any

import sqlalchemy as sa

from backend.tables import history, people

if TYPE_CHECKING:
    from backend.records import Write


LONGEST_NOTE = 100


def shortened(note: str) -> str:
    """At most 100 characters, cut at a word unless that would lose over half."""
    if len(note) <= LONGEST_NOTE:
        return note
    to_a_word = re.match(r".{50,99}(?=\s)", note, re.DOTALL)
    start = to_a_word[0] if to_a_word else note[: LONGEST_NOTE - 1]
    return start.rstrip() + "…"


def activity_note(type: str, description: str) -> str:
    return shortened(f"{type.capitalize()}: {description}")


def changes_between(
    old: dict[str, Any], new: dict[str, Any], fields: tuple[str, ...]
) -> list[dict[str, Any]]:
    return [
        {"field": field, "old": as_written(old[field]), "new": as_written(new[field])}
        for field in fields
        if id_or_value(old[field]) != id_or_value(new[field])
    ]


def id_or_value(value: Any) -> Any:
    """A linked record is the same one after someone renames it."""
    return value["id"] if isinstance(value, dict) else value


def as_written(value: Any) -> Any:
    if isinstance(value, dict):  # a linked record
        return value["name"]
    if isinstance(value, date):  # or a datetime, which is a date too
        return value.isoformat()
    return value


def record_history(
    write: "Write",
    kind: str,
    record_id: int,
    action: str,
    *,
    changes: Sequence[dict[str, Any]] = (),
    note: str | None = None,
    from_stage: str | None = None,
    to_stage: str | None = None,
) -> None:
    write.connection.execute(
        history.insert().values(
            {
                f"{kind}_id": record_id,
                "at": write.at,
                "person_id": write.person_id,
                "action": action,
                "changes": list(changes),
                "note": note,
                "from_stage": from_stage,
                "to_stage": to_stage,
            }
        )
    )


def record_changes(
    write: "Write", kind: str, changes: dict[int, list[dict[str, Any]]]
) -> None:
    """A `changed` entry for each record id, in one statement."""
    write.connection.execute(
        history.insert(),
        [
            {
                f"{kind}_id": record_id,
                "at": write.at,
                "person_id": write.person_id,
                "action": "changed",
                "changes": changes_to_one,
            }
            for record_id, changes_to_one in changes.items()
        ],
    )


def history_of(
    connection: sa.Connection, kind: str, record_id: int
) -> list[dict[str, Any]]:
    entries = (
        sa.select(
            history.c.id,
            history.c.at,
            people.c.name.label("person"),
            history.c.action,
            history.c.note,
            history.c.changes,
        )
        .join(people, history.c.person_id == people.c.id)
        .where(history.c[f"{kind}_id"] == record_id)
        # By id, not time: a save that waited for another began before it.
        .order_by(history.c.id.desc())
    )
    return [dict(entry) for entry in connection.execute(entries).mappings()]
