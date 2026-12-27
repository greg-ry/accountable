from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
import sqlalchemy as sa
from conftest import lock, needs_row_locks, wait_until_blocked

from backend.tables import activities, contacts, deals

ACTIVITIES = "/api/activities"
CALL = {
    "type": "call",
    "description": "Agreed the price",
    "happened_at": "2026-03-01T10:15:00Z",
    "follow_up_on": "2026-03-08",
    "done": False,
}
PARENTS = {
    "contact": ("/api/contacts", {"name": "Kim", "status": "lead"}),
    "deal": (
        "/api/deals",
        {
            "name": "Renewal",
            "stage": "proposal",
            "value": 100,
            "close_date": "2026-04-01",
        },
    ),
}
TABLES = {"contact": contacts, "deal": deals}
CHANGES = [
    ("PUT", "", CALL | {"description": "Agreed the terms"}),
    ("PUT", "/done", {"done": True}),
    ("DELETE", "", None),
]
either_parent = pytest.mark.parametrize("kind", ["contact", "deal"])
every_change = pytest.mark.parametrize(("method", "path", "body"), CHANGES)


@pytest.fixture
def add_parent(add):
    def add_one(kind: str) -> dict[str, Any]:
        url, body = PARENTS[kind]
        return add(url, **body)

    return add_one


@pytest.fixture
def deal(add_parent) -> dict[str, Any]:
    return add_parent("deal")


@pytest.fixture
def call(add, deal) -> dict[str, Any]:
    return add(ACTIVITIES, **CALL, deal_id=deal["id"])


@pytest.fixture
def save(client, ada):
    """Saves an activity as the call with these changes."""

    def put(activity: dict[str, Any], headers=ada, **changes) -> dict[str, Any]:
        url = f"{ACTIVITIES}/{activity['id']}"
        saved = client.put(url, json=CALL | changes, headers=headers)
        assert saved.status_code == 200
        return saved.json()

    return put


@pytest.fixture
def mark(client, ada):
    def put(activity: dict[str, Any], done: bool) -> dict[str, Any]:
        url = f"{ACTIVITIES}/{activity['id']}/done"
        saved = client.put(url, json={"done": done}, headers=ada)
        assert saved.status_code == 200
        return saved.json()

    return put


@pytest.fixture
def history(client, ada):
    def entries(parent: dict[str, Any], kind="deal") -> list[dict[str, Any]]:
        url = f"/api/{kind}s/{parent['id']}/history"
        return client.get(url, headers=ada).json()

    return entries


def count_activities(database: sa.Engine) -> int:
    with database.connect() as connection:
        return connection.scalars(
            sa.select(sa.func.count()).select_from(activities)
        ).one()


def test_an_activity_shows_its_contact_or_deal(add, add_parent):
    contact, deal = add_parent("contact"), add_parent("deal")
    on_contact = add(ACTIVITIES, **CALL, contact_id=contact["id"])
    assert on_contact == on_contact | CALL
    assert on_contact["contact"] == {"id": contact["id"], "name": "Kim"}
    assert on_contact["deal"] is None
    assert on_contact["added_by"] == on_contact["changed_by"] == "Ada Example"
    on_deal = add(ACTIVITIES, **CALL, deal_id=deal["id"])
    assert on_deal["deal"] == {"id": deal["id"], "name": "Renewal"}
    assert on_deal["contact"] is None


def test_an_activity_belongs_to_one_record(client, database, ada, add_parent):
    both = {f"{kind}_id": add_parent(kind)["id"] for kind in PARENTS}
    for links in ({}, both):
        response = client.post(ACTIVITIES, json=CALL | links, headers=ada)
        assert response.status_code == 422
    assert count_activities(database) == 0


@either_parent
def test_an_activity_on_a_missing_record_is_refused(client, database, ada, kind):
    body = CALL | {f"{kind}_id": 999}
    response = client.post(ACTIVITIES, json=body, headers=ada)
    assert response.status_code == 422
    assert response.json() == {"detail": f"This {kind} no longer exists."}
    assert count_activities(database) == 0


def test_an_edit_keeps_the_contact_or_deal(add_parent, deal, call, save):
    contact = add_parent("contact")
    saved = save(call, description="New", contact_id=contact["id"], deal_id=None)
    assert saved["description"] == "New"
    assert saved["deal"] == {"id": deal["id"], "name": "Renewal"}
    assert saved["contact"] is None


def test_logging_a_call_is_in_the_deals_history(deal, call, history):
    newest, _added = history(deal)
    assert newest["action"] == "activity_added"
    assert newest["note"] == "Call: Agreed the price"
    assert newest["person"] == "Ada Example"
    assert newest["changes"] == []
    assert newest["at"] == call["added_at"]


def test_a_long_description_is_shortened_in_every_note(
    client, ada, add_parent, add, history
):
    kim = add_parent("contact")
    long = CALL | {"type": "email", "description": "word " * 50}
    url = f"{ACTIVITIES}/{add(ACTIVITIES, **long, contact_id=kim['id'])['id']}"
    client.put(url, json=long | {"follow_up_on": None}, headers=ada)
    client.delete(url, headers=ada)
    notes = [entry["note"] for entry in history(kim, "contact")[:-1]]
    assert notes == ["Email: " + "word " * 17 + "word…"] * 3


def test_editing_and_deleting_are_in_the_history(
    client, ada, sam, deal, call, save, history
):
    saved = save(call, sam, description="Agreed the terms")
    assert (saved["added_by"], saved["changed_by"]) == ("Ada Example", "Sam Example")
    assert saved["changed_at"] > saved["added_at"] == call["added_at"]
    url = f"{ACTIVITIES}/{call['id']}"
    assert client.delete(url, headers=sam).status_code == 204

    deleted, changed, _logged, _added = history(deal)
    assert changed["action"] == "activity_changed"
    assert changed["person"] == deleted["person"] == "Sam Example"
    assert changed["note"] == deleted["note"] == "Call: Agreed the terms"
    assert changed["changes"] == [
        {"field": "description", "old": "Agreed the price", "new": "Agreed the terms"}
    ]
    assert deleted["action"] == "activity_deleted"
    assert deleted["changes"] == []
    assert client.delete(url, headers=sam).status_code == 404
    # The deal itself didn't change.
    assert client.get(f"/api/deals/{deal['id']}", headers=ada).json() == deal


def test_every_field_is_in_the_history(deal, call, save, history):
    new = {
        "type": "email",
        "description": "Sent the terms",
        "happened_at": "2026-03-02T11:30:00Z",
        "follow_up_on": "2026-03-09",
        "done": True,
    }
    assert save(call, **new) == call | new | {
        "changed_at": history(deal)[0]["at"],
    }
    changes = history(deal)[0]["changes"]
    written = new | {"happened_at": "2026-03-02T11:30:00+00:00"}
    assert {change["field"]: change["new"] for change in changes} == written


def test_saving_an_activity_unchanged_adds_nothing(client, sam, add, deal, history):
    seconds = {"happened_at": "2026-03-01T10:15:42.5Z"}
    added = add(ACTIVITIES, **CALL | seconds, deal_id=deal["id"])
    assert added["happened_at"] == "2026-03-01T10:15:00Z"
    url = f"{ACTIVITIES}/{added['id']}"
    # The same time again, as it came back, with seconds and in another zone.
    for same in (added["happened_at"], *seconds.values(), "2026-03-01T12:15:00+02:00"):
        body = CALL | {"happened_at": same}
        assert client.put(url, json=body, headers=sam).json() == added
    done = client.put(f"{url}/done", json={"done": False}, headers=sam)
    assert done.json() == added
    assert len(history(deal)) == 2


def test_done_needs_a_follow_up_date(add, deal, save, mark, history):
    no_date = {"follow_up_on": None, "done": True}
    added = add(ACTIVITIES, **CALL | no_date, deal_id=deal["id"])
    assert added["done"] is False
    assert mark(added, True) == added
    assert save(added, done=True)["done"] is True
    # Removing the date also clears done, and the history says both.
    assert save(added, **no_date)["done"] is False
    assert history(deal)[0]["changes"] == [
        {"field": "follow_up_on", "old": "2026-03-08", "new": None},
        {"field": "done", "old": True, "new": False},
    ]


@pytest.mark.parametrize("done", [True, False])
def test_an_edit_without_done_keeps_it(client, ada, deal, call, mark, history, done):
    mark(call, done)
    body = {field: CALL[field] for field in CALL if field != "done"}
    url = f"{ACTIVITIES}/{call['id']}"
    edited = client.put(url, json=body | {"description": "New"}, headers=ada)
    assert (edited.json()["description"], edited.json()["done"]) == ("New", done)
    assert [change["field"] for change in history(deal)[0]["changes"]] == [
        "description"
    ]


def test_an_edit_without_done_clears_it_with_the_date(client, ada, call, mark):
    mark(call, True)
    body = {field: CALL[field] for field in CALL if field != "done"}
    url = f"{ACTIVITIES}/{call['id']}"
    edited = client.put(url, json=body | {"follow_up_on": None}, headers=ada)
    assert (edited.json()["follow_up_on"], edited.json()["done"]) == (None, False)


def test_marking_done_changes_only_done(sam, deal, call, save, mark, history):
    edited = save(call, sam, description="Agreed the terms")
    for done in (True, False):
        marked = mark(call, done)
        assert marked == edited | {
            "done": done,
            "changed_by": "Ada Example",
            "changed_at": marked["changed_at"],
        }
        newest = history(deal)[0]
        assert newest["action"] == "activity_changed"
        assert newest["changes"] == [{"field": "done", "old": not done, "new": done}]


def refused(client, headers, call, bad) -> None:
    link = {"deal_id": call["deal"]["id"]}
    url = f"{ACTIVITIES}/{call['id']}"
    for method, address in (("POST", ACTIVITIES), ("PUT", url)):
        body = CALL | link | bad
        assert (
            client.request(method, address, json=body, headers=headers).status_code
            == 422
        )


def test_a_time_without_a_zone_is_refused(client, ada, call):
    refused(client, ada, call, {"happened_at": "2026-03-01T10:15:00"})


@pytest.mark.parametrize(
    "bad",
    [
        {"type": "meeting"},
        {"description": " "},
        {"description": None},
        {"description": "a" * 10_001},
        {"description": "a\0b"},
        {"happened_at": None},
        # In UTC these are before the first year and after the last.
        {"happened_at": "0001-01-01T00:00:00+05:00"},
        {"happened_at": "9999-12-31T23:59:00-05:00"},
        {"follow_up_on": "2026-02-30"},
        {"done": None},
    ],
)
def test_bad_activities_are_refused(client, database, ada, call, bad):
    refused(client, ada, call, bad)
    assert count_activities(database) == 1


def test_the_longest_description_is_saved(call, save):
    assert save(call, description="a" * 10_000)["description"] == "a" * 10_000


@every_change
def test_missing_activity_is_a_404(client, ada, method, path, body):
    response = client.request(method, f"{ACTIVITIES}/1{path}", json=body, headers=ada)
    assert response.status_code == 404
    assert response.json() == {"detail": "This activity no longer exists."}


@every_change
def test_an_id_too_big_for_the_database_is_a_422(client, ada, method, path, body):
    url = f"{ACTIVITIES}/2147483648{path}"
    assert client.request(method, url, json=body, headers=ada).status_code == 422


@needs_row_locks
@either_parent
@pytest.mark.parametrize(("method", "path", "body"), [("POST", "", CALL), *CHANGES])
def test_an_activity_whose_record_is_deleted_during_the_save_is_refused(
    client, database, ada, add, add_parent, kind, method, path, body
):
    parent = add_parent(kind)["id"]
    link = {f"{kind}_id": parent}
    url = ACTIVITIES
    if method == "POST":
        body = body | link
    else:
        url += f"/{add(ACTIVITIES, **CALL, **link)['id']}{path}"
    table = TABLES[kind]
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            connection.execute(table.delete().where(table.c.id == parent))
            save = pool.submit(client.request, method, url, json=body, headers=ada)
            wait_until_blocked(database)
        response = save.result(timeout=5)
    assert response.status_code == 422
    assert response.json() == {"detail": f"This {kind} no longer exists."}
    assert count_activities(database) == 0


@needs_row_locks
@either_parent
@every_change
def test_a_change_while_its_record_is_deleted_works_for_both(
    client, database, ada, sam, add, add_parent, kind, method, path, body
):
    """They lock in the same order, so neither is ended as a deadlock."""
    parent = add_parent(kind)["id"]
    activity = add(ACTIVITIES, **CALL, **{f"{kind}_id": parent})["id"]
    url = f"{ACTIVITIES}/{activity}{path}"
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            lock(connection, activities, activity)
            change = pool.submit(client.request, method, url, json=body, headers=ada)
            wait_until_blocked(database)
            deletion = pool.submit(
                client.delete, f"{PARENTS[kind][0]}/{parent}", headers=sam
            )
            wait_until_blocked(database, 2)
        assert change.result(timeout=5).status_code in (200, 204)
        assert deletion.result(timeout=5).status_code == 204
    assert count_activities(database) == 0


@needs_row_locks
def test_marking_done_during_an_edit_keeps_the_edit(
    client, database, ada, deal, call, history
):
    url = f"{ACTIVITIES}/{call['id']}/done"
    this_call = activities.c.id == call["id"]
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            connection.execute(
                activities.update().where(this_call).values(description="New")
            )
            marking = pool.submit(client.put, url, json={"done": True}, headers=ada)
            wait_until_blocked(database)
        marked = marking.result(timeout=5).json()
    assert (marked["description"], marked["done"]) == ("New", True)
    newest = history(deal)[0]
    assert newest["note"] == "Call: New"
    assert newest["changes"] == [{"field": "done", "old": False, "new": True}]


@needs_row_locks
@every_change
def test_a_change_to_an_activity_deleted_meanwhile_is_a_404(
    client, database, ada, deal, call, history, method, path, body
):
    url = f"{ACTIVITIES}/{call['id']}{path}"
    this_call = activities.c.id == call["id"]
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            connection.execute(activities.delete().where(this_call))
            change = pool.submit(client.request, method, url, json=body, headers=ada)
            wait_until_blocked(database)
        response = change.result(timeout=5)
    assert response.status_code == 404
    assert response.json() == {"detail": "This activity no longer exists."}
    assert len(history(deal)) == 2
