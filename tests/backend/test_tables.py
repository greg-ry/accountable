import multiprocessing
import os
from datetime import UTC, date, datetime, timedelta, timezone
from typing import Any

import pytest
import sqlalchemy as sa
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy.exc import IntegrityError, StatementError

from backend.database import upgrade_database
from backend.tables import (
    ACTIVITY_TYPES,
    HISTORY_ACTIONS,
    STAGES,
    STATUSES,
    activities,
    contacts,
    deals,
    history,
    metadata,
    organizations,
    people,
)

WHEN = datetime(2026, 3, 1, 9, 0, tzinfo=UTC)
AUDIT = {"added_by": "u1", "added_at": WHEN, "changed_by": "u1", "changed_at": WHEN}

# A row each table accepts, so that a refusal is down to the one value changed.
ROWS: dict[sa.Table, dict[str, Any]] = {
    organizations: {"name": "Acme", **AUDIT},
    contacts: {"name": "Ada", "status": "lead", **AUDIT},
    deals: {
        "name": "Renewal",
        "stage": "new",
        "value": 0,
        "probability": 10,
        "close_date": date(2026, 4, 1),
        "position": 0,
        **AUDIT,
    },
    activities: {
        "type": "note",
        "contact_id": 1,
        "description": "Hello",
        "happened_at": WHEN,
        "done": False,
        **AUDIT,
    },
    history: {
        "contact_id": 1,
        "at": WHEN,
        "person_id": "u1",
        "action": "added",
        "changes": [],
    },
}


def add(connection: sa.Connection, table: sa.Table, **values: Any) -> int:
    result = connection.execute(table.insert().values(ROWS[table] | values))
    key = result.inserted_primary_key
    assert key is not None
    return key[0]


@pytest.fixture
def connection(database):
    """A connection with a person, a contact and a deal, each with id 1."""
    with database.connect() as connection:
        connection.execute(people.insert().values(id="u1", name="Ada"))
        add(connection, contacts)
        add(connection, deals)
        yield connection


def test_migrated_and_declared_tables_match(database):
    with database.connect() as connection:
        context = MigrationContext.configure(connection)
        assert compare_metadata(context, metadata) == []
        inspector = sa.inspect(connection)
        for table in metadata.tables.values():
            migrated = {c["name"] for c in inspector.get_check_constraints(table.name)}
            declared = {
                c.name for c in table.constraints if isinstance(c, sa.CheckConstraint)
            }
            assert migrated == declared, table.name


def test_foreign_keys_are_enforced(connection):
    with pytest.raises(IntegrityError):
        add(connection, contacts, organization_id=999)


def test_lower_works_beyond_a_to_z(database):
    with database.connect() as connection:
        assert connection.scalar(sa.select(sa.func.lower("ÉCOLE"))) == "école"


def test_times_come_back_in_utc(connection):
    two_hours_east = timezone(timedelta(hours=2))
    added_at = datetime(2026, 3, 1, 1, 30, tzinfo=two_hours_east)
    id = add(connection, organizations, added_at=added_at)
    stored = connection.scalar(
        sa.select(organizations.c.added_at).where(organizations.c.id == id)
    )
    assert stored == datetime(2026, 2, 28, 23, 30, tzinfo=UTC)
    assert stored.utcoffset() == timedelta(0)


def test_a_time_without_a_zone_is_refused(connection):
    with pytest.raises(StatementError, match="time zone"):
        add(connection, organizations, added_at=datetime(2026, 3, 1, 9, 0))


@pytest.mark.parametrize(
    ("table", "bad"),
    [
        pytest.param(contacts, {"status": "vip"}, id="status"),
        pytest.param(deals, {"stage": "closed"}, id="stage"),
        pytest.param(deals, {"value": -1}, id="negative value"),
        pytest.param(deals, {"value": 1_000_000_001}, id="value too large"),
        pytest.param(deals, {"probability": -1}, id="negative probability"),
        pytest.param(deals, {"probability": 101}, id="probability too large"),
        pytest.param(activities, {"type": "fax"}, id="activity type"),
        pytest.param(activities, {"contact_id": None}, id="activity without parent"),
        pytest.param(activities, {"deal_id": 1}, id="activity with two parents"),
        pytest.param(history, {"contact_id": None}, id="history without parent"),
        pytest.param(history, {"deal_id": 1}, id="history with two parents"),
        pytest.param(history, {"action": "deleted"}, id="history action"),
        pytest.param(history, {"changes": None}, id="history without changes"),
        pytest.param(history, {"to_stage": "won"}, id="only the new stage"),
        pytest.param(history, {"from_stage": "new"}, id="only the old stage"),
    ],
)
def test_bad_values_are_refused(connection, table, bad):
    add(connection, table)
    with pytest.raises(IntegrityError):
        add(connection, table, **bad)


@pytest.mark.parametrize(
    ("table", "column", "allowed"),
    [
        (deals, "stage", STAGES),
        (contacts, "status", STATUSES),
        (activities, "type", ACTIVITY_TYPES),
        (history, "action", HISTORY_ACTIONS),
        (deals, "value", (0, 1_000_000_000)),
        (deals, "probability", (0, 100)),
    ],
    ids=lambda value: value if isinstance(value, str) else "",
)
def test_every_allowed_value_is_accepted(connection, table, column, allowed):
    for value in allowed:
        add(connection, table, **{column: value})


@pytest.mark.parametrize("table", ROWS, ids=lambda table: table.name)
def test_ids_are_not_used_again(connection, table):
    deleted = add(connection, table)
    connection.execute(table.delete().where(table.c.id == deleted))
    assert add(connection, table) > deleted


@pytest.mark.skipif(
    "TEST_POSTGRES_URL" not in os.environ,
    reason="only Postgres has the lock that makes a second process wait",
)
def test_two_processes_can_migrate_at_once(database_url):
    # Processes, not threads: Alembic keeps the migration in progress in globals.
    spawn = multiprocessing.get_context("spawn")
    both_ready = spawn.Barrier(2)
    processes = [
        spawn.Process(target=migrate_when_ready, args=(database_url, both_ready))
        for _ in range(2)
    ]
    for process in processes:
        process.start()
    for process in processes:
        process.join(timeout=10)
        process.kill()
    assert [process.exitcode for process in processes] == [0, 0]


def migrate_when_ready(url, both_ready):
    both_ready.wait(timeout=10)
    upgrade_database(url)
