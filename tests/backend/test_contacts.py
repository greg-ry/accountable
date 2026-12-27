from concurrent.futures import ThreadPoolExecutor

import pytest
import sqlalchemy as sa
from conftest import ADA, DEAL, add_call, lock, needs_row_locks, wait_until_blocked
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.exc import OperationalError

from backend.contacts import CONTACTS as CONTACT_SECTION
from backend.deals import DEALS
from backend.history import history_of
from backend.main import create_app
from backend.records import add_record, get_record, writing
from backend.tables import activities, contacts, organizations

CONTACTS = "/api/contacts"
ORGANIZATIONS = "/api/organizations"
KIM = {"name": "Kim", "status": "lead"}
NOT_AN_EMAIL = "Enter an email address, such as ana@example.com."
ORGANIZATION_GONE = "That organization no longer exists. Choose another."
SAME_RECORDS = "Someone else was changing the same records. Try again."


@pytest.fixture
def acme(add) -> int:
    return add(ORGANIZATIONS, name="Acme")["id"]


def test_a_contact_shows_its_organization(client, ada, add, acme):
    details = {"email": "kim@acme.com", "phone": "555 0100", "job_title": "Buyer"}
    added = add(CONTACTS, **KIM, **details, organization_id=acme)
    assert added["organization"] == {"id": acme, "name": "Acme"}
    assert added == added | KIM | details
    assert added["added_by"] == added["changed_by"] == "Ada Example"
    assert client.get(CONTACTS, headers=ada).json() == [added]
    assert client.get(f"{CONTACTS}/{added['id']}", headers=ada).json() == added


def test_a_contact_needs_only_a_name_and_a_status(client, ada, add):
    added = add(CONTACTS, **KIM, email=" ")
    for field in ("email", "phone", "job_title", "organization"):
        assert added[field] is None
    assert client.get(CONTACTS, headers=ada).json() == [added]


@pytest.mark.parametrize("new_name", ["Bolt", "Acme"])
def test_moving_to_another_organization_is_in_the_history_by_name(
    client, ada, add, acme, new_name
):
    other = add(ORGANIZATIONS, name=new_name)["id"]
    url = f"{CONTACTS}/{add(CONTACTS, **KIM, organization_id=acme)['id']}"
    moved = client.put(url, json={**KIM, "organization_id": other}, headers=ada)
    assert moved.json()["organization"] == {"id": other, "name": new_name}
    newest, _added = client.get(f"{url}/history", headers=ada).json()
    assert newest["changes"] == [
        {"field": "organization", "old": "Acme", "new": new_name}
    ]


def test_every_field_is_in_the_history(client, ada, add):
    url = f"{CONTACTS}/{add(CONTACTS, **KIM)['id']}"
    new = {
        "name": "Kim Lee",
        "email": "kim@acme.com",
        "phone": "555 0100",
        "job_title": "Buyer",
        "status": "customer",
    }
    assert client.put(url, json=new, headers=ada).status_code == 200
    newest, _added = client.get(f"{url}/history", headers=ada).json()
    assert {change["field"]: change["new"] for change in newest["changes"]} == new


@pytest.mark.parametrize(
    ("bad", "message"),
    [
        ({"status": "vip"}, None),
        ({"status": None}, None),
        ({"name": " "}, None),
        ({"phone": "5" * 201}, None),
        ({"job_title": "a" * 201}, None),
        ({"organization_id": 2147483648}, None),
        ({"email": "not-an-email"}, NOT_AN_EMAIL),
        ({"email": "kim@"}, NOT_AN_EMAIL),
        ({"email": "kim@acme.com, ana@acme.com"}, NOT_AN_EMAIL),
        ({"organization_id": 999}, ORGANIZATION_GONE),
    ],
)
def test_bad_contacts_are_refused(client, ada, add, bad, message):
    url = f"{CONTACTS}/{add(CONTACTS, **KIM)['id']}"
    for method, address in (("POST", CONTACTS), ("PUT", url)):
        response = client.request(method, address, json=KIM | bad, headers=ada)
        assert response.status_code == 422
        if message:
            assert response.json() == {"detail": message}
    assert len(client.get(CONTACTS, headers=ada).json()) == 1


def test_deleting_a_contact_keeps_its_deals(client, database, ada, sam, add):
    kim = add(CONTACTS, **KIM)["id"]
    ana = add(CONTACTS, name="Ana", status="customer")["id"]
    with writing(ADA) as write:
        deal = add_record(write, DEALS, DEAL | {"contact_id": kim})["id"]
        anas_deal = add_record(write, DEALS, DEAL | {"contact_id": ana})["id"]
        for link in ({"contact_id": kim}, {"contact_id": kim}, {"deal_id": deal}):
            add_call(write, **link)
    url = f"{CONTACTS}/{kim}"
    assert client.get(f"{url}/links", headers=ada).json() == {
        "deals": 1,
        "activities": 2,
    }

    assert client.delete(url, headers=sam).status_code == 204

    assert client.get(url, headers=ada).status_code == 404
    with database.connect() as connection:
        assert get_record(connection, DEALS, deal)["contact"] is None
        newest, _added = history_of(connection, "deal", deal)
        assert newest["person"] == "Sam Example"
        assert newest["changes"] == [{"field": "contact", "old": "Kim", "new": None}]
        assert len(history_of(connection, "deal", anas_deal)) == 1
        [kept] = connection.execute(sa.select(activities)).all()
        assert kept.deal_id == deal
        assert history_of(connection, "contact", kim) == []


def test_the_list_runs_the_same_number_of_queries_for_any_length(
    client, database, ada, add
):
    def add_contact() -> None:
        organization_id = add(ORGANIZATIONS, name="Acme")["id"]
        add(CONTACTS, **KIM, organization_id=organization_id)

    def queries_to_list(length: int) -> int:
        statements = []

        def count(_connection, _cursor, statement, *_args) -> None:
            statements.append(statement)

        event.listen(database, "before_cursor_execute", count)
        try:
            assert len(client.get(CONTACTS, headers=ada).json()) == length
        finally:
            event.remove(database, "before_cursor_execute", count)
        return len(statements)

    add_contact()
    for_one = queries_to_list(1)
    for _ in range(19):
        add_contact()
    assert 1 <= queries_to_list(20) == for_one <= 3


REQUESTS = [
    ("GET", ""),
    ("PUT", ""),
    ("DELETE", ""),
    ("GET", "/links"),
    ("GET", "/history"),
]


@pytest.mark.parametrize(("method", "path"), REQUESTS)
def test_missing_contact_is_a_404(client, ada, method, path):
    response = client.request(method, f"{CONTACTS}/1{path}", json=KIM, headers=ada)
    assert response.status_code == 404
    assert response.json() == {"detail": "This contact no longer exists."}


@pytest.mark.parametrize(("method", "path"), REQUESTS)
def test_an_id_too_big_for_the_database_is_a_422(client, ada, method, path):
    url = f"{CONTACTS}/2147483648{path}"
    assert client.request(method, url, json=KIM, headers=ada).status_code == 422


@needs_row_locks
def test_a_contact_added_while_its_organization_is_deleted_keeps_its_history(
    client, database, ada, sam, acme
):
    with ThreadPoolExecutor() as pool:
        with writing(ADA) as write:
            kim = add_record(write, CONTACT_SECTION, KIM | {"organization_id": acme})
            deletion = pool.submit(
                client.delete, f"{ORGANIZATIONS}/{acme}", headers=sam
            )
            wait_until_blocked(database)
        assert deletion.result(timeout=5).status_code == 204
    url = f"{CONTACTS}/{kim['id']}"
    assert client.get(url, headers=ada).json()["organization"] is None
    newest, _added = client.get(f"{url}/history", headers=ada).json()
    assert newest["person"] == "Sam Example"
    assert newest["changes"] == [{"field": "organization", "old": "Acme", "new": None}]


@needs_row_locks
def test_a_deal_added_while_its_contact_is_deleted_keeps_its_history(
    client, database, sam, add
):
    kim = add(CONTACTS, **KIM)["id"]
    with ThreadPoolExecutor() as pool:
        with writing(ADA) as write:
            deal = add_record(write, DEALS, DEAL | {"contact_id": kim})["id"]
            deletion = pool.submit(client.delete, f"{CONTACTS}/{kim}", headers=sam)
            wait_until_blocked(database)
        assert deletion.result(timeout=5).status_code == 204
    with database.connect() as connection:
        assert get_record(connection, DEALS, deal)["contact"] is None
        newest, _added = history_of(connection, "deal", deal)
    assert newest["changes"] == [{"field": "contact", "old": "Kim", "new": None}]


@needs_row_locks
def test_an_organization_deleted_during_the_save_is_refused(
    client, database, ada, acme
):
    body = KIM | {"organization_id": acme}
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            connection.execute(organizations.delete().where(organizations.c.id == acme))
            save = pool.submit(client.post, CONTACTS, json=body, headers=ada)
            wait_until_blocked(database)
        response = save.result(timeout=5)
    assert response.status_code == 422
    assert response.json() == {"detail": ORGANIZATION_GONE}
    assert client.get(CONTACTS, headers=ada).json() == []


@pytest.fixture
def quick_deadlocks(database):
    """Postgres looks for a deadlock after a second, too long for a test."""

    def shorten(connection, *_args) -> None:
        connection.execute("SET deadlock_timeout = '20ms'")

    event.listen(database, "checkout", shorten)
    yield
    event.remove(database, "checkout", shorten)
    database.dispose()


@needs_row_locks
@pytest.mark.usefixtures("quick_deadlocks")
def test_an_edit_and_a_delete_of_its_organization_both_work(
    client, database, ada, sam, add, acme
):
    """They lock in the same order, so neither is ended as a deadlock."""
    kim = add(CONTACTS, **KIM, organization_id=acme)["id"]
    url = f"{CONTACTS}/{kim}"
    body = {"name": "Kim Lee", "status": "lead", "organization_id": acme}
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            lock(connection, contacts, kim)
            edit = pool.submit(client.put, url, json=body, headers=ada)
            wait_until_blocked(database)
            deletion = pool.submit(
                client.delete, f"{ORGANIZATIONS}/{acme}", headers=sam
            )
            wait_until_blocked(database, 2)
        assert edit.result(timeout=5).status_code == 200
        assert deletion.result(timeout=5).status_code == 204
    saved = client.get(url, headers=ada).json()
    assert (saved["name"], saved["organization"]) == ("Kim Lee", None)


@needs_row_locks
@pytest.mark.usefixtures("quick_deadlocks")
def test_a_deadlock_is_a_409_and_saves_nothing(client, database, ada, sam, add, acme):
    """Nothing in the app locks in the wrong order, so the test does."""
    kim, ana = (
        add(CONTACTS, name=name, status="lead", organization_id=acme)["id"]
        for name in ("Kim", "Ana")
    )
    with ThreadPoolExecutor() as pool, database.connect() as wrong_order:
        # Never the one to be ended: it looks for a deadlock much later.
        wrong_order.execute(sa.text("SET LOCAL deadlock_timeout = '1min'"))
        lock(wrong_order, contacts, ana)
        with database.begin() as connection:
            lock(connection, contacts, kim)
            deletion = pool.submit(
                client.delete, f"{ORGANIZATIONS}/{acme}", headers=sam
            )
            wait_until_blocked(database)
            needs_acme = pool.submit(lock, wrong_order, organizations, acme)
            wait_until_blocked(database, 2)
        # The deletion now has Kim too, and needs Ana.
        response = deletion.result(timeout=5)
        needs_acme.result(timeout=5)
    assert response.status_code == 409
    assert response.json() == {"detail": SAME_RECORDS}
    [organization] = client.get(ORGANIZATIONS, headers=ada).json()
    assert organization["id"] == acme
    for id in (kim, ana):
        contact = client.get(f"{CONTACTS}/{id}", headers=ada).json()
        assert contact["organization"] == {"id": acme, "name": "Acme"}
        assert contact["changed_by"] == "Ada Example"


def test_another_database_error_is_not_called_a_deadlock(tmp_path):
    app = create_app(tmp_path / "not-built")

    @app.post("/save")
    def save():
        raise OperationalError("insert", {}, Exception("connection lost"))

    client = TestClient(app, raise_server_exceptions=False)
    assert client.post("/save").status_code == 500
