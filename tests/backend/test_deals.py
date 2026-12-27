from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
import sqlalchemy as sa
from conftest import ADA, add_call, lock, needs_row_locks, wait_until_blocked

from backend.deals import DEALS as DEAL_SECTION
from backend.records import save_record, writing
from backend.tables import activities, contacts, deals, history

DEALS = "/api/deals"
CONTACTS = "/api/contacts"
ORGANIZATIONS = "/api/organizations"
RENEWAL = {
    "name": "Renewal",
    "stage": "proposal",
    "value": 12500,
    "probability": 60,
    "close_date": "2026-04-01",
}
ORGANIZATION_GONE = "That organization no longer exists. Choose another."
CONTACT_GONE = "That contact no longer exists. Choose another."


@pytest.fixture
def renewal(add) -> dict[str, Any]:
    return add(DEALS, **RENEWAL)


@pytest.fixture
def edit(client, ada):
    """Saves a deal as the renewal with these changes."""

    def save(deal: dict[str, Any], **changes) -> dict[str, Any]:
        url = f"{DEALS}/{deal['id']}"
        saved = client.put(url, json=RENEWAL | changes, headers=ada)
        assert saved.status_code == 200
        return saved.json()

    return save


def test_a_deal_shows_its_organization_and_contact(client, ada, add):
    acme = add(ORGANIZATIONS, name="Acme")["id"]
    kim = add(CONTACTS, name="Kim", status="lead")["id"]
    added = add(DEALS, **RENEWAL, organization_id=acme, contact_id=kim)
    assert added == added | RENEWAL
    assert added["organization"] == {"id": acme, "name": "Acme"}
    assert added["contact"] == {"id": kim, "name": "Kim"}
    assert added["added_by"] == added["changed_by"] == "Ada Example"
    assert client.get(DEALS, headers=ada).json() == [added]
    assert client.get(f"{DEALS}/{added['id']}", headers=ada).json() == added


def test_an_organization_and_a_contact_are_optional(client, ada, renewal):
    assert renewal["organization"] is renewal["contact"] is None
    assert client.get(DEALS, headers=ada).json() == [renewal]


@pytest.mark.parametrize(
    ("stage", "usual"),
    [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ],
)
def test_usual_probability(add, stage, usual):
    added = add(DEALS, **RENEWAL | {"stage": stage, "probability": None})
    assert added["probability"] == usual


def test_a_probability_set_by_hand_is_kept(edit, renewal):
    assert renewal["probability"] == 60
    assert edit(renewal, name="Upgrade")["probability"] == 60
    assert edit(renewal, probability=0)["probability"] == 0


def test_won_is_always_100_and_lost_always_0(add, edit, renewal):
    for stage, always in (("won", 100), ("lost", 0)):
        sent = {"stage": stage, "probability": 40}
        assert add(DEALS, **RENEWAL | sent)["probability"] == always
        assert edit(renewal, **sent)["probability"] == always


def test_a_stage_change_is_recorded(database, edit, renewal):
    edit(renewal, stage="negotiation", probability=None)
    edit(renewal, stage="negotiation", probability=None, name="Upgrade")
    with database.connect() as connection:
        rows = connection.execute(sa.select(history).order_by(history.c.id)).all()
    _added, moved, renamed = rows
    assert (moved.from_stage, moved.to_stage) == ("proposal", "negotiation")
    assert moved.changes == [
        {"field": "stage", "old": "proposal", "new": "negotiation"},
        {"field": "probability", "old": 60, "new": 75},
    ]
    assert (renamed.from_stage, renamed.to_stage) == (None, None)
    assert renamed.changes == [{"field": "name", "old": "Renewal", "new": "Upgrade"}]


def test_every_other_field_is_in_the_history(client, ada, add, edit, renewal):
    acme = add(ORGANIZATIONS, name="Acme")["id"]
    kim = add(CONTACTS, name="Kim", status="lead")["id"]
    new = {"value": 0, "close_date": "2026-05-01"}
    edit(renewal, **new, organization_id=acme, contact_id=kim)
    url = f"{DEALS}/{renewal['id']}/history"
    newest, _added = client.get(url, headers=ada).json()
    assert {change["field"]: change["new"] for change in newest["changes"]} == {
        **new,
        "organization": "Acme",
        "contact": "Kim",
    }


@pytest.mark.parametrize("linked", ["organization", "contact"])
def test_changing_only_a_link_says_who_did_it(client, sam, add, renewal, linked):
    status = {"status": "lead"} if linked == "contact" else {}
    acme = add(f"/api/{linked}s", name="Acme", **status)["id"]
    url = f"{DEALS}/{renewal['id']}"
    before = renewal
    for link in (acme, None):
        body = RENEWAL | {f"{linked}_id": link}
        saved = client.put(url, json=body, headers=sam).json()
        assert saved["changed_by"] == "Sam Example"
        assert saved["changed_at"] > before["changed_at"]
        before = saved


def test_new_deals_go_to_the_top_of_their_column(add, edit):
    first, second = add(DEALS, **RENEWAL), add(DEALS, **RENEWAL)
    assert second["position"] < first["position"]
    won = [add(DEALS, **RENEWAL | {"stage": "won"}) for _ in range(3)]
    # Its own column was empty, whatever is in the others.
    assert won[0]["position"] == 0
    top_of_won = min(deal["position"] for deal in won)
    assert edit(first, name="Upgrade")["position"] == first["position"]
    assert edit(first, stage="won")["position"] < top_of_won


def test_position_is_not_in_the_history(client, ada, add, edit, renewal):
    add(DEALS, **RENEWAL | {"stage": "won"})
    moved = edit(renewal, stage="won")
    assert moved["position"] != renewal["position"]
    url = f"{DEALS}/{renewal['id']}/history"
    newest, _added = client.get(url, headers=ada).json()
    assert [change["field"] for change in newest["changes"]] == ["stage", "probability"]


@pytest.mark.parametrize(
    ("bad", "message"),
    [
        ({"name": " "}, None),
        ({"stage": "paused"}, None),
        ({"value": -1}, None),
        ({"value": 1_000_000_001}, None),
        ({"value": 10.5}, None),
        ({"value": None}, None),
        ({"probability": 101}, None),
        ({"probability": -1}, None),
        ({"close_date": None}, None),
        ({"close_date": "2026-02-30"}, None),
        ({"organization_id": 999}, ORGANIZATION_GONE),
        ({"contact_id": 999}, CONTACT_GONE),
    ],
)
def test_bad_deals_are_refused(client, ada, renewal, bad, message):
    url = f"{DEALS}/{renewal['id']}"
    for method, address in (("POST", DEALS), ("PUT", url)):
        response = client.request(method, address, json=RENEWAL | bad, headers=ada)
        assert response.status_code == 422
        if message:
            assert response.json() == {"detail": message}
    assert client.get(DEALS, headers=ada).json() == [renewal]


def test_the_largest_value_is_saved(edit, renewal):
    assert edit(renewal, value=1_000_000_000)["value"] == 1_000_000_000


def test_deleting_a_deal_removes_its_activities_and_history(
    client, database, ada, add, renewal
):
    kim = add(CONTACTS, name="Kim", status="lead")["id"]
    other = add(DEALS, **RENEWAL, contact_id=kim)["id"]
    with writing(ADA) as write:
        add_call(write, deal_id=renewal["id"])
        add_call(write, deal_id=renewal["id"])
        add_call(write, contact_id=kim)
    url = f"{DEALS}/{renewal['id']}"
    links = client.get(f"{url}/links", headers=ada)
    assert links.json() == {"activities": 2}

    assert client.delete(url, headers=ada).status_code == 204

    assert client.get(url, headers=ada).status_code == 404
    with database.connect() as connection:
        assert connection.scalars(sa.select(activities.c.contact_id)).all() == [kim]
        about = connection.scalars(sa.select(history.c.deal_id)).all()
    assert [id for id in about if id] == [other]


REQUESTS = [
    ("GET", ""),
    ("PUT", ""),
    ("DELETE", ""),
    ("GET", "/links"),
    ("GET", "/history"),
]


@pytest.mark.parametrize(("method", "path"), REQUESTS)
def test_missing_deal_is_a_404(client, ada, method, path):
    response = client.request(method, f"{DEALS}/1{path}", json=RENEWAL, headers=ada)
    assert response.status_code == 404
    assert response.json() == {"detail": "This deal no longer exists."}


@pytest.mark.parametrize(("method", "path"), REQUESTS)
def test_an_id_too_big_for_the_database_is_a_422(client, ada, method, path):
    url = f"{DEALS}/2147483648{path}"
    assert client.request(method, url, json=RENEWAL, headers=ada).status_code == 422


@needs_row_locks
def test_two_stage_changes_at_once_are_both_recorded(client, database, ada, sam, add):
    new = RENEWAL | {"stage": "new"}
    deal, other = add(DEALS, **new), add(DEALS, **new)
    url = f"{DEALS}/{deal['id']}"
    with ThreadPoolExecutor() as pool:
        with writing(ADA) as write:
            save_record(write, DEAL_SECTION, deal["id"], {"stage": "won"})
            sams_save = pool.submit(client.put, url, json=new, headers=sam)
            wait_until_blocked(database)
        saved = sams_save.result(timeout=5).json()
    assert saved["stage"] == "new"
    # It came back to the column, so it is on top of it.
    assert saved["position"] < other["position"]
    about_it = sa.select(history).where(history.c.deal_id == deal["id"])
    with database.connect() as connection:
        rows = connection.execute(about_it.order_by(history.c.id)).all()
    assert [(row.from_stage, row.to_stage) for row in rows] == [
        (None, None),
        ("new", "won"),
        ("won", "new"),
    ]


@needs_row_locks
@pytest.mark.parametrize("linked", ["organization", "contact"])
def test_saving_a_deal_while_a_linked_record_is_deleted_works_for_both(
    client, database, ada, sam, add, linked
):
    """They lock in the same order, so neither is ended as a deadlock."""
    links = {
        "organization_id": add(ORGANIZATIONS, name="Acme")["id"],
        "contact_id": add(CONTACTS, name="Kim", status="lead")["id"],
    }
    deal = add(DEALS, **RENEWAL, **links)
    url = f"{DEALS}/{deal['id']}"
    body = RENEWAL | links | {"name": "Upgrade"}
    linked_url = f"/api/{linked}s/{links[f'{linked}_id']}"
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            lock(connection, deals, deal["id"])
            save = pool.submit(client.put, url, json=body, headers=ada)
            wait_until_blocked(database)
            deletion = pool.submit(client.delete, linked_url, headers=sam)
            wait_until_blocked(database, 2)
        assert save.result(timeout=5).status_code == 200
        assert deletion.result(timeout=5).status_code == 204
    saved = client.get(url, headers=ada).json()
    assert (saved["name"], saved[linked]) == ("Upgrade", None)


@needs_row_locks
def test_saving_a_deal_locks_its_organization_before_its_contact(
    client, database, ada, sam, add
):
    """As deleting the organization does, so neither is ended as a deadlock."""
    acme = add(ORGANIZATIONS, name="Acme")["id"]
    kim = add(CONTACTS, name="Kim", status="lead", organization_id=acme)["id"]
    links = {"organization_id": acme, "contact_id": kim}
    url = f"{DEALS}/{add(DEALS, **RENEWAL, **links)['id']}"
    body = RENEWAL | links | {"name": "Upgrade"}
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            lock(connection, contacts, kim)
            save = pool.submit(client.put, url, json=body, headers=ada)
            wait_until_blocked(database)
            deletion = pool.submit(
                client.delete, f"{ORGANIZATIONS}/{acme}", headers=sam
            )
            wait_until_blocked(database, 2)
        assert save.result(timeout=5).status_code == 200
        assert deletion.result(timeout=5).status_code == 204
    saved = client.get(url, headers=ada).json()
    assert (saved["name"], saved["organization"]) == ("Upgrade", None)
    assert saved["contact"]["id"] == kim
