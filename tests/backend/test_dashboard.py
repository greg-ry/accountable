from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import sqlalchemy as sa
from conftest import statements_run

from backend.dashboard import funnel, open_totals, stage_totals, won_by_month
from backend.tables import STAGES, deals, history
from backend.timeline import activity_items, stage_items

RENEWAL = {
    "name": "Renewal",
    "stage": "proposal",
    "value": 100,
    "close_date": "2026-04-01",
}
CALL = {
    "type": "call",
    "description": "Agreed the price",
    "happened_at": "2026-03-01T10:15:00Z",
}
TODAY = datetime.now(UTC).date().isoformat()


@pytest.fixture
def dashboard(client, ada):
    def read() -> dict[str, Any]:
        response = client.get(f"/api/dashboard?today={TODAY}", headers=ada)
        assert response.status_code == 200
        return response.json()

    return read


@pytest.fixture
def move(client, sam):
    def post(deal: dict[str, Any], *stages: str) -> None:
        for stage in stages:
            body = {"stage": stage, "today": TODAY}
            url = f"/api/deals/{deal['id']}/move"
            assert client.post(url, json=body, headers=sam).status_code == 200

    return post


def a_deal(stage: str, value: int, id=1, probability=0, close_date=None) -> Any:
    return {
        "id": id,
        "stage": stage,
        "value": value,
        "probability": probability,
        "close_date": close_date or date(2026, 3, 1),
    }


def set_stage_change_times(database: sa.Engine, time: datetime) -> None:
    with database.begin() as connection:
        connection.execute(
            history.update().where(history.c.to_stage.is_not(None)).values(at=time)
        )


def words(items: list[dict[str, Any]]) -> list[str]:
    return [
        item["to_stage"] if item["kind"] == "stage" else item["activity"]["description"]
        for item in items
    ]


def test_won_by_month():
    won = [
        a_deal("won", 1, close_date=date(2025, 3, 31)),
        a_deal("won", 2, close_date=date(2025, 4, 1)),
        a_deal("won", 4, close_date=date(2025, 12, 31)),
        a_deal("won", 8, close_date=date(2026, 3, 1)),
        a_deal("won", 16, close_date=date(2026, 3, 31)),
        a_deal("won", 32, close_date=date(2026, 4, 1)),
        a_deal("lost", 64, close_date=date(2026, 3, 1)),
        a_deal("negotiation", 128, close_date=date(2026, 3, 1)),
    ]
    months = won_by_month(won, date(2026, 3, 31))
    assert [month["month"] for month in months] == [
        *(f"2025-{number:02}" for number in range(4, 13)),
        *("2026-01", "2026-02", "2026-03"),
    ]
    figures = {
        month["month"]: (month["deals_won"], month["revenue_won"]) for month in months
    }
    with_wins = {month: found for month, found in figures.items() if found != (0, 0)}
    assert with_wins == {"2025-04": (1, 2), "2025-12": (1, 4), "2026-03": (2, 24)}


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        (date(2026, 1, 1), "2025-02", "2026-01"),
        (date(2026, 12, 31), "2026-01", "2026-12"),
    ],
)
def test_the_months_at_the_ends_of_a_year(today, first, last):
    months = won_by_month([], today)
    assert len(months) == 12
    assert (months[0]["month"], months[-1]["month"]) == (first, last)


def test_open_totals():
    found = [
        a_deal("new", 333, probability=10),
        a_deal("negotiation", 333, probability=25),
        a_deal("won", 1000, probability=100),
        a_deal("lost", 1000, probability=0),
    ]
    # 33.3 and 83.25, which rounded one by one would give 116.
    assert open_totals(found) == {"deals": 2, "value": 666, "expected": 117}


@pytest.mark.parametrize(
    ("value", "probability", "expected"),
    # As in stages.test.ts, so that the board and the dashboard agree.
    [(1, 50, 1), (3, 50, 2), (5, 50, 3), (1, 49, 0), (1, 51, 1), (0, 50, 0)],
)
def test_expected_revenue_rounds_half_up(value, probability, expected):
    found = [a_deal("proposal", value, probability=probability)]
    assert open_totals(found)["expected"] == expected


def test_stage_totals():
    found = [
        a_deal("negotiation", 3, probability=50),
        a_deal("new", 10, probability=10),
        a_deal("new", 20, probability=10),
        a_deal("won", 1000, probability=100),
        a_deal("lost", 1000),
    ]
    assert stage_totals(found) == [
        {"stage": "new", "deals": 2, "value": 30, "expected": 3},
        {"stage": "qualified", "deals": 0, "value": 0, "expected": 0},
        {"stage": "proposal", "deals": 0, "value": 0, "expected": 0},
        {"stage": "negotiation", "deals": 1, "value": 3, "expected": 2},
    ]


def test_funnel():
    found = [
        a_deal("new", 100, id=1),
        a_deal("proposal", 200, id=2),
        a_deal("won", 300, id=3),
        a_deal("lost", 400, id=4),
        a_deal("lost", 50, id=5),
    ]
    # Deal 2 was lost once, but is open again.
    assert funnel(found, {2: "negotiation", 4: "negotiation"}) == [
        {"stage": "new", "deals": 5, "value": 1050},
        {"stage": "qualified", "deals": 3, "value": 900},
        {"stage": "proposal", "deals": 3, "value": 900},
        {"stage": "negotiation", "deals": 2, "value": 700},
        {"stage": "won", "deals": 1, "value": 300},
    ]


def test_a_deal_won_and_then_lost_counts_up_to_negotiation():
    totals = funnel([a_deal("lost", 100)], {1: "won"})
    assert [stage["value"] for stage in totals] == [100, 100, 100, 100, 0]


def test_a_lost_deal_counts_up_to_the_stage_it_was_last_lost_from(add, dashboard, move):
    deal = add("/api/deals", **RENEWAL)
    move(deal, "lost", "qualified", "lost")
    counts = [stage["deals"] for stage in dashboard()["funnel"]]
    assert counts == [1, 1, 0, 0, 0]
    # Added as lost, so it has no stage that it was lost from.
    add("/api/deals", **RENEWAL | {"stage": "lost"})
    counts = [stage["deals"] for stage in dashboard()["funnel"]]
    assert counts == [2, 1, 0, 0, 0]


def test_recent(database, add, dashboard, move):
    deal = add("/api/deals", **RENEWAL)
    on_deal = CALL | {"deal_id": deal["id"]}
    move(deal, "won")
    set_stage_change_times(database, datetime(2026, 3, 5, 9, tzinfo=UTC))
    for day in range(1, 13):
        at = f"2026-03-{day:02}T10:15:00Z"
        add("/api/activities", **on_deal | {"description": str(day), "happened_at": at})
    tomorrow = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    add(
        "/api/activities", **on_deal | {"description": "later", "happened_at": tomorrow}
    )
    just_now = add(
        "/api/activities",
        **on_deal
        | {"description": "now", "happened_at": datetime.now(UTC).isoformat()},
    )
    recent = dashboard()["recent"]
    assert words(recent) == ["now", *["12", "11", "10", "9", "8", "7", "6", "5"], "won"]
    # Each has what the timeline shows.
    assert recent[0] == {
        "kind": "activity",
        "at": just_now["happened_at"],
        "activity": just_now,
    }
    assert recent[-1]["deal"] == {"id": deal["id"], "name": "Renewal"}


def test_recent_at_equal_times_is_the_start_of_the_timeline(
    client, database, ada, add, dashboard, move
):
    kim = add("/api/contacts", name="Kim", status="lead")
    deal = add("/api/deals", **RENEWAL, contact_id=kim["id"])
    for number in range(12):
        call = CALL | {"description": f"call {number}"}
        add("/api/activities", **call, contact_id=kim["id"])
    for changes in (0, 4, 12):
        with database.connect() as connection:
            done = connection.scalars(
                sa.select(sa.func.count(history.c.to_stage))
            ).one()
        move(deal, *("won", "new") * ((changes - done) // 2))
        set_stage_change_times(database, datetime(2026, 3, 1, 10, 15, tzinfo=UTC))
        url = f"/api/contacts/{kim['id']}/timeline"
        timeline = client.get(url, headers=ada).json()
        assert len(timeline) == 12 + changes
        assert dashboard()["recent"] == timeline[:10]


def test_a_stage_change_saved_late_is_placed_by_its_time(
    database, add, dashboard, move
):
    """One that waited for another save has a higher id and an earlier time."""
    move(add("/api/deals", **RENEWAL), *("won", "new") * 6)
    set_stage_change_times(database, datetime(2026, 3, 1, 9, tzinfo=UTC))
    with database.begin() as connection:
        entered = sa.select(history.c.id).where(history.c.to_stage.is_not(None))
        first, *_others = connection.scalars(entered.order_by(history.c.id))
        later = datetime(2026, 3, 1, 10, tzinfo=UTC)
        connection.execute(
            history.update().where(history.c.id == first).values(at=later)
        )
    recent = dashboard()["recent"]
    assert (len(recent), recent[0]["id"]) == (10, first)


def test_only_the_newest_are_read(database, add, move):
    deal = add("/api/deals", **RENEWAL)
    move(deal, "won", "new", "won")
    for _ in range(3):
        add("/api/activities", **CALL, deal_id=deal["id"])
    with database.connect() as connection:
        for items in (activity_items, stage_items):
            assert len(items(connection, newest=2)) == 2
            assert len(items(connection)) == 3


def test_follow_ups(client, ada, add, dashboard):
    kim = add("/api/contacts", name="Kim", status="lead")
    deal = add("/api/deals", **RENEWAL)
    on_kim, on_deal = {"contact_id": kim["id"]}, {"deal_id": deal["id"]}
    late = add("/api/activities", **CALL, **on_kim, follow_up_on="2026-03-09")
    first = add("/api/activities", **CALL, **on_deal, follow_up_on="2026-03-08")
    same_day = add("/api/activities", **CALL, **on_deal, follow_up_on="2026-03-09")
    add("/api/activities", **CALL, **on_deal)
    done = CALL | {"follow_up_on": "2026-03-01", "done": True}
    add("/api/activities", **done, **on_deal)
    assert dashboard()["follow_ups"] == [first, late, same_day]
    assert first["deal"] == {"id": deal["id"], "name": "Renewal"}
    assert late["contact"] == {"id": kim["id"], "name": "Kim"}

    url = f"/api/activities/{first['id']}/done"
    client.put(url, json={"done": True}, headers=ada)
    assert dashboard()["follow_ups"] == [late, same_day]


def test_winning_a_deal_changes_the_dashboard(add, dashboard, move):
    deal = add("/api/deals", **RENEWAL)
    add("/api/deals", **RENEWAL | {"stage": "new", "value": 30})
    before = dashboard()
    assert before["open"] == {"deals": 2, "value": 130, "expected": 53}
    assert before["stages"][2]["value"] == 100
    assert before["funnel"][-1] == {"stage": "won", "deals": 0, "value": 0}
    this_month = {"month": TODAY[:7], "deals_won": 0, "revenue_won": 0}
    assert before["months"][-1] == this_month
    assert before["recent"] == []

    move(deal, "won")

    after = dashboard()
    assert after["open"] == {"deals": 1, "value": 30, "expected": 3}
    assert after["stages"][2]["value"] == 0
    assert after["funnel"][-1] == {"stage": "won", "deals": 1, "value": 100}
    assert after["months"][-1] == this_month | {"deals_won": 1, "revenue_won": 100}
    assert words(after["recent"]) == ["won"]


def test_an_empty_database_gives_zeros_and_empty_lists(dashboard):
    empty = dashboard()
    nothing = {"deals": 0, "value": 0}
    assert empty == {
        "months": won_by_month([], date.fromisoformat(TODAY)),
        "open": nothing | {"expected": 0},
        "stages": [{"stage": stage, **nothing, "expected": 0} for stage in STAGES[:4]],
        "funnel": [{"stage": stage, **nothing} for stage in STAGES[:5]],
        "recent": [],
        "follow_ups": [],
    }
    assert {month["deals_won"] for month in empty["months"]} == {0}


def test_a_deleted_deal_leaves_nothing_behind(
    client, database, ada, add, dashboard, move
):
    empty = dashboard()
    deal = add("/api/deals", **RENEWAL)
    move(deal, "won", "lost")
    add("/api/activities", **CALL, deal_id=deal["id"], follow_up_on="2026-03-08")
    assert dashboard() != empty
    client.delete(f"/api/deals/{deal['id']}", headers=ada)
    assert dashboard() == empty
    with database.connect() as connection:
        assert connection.execute(sa.select(history)).all() == []


def test_today_is_required(client, ada):
    for query in ("", "?today=", "?today=2026-02-30"):
        response = client.get(f"/api/dashboard{query}", headers=ada)
        assert response.status_code == 422


@pytest.mark.parametrize("today", ["0001-01-01", "9999-12-31"])
def test_a_date_that_is_nobodys_today_is_refused(client, ada, today):
    response = client.get(f"/api/dashboard?today={today}", headers=ada)
    assert response.status_code == 422
    message = "Your computer's date looks wrong. Correct it, then try again."
    assert response.json() == {"detail": message}


def test_the_dashboard_runs_at_most_six_queries(database, add, dashboard, move):
    for _ in range(3):
        deal = add("/api/deals", **RENEWAL)
        move(deal, "won", "lost")
        add("/api/activities", **CALL, deal_id=deal["id"], follow_up_on="2026-03-08")
        with statements_run(database) as statements:
            dashboard()
        assert len(statements) <= 6


def test_the_dashboard_adds_up_more_than_the_database_can(database, add, dashboard):
    for _ in range(3):
        add("/api/deals", **RENEWAL | {"value": 1_000_000_000})
    with database.begin() as connection:
        connection.execute(deals.update().values(probability=100))
    assert dashboard()["open"] == {
        "deals": 3,
        "value": 3_000_000_000,
        "expected": 3_000_000_000,
    }
