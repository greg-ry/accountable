import os
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime

import pytest
import sqlalchemy as sa

from backend.auth import User
from backend.history import changes_between, history_of
from backend.organizations import ORGANIZATIONS
from backend.records import Section, add_record, save_record, writing
from backend.tables import contacts, deals, history

ADA = User(id="user-1", email="ada@example.com", name="Ada Example")

DEALS = Section(
    kind="deal",
    table=deals,
    select=lambda: sa.select(deals),
    to_record=dict,
    fields=("name", "stage", "close_date"),
)
DEAL = {
    "name": "Renewal",
    "stage": "proposal",
    "value": 100,
    "probability": 50,
    "close_date": date(2026, 4, 1),
    "position": 0,
}


@pytest.fixture
def ada(sign_in):
    return sign_in()


@pytest.fixture
def sam(sign_in):
    return sign_in("Sam Example", "user-2")


@pytest.fixture
def acme(client, ada) -> str:
    """The address of an organization that Ada added."""
    body = {"name": "Acme", "industry": "Retail"}
    added = client.post("/api/organizations", json=body, headers=ada).json()
    return f"/api/organizations/{added['id']}"


def test_an_edit_is_in_the_history(client, ada, sam, acme):
    client.put(acme, json={"name": "Acme", "industry": "Energy"}, headers=sam)
    newest, oldest = client.get(f"{acme}/history", headers=ada).json()
    assert newest["action"] == "changed"
    assert newest["person"] == "Sam Example"
    assert newest["note"] is None
    assert newest["changes"] == [
        {"field": "industry", "old": "Retail", "new": "Energy"}
    ]
    assert oldest["action"] == "added"
    assert oldest["person"] == "Ada Example"
    assert oldest["changes"] == []
    record = client.get(acme, headers=ada).json()
    assert record["added_by"] == "Ada Example"
    assert record["changed_by"] == "Sam Example"
    assert record["added_at"] == oldest["at"]
    assert record["changed_at"] == newest["at"] > oldest["at"]


@pytest.mark.skipif(
    "TEST_POSTGRES_URL" not in os.environ,
    reason="SQLite lets only one person write at a time, so has no row locks",
)
def test_two_saves_at_once_are_both_in_the_history(client, database, ada, sam, acme):
    retail = {"name": "Acme", "industry": "Retail"}
    with ThreadPoolExecutor() as pool:
        with writing(ADA) as write:
            save_record(
                write, ORGANIZATIONS, int(acme.split("/")[-1]), {"industry": "Energy"}
            )
            sams_save = pool.submit(client.put, acme, json=retail, headers=sam)
            wait_until_someone_is_blocked(database)
        assert sams_save.result(timeout=5).json()["industry"] == "Retail"
    entries = client.get(f"{acme}/history", headers=ada).json()
    assert [(entry["person"], entry["changes"]) for entry in entries] == [
        ("Sam Example", [{"field": "industry", "old": "Energy", "new": "Retail"}]),
        ("Ada Example", [{"field": "industry", "old": "Retail", "new": "Energy"}]),
        ("Ada Example", []),
    ]


def wait_until_someone_is_blocked(database: sa.Engine) -> None:
    waiting = sa.table("pg_stat_activity", sa.column("wait_event_type"))
    blocked = sa.select(waiting).where(waiting.c.wait_event_type == "Lock")
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        # A new transaction each time, as Postgres keeps this view still within one.
        with database.connect() as connection:
            if connection.execute(blocked).first():
                return
        time.sleep(0.01)
    raise AssertionError("The second save never waited for the first")


def test_saving_without_a_change_adds_nothing(client, ada, sam, acme):
    before = client.get(acme, headers=ada).json()
    body = {"name": "  Acme ", "industry": "Retail"}
    assert client.put(acme, json=body, headers=sam).json() == before
    assert client.get(acme, headers=ada).json() == before
    assert len(client.get(f"{acme}/history", headers=ada).json()) == 1


def test_a_renamed_person_shows_by_the_new_name_everywhere(client, sign_in, ada, acme):
    renamed = sign_in("Ada Lovelace")
    client.post("/api/organizations", json={"name": "Bolt"}, headers=renamed)
    assert client.get(acme, headers=ada).json()["added_by"] == "Ada Lovelace"
    [entry] = client.get(f"{acme}/history", headers=ada).json()
    assert entry["person"] == "Ada Lovelace"


def test_deleting_an_organization_keeps_its_contacts_and_deals(
    client, database, ada, sam, acme
):
    acme_id = int(acme.split("/")[-1])
    other = client.post("/api/organizations", json={"name": "Bolt"}, headers=ada)
    with writing(ADA) as write:
        audit = {
            "added_by": write.person_id,
            "added_at": write.at,
            "changed_by": write.person_id,
            "changed_at": write.at,
        }
        for organization_id in (acme_id, acme_id, other.json()["id"]):
            contact = {"name": "Kim", "status": "lead", **audit}
            write.connection.execute(
                contacts.insert().values(organization_id=organization_id, **contact)
            )
        write.connection.execute(
            deals.insert().values(organization_id=acme_id, **DEAL, **audit)
        )
    links = client.get(f"{acme}/links", headers=ada)
    assert links.json() == {"contacts": 2, "deals": 1}

    assert client.delete(acme, headers=sam).status_code == 204

    assert client.get(acme, headers=ada).status_code == 404
    unlinked = [{"field": "organization", "old": "Acme", "new": None}]
    with database.connect() as connection:
        for table, kind, count in ((contacts, "contact", 2), (deals, "deal", 1)):
            kept = connection.execute(
                sa.select(table).where(table.c.organization_id.is_(None))
            ).all()
            assert len(kept) == count
            for record in kept:
                assert record.changed_by == "user-2"
                assert record.changed_at > record.added_at
                [entry] = history_of(connection, kind, record.id)
                assert entry["action"] == "changed"
                assert entry["person"] == "Sam Example"
                assert entry["changes"] == unlinked
        about = connection.scalars(sa.select(history.c.organization_id)).all()
        assert acme_id not in about
        # Three unlinked records and Bolt's own entry: Bolt's contact has none.
        assert len(about) == 4


def test_history_has_no_way_to_change_it(client, ada, acme):
    url = f"{acme}/history"
    before = client.get(url, headers=ada).json()
    assert len(before) == 1
    for method in ("POST", "PUT", "DELETE"):
        assert client.request(method, url, headers=ada).status_code == 405
    assert client.get(url, headers=ada).json() == before


def test_a_linked_record_is_compared_by_id_and_written_by_name():
    old = {"organization": {"id": 1, "name": "Acme"}}
    assert changes_between(old, old, ("organization",)) == []
    for new, name in (({"id": 2, "name": "Acme"}, "Acme"), (None, None)):
        assert changes_between(old, {"organization": new}, ("organization",)) == [
            {"field": "organization", "old": "Acme", "new": name}
        ]


def test_dates_are_written_as_iso_text():
    old = {"on": date(2026, 3, 1), "at": datetime(2026, 3, 1, 9, tzinfo=UTC)}
    assert changes_between(old, {"on": None, "at": None}, ("on", "at")) == [
        {"field": "on", "old": "2026-03-01", "new": None},
        {"field": "at", "old": "2026-03-01T09:00:00+00:00", "new": None},
    ]


def test_only_a_change_of_stage_fills_the_stages(database):
    with writing(ADA) as write:
        id = add_record(write, DEALS, DEAL)["id"]
        save_record(write, DEALS, id, {"stage": "won", "close_date": date(2026, 3, 1)})
        save_record(write, DEALS, id, {"name": "Upgrade"})
        rows = write.connection.execute(sa.select(history).order_by(history.c.id)).all()
    stages = [(row.from_stage, row.to_stage) for row in rows]
    assert stages == [(None, None), ("proposal", "won"), (None, None)]
    assert rows[1].changes == [
        {"field": "stage", "old": "proposal", "new": "won"},
        {"field": "close_date", "old": "2026-04-01", "new": "2026-03-01"},
    ]


def test_a_field_history_does_not_follow_is_saved_without_an_entry(database):
    with writing(ADA) as write:
        id = add_record(write, DEALS, DEAL)["id"]
        assert save_record(write, DEALS, id, {"position": -5})["position"] == -5
        assert len(history_of(write.connection, "deal", id)) == 1
