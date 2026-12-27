from datetime import UTC, datetime
from typing import Any

import pytest
import sqlalchemy as sa
from conftest import statements_run

from backend.tables import history
from backend.timeline import newest_first

RENEWAL = {
    "name": "Renewal",
    "stage": "proposal",
    "value": 100,
    "close_date": "2026-04-01",
}


@pytest.fixture
def kim(add) -> dict[str, Any]:
    return add("/api/contacts", name="Kim", status="lead")


@pytest.fixture
def renewal(add, kim) -> dict[str, Any]:
    return add("/api/deals", **RENEWAL, contact_id=kim["id"])


@pytest.fixture
def log(add):
    def add_activity(description="Agreed the price", **values) -> dict[str, Any]:
        body = {
            "type": "call",
            "description": description,
            "happened_at": "2026-03-01T10:15:00Z",
            "done": False,
        }
        return add("/api/activities", **body | values)

    return add_activity


@pytest.fixture
def save_deal(client, sam):
    def put(deal: dict[str, Any], **changes) -> None:
        contact = deal["contact"] and deal["contact"]["id"]
        body = RENEWAL | {"contact_id": contact} | changes
        url = f"/api/deals/{deal['id']}"
        assert client.put(url, json=body, headers=sam).status_code == 200

    return put


@pytest.fixture
def timeline(client, ada):
    def items(kind: str, record: dict[str, Any]) -> list[dict[str, Any]]:
        response = client.get(f"/api/{kind}s/{record['id']}/timeline", headers=ada)
        assert response.status_code == 200
        return response.json()

    return items


def at(day: int) -> datetime:
    return datetime(2026, 3, day, 9, tzinfo=UTC)


def set_stage_change_time(database: sa.Engine, time: datetime) -> None:
    with database.begin() as connection:
        connection.execute(
            history.update().where(history.c.to_stage.is_not(None)).values(at=time)
        )


def words(items: list[dict[str, Any]]) -> list[str]:
    """Each activity's description and each stage change's new stage."""
    return [
        item["to_stage"] if item["kind"] == "stage" else item["activity"]["description"]
        for item in items
    ]


def test_the_newest_is_first(database, renewal, log, save_deal, timeline):
    on_deal = {"deal_id": renewal["id"]}
    log("this week", **on_deal, happened_at=at(10).isoformat())
    save_deal(renewal, stage="won")
    set_stage_change_time(database, at(7))
    # Logged last, but it happened first.
    log("last week", **on_deal, happened_at=at(3).isoformat())
    items = timeline("deal", renewal)
    assert words(items) == ["this week", "won", "last week"]
    assert [item["at"] for item in items] == [
        "2026-03-10T09:00:00Z",
        "2026-03-07T09:00:00Z",
        "2026-03-03T09:00:00Z",
    ]


def test_equal_times_have_a_stable_order(database, renewal, log, save_deal, timeline):
    on_deal = {"deal_id": renewal["id"], "happened_at": at(3).isoformat()}
    save_deal(renewal, stage="negotiation")
    save_deal(renewal, stage="won")
    set_stage_change_time(database, at(3))
    for number in range(8):
        log(f"call {number}", **on_deal)
    calls = [f"call {number}" for number in reversed(range(8))]
    items = timeline("deal", renewal)
    assert words(items) == ["won", "negotiation", *calls]
    assert newest_first(items[::-1]) == items


def test_an_activity_in_the_timeline_is_the_whole_activity(renewal, log, timeline):
    call = log(deal_id=renewal["id"], follow_up_on="2026-03-08")
    [item] = timeline("deal", renewal)
    assert item == {"kind": "activity", "at": call["happened_at"], "activity": call}


def test_a_stage_change_is_in_the_timeline(client, ada, renewal, save_deal, timeline):
    save_deal(renewal, stage="negotiation")
    [item] = timeline("deal", renewal)
    [entry, _added] = client.get(
        f"/api/deals/{renewal['id']}/history", headers=ada
    ).json()
    assert item == {
        "kind": "stage",
        "id": entry["id"],
        "at": entry["at"],
        "person": "Sam Example",
        "deal": {"id": renewal["id"], "name": "Renewal"},
        "from_stage": "proposal",
        "to_stage": "negotiation",
    }


def test_a_contacts_timeline_includes_their_deals(
    add, kim, renewal, log, save_deal, timeline
):
    acme = add("/api/organizations", name="Acme")["id"]
    ana = add("/api/contacts", name="Ana", status="lead", organization_id=acme)
    anas = add("/api/deals", **RENEWAL, contact_id=ana["id"], organization_id=acme)
    log("on Kim", contact_id=kim["id"])
    log("on Kim's deal", deal_id=renewal["id"])
    save_deal(renewal, stage="won", organization_id=acme)
    log("on Ana", contact_id=ana["id"])
    log("on Ana's deal", deal_id=anas["id"])
    save_deal(anas, stage="lost", organization_id=acme)

    assert words(timeline("contact", kim)) == ["won", "on Kim's deal", "on Kim"]
    assert words(timeline("contact", ana)) == ["lost", "on Ana's deal", "on Ana"]
    # A deal's own timeline has only what is about the deal.
    assert words(timeline("deal", renewal)) == ["won", "on Kim's deal"]


def test_a_name_change_is_not_in_the_timeline(renewal, kim, save_deal, timeline):
    save_deal(renewal, name="Upgrade")
    assert timeline("deal", renewal) == timeline("contact", kim) == []


@pytest.mark.parametrize("kind", ["contact", "deal"])
def test_missing_records_are_a_404(client, ada, kind):
    response = client.get(f"/api/{kind}s/1/timeline", headers=ada)
    assert response.status_code == 404
    assert response.json() == {"detail": f"This {kind} no longer exists."}


@pytest.mark.parametrize("kind", ["contact", "deal"])
def test_an_id_too_big_for_the_database_is_a_422(client, ada, kind):
    url = f"/api/{kind}s/2147483648/timeline"
    assert client.get(url, headers=ada).status_code == 422


@pytest.mark.parametrize("kind", ["contact", "deal"])
def test_a_timeline_of_any_length_takes_three_queries(
    database, kim, renewal, log, save_deal, timeline, kind
):
    record = {"contact": kim, "deal": renewal}[kind]
    for length in (3, 6, 9):
        log(deal_id=renewal["id"])
        save_deal(renewal, stage="won")
        save_deal(renewal)
        with statements_run(database) as statements:
            assert len(timeline(kind, record)) == length
        assert len(statements) == 3
