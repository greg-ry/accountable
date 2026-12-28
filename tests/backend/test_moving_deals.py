from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import sqlalchemy as sa
from conftest import ADA, lock, needs_row_locks, wait_until_blocked

from backend.deals import DEALS as DEAL_SECTION
from backend.inputs import check_today
from backend.records import save_record, writing
from backend.tables import deals, history

DEALS = "/api/deals"
# Not the server's date, but one that is right somewhere, even if midnight passes.
TOMORROW = (datetime.now(UTC).date() + timedelta(days=1)).isoformat()


@pytest.fixture
def column(add):
    """Adds deals to a stage, in this order from the top."""

    def fill(stage: str, names: str, **fields) -> list[dict[str, Any]]:
        body = {"stage": stage, "value": 100, "close_date": "2026-04-01"} | fields
        added = [add(DEALS, name=name, **body) for name in reversed(names)]
        return added[::-1]

    return fill


@pytest.fixture
def move(client, ada):
    """Asks to move a deal above another, or to the end of the column."""

    def post(deal, stage: str, before=None, headers=ada, today=TOMORROW):
        body = {"stage": stage, "before_id": before and before["id"], "today": today}
        return client.post(f"{DEALS}/{deal['id']}/move", json=body, headers=headers)

    return post


@pytest.fixture
def order(client, ada):
    def names(stage: str) -> str:
        found = client.get(DEALS, headers=ada).json()
        in_column = [deal for deal in found if deal["stage"] == stage]
        in_column.sort(key=lambda deal: (deal["position"], deal["id"]))
        return "".join(deal["name"] for deal in in_column)

    return names


@pytest.fixture
def entries(client, ada):
    def of(deal: dict[str, Any]) -> list[dict[str, Any]]:
        return client.get(f"{DEALS}/{deal['id']}/history", headers=ada).json()

    return of


def stages_entered(database: sa.Engine, deal: dict[str, Any]) -> list[tuple[str, str]]:
    entered = (
        sa.select(history.c.from_stage, history.c.to_stage)
        .where(history.c.deal_id == deal["id"], history.c.to_stage.is_not(None))
        .order_by(history.c.id)
    )
    with database.connect() as connection:
        return [(row.from_stage, row.to_stage) for row in connection.execute(entered)]


def in_turn(
    database: sa.Engine, held: dict[str, Any], *requests: Callable[[], Any]
) -> list[int]:
    """Sends these while someone holds that deal, so that they wait in this order."""
    waiting = []
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            lock(connection, deals, held["id"])
            for request in requests:
                waiting.append(pool.submit(request))
                wait_until_blocked(database, len(waiting))
        return [request.result(timeout=5).status_code for request in waiting]


@pytest.mark.parametrize(
    ("moved", "before", "expected"),
    [("C", "A", "CAB"), ("C", "B", "ACB"), ("A", None, "BCA")],
)
def test_a_card_goes_where_it_is_dropped(column, move, order, moved, before, expected):
    cards = {deal["name"]: deal for deal in column("new", "ABC")}
    assert order("new") == "ABC"
    saved = move(cards[moved], "new", cards.get(before))
    assert saved.status_code == 200
    assert order("new") == expected


@pytest.mark.parametrize(
    ("before", "expected"), [("A", "DABC"), ("B", "ADBC"), (None, "ABCD")]
)
def test_a_card_from_another_column_goes_where_it_is_dropped(
    column, move, order, before, expected
):
    cards = {deal["name"]: deal for deal in column("new", "ABC")}
    _above, dropped, _below = column("won", "XDY")
    assert move(dropped, "new", cards.get(before)).status_code == 200
    assert order("new") == expected
    assert order("won") == "XY"


def test_a_card_dropped_in_an_empty_column(column, move, order):
    [card] = column("new", "A")
    assert move(card, "won").json()["position"] == 0
    assert (order("new"), order("won")) == ("", "A")


def test_cards_with_the_same_position_keep_their_order(database, column, move, order):
    # From the bottom up, so that the ids are in the order of the names.
    third, second, first = column("new", "321")
    [fourth] = column("won", "4")
    with database.begin() as connection:
        connection.execute(deals.update().values(position=0))
    assert first["id"] < second["id"] < third["id"]
    assert move(fourth, "new", second).status_code == 200
    assert order("new") == "1423"


def test_other_cards_and_columns_are_not_changed(client, ada, sam, column, move):
    top, moved = column("new", "AB")
    [elsewhere] = column("won", "X")
    move(moved, "new", top, sam)
    after = client.get(f"{DEALS}/{top['id']}", headers=ada).json()
    assert after == top | {"position": after["position"]}
    assert client.get(f"{DEALS}/{elsewhere['id']}", headers=ada).json() == elsewhere


def test_moving_within_a_column_is_not_a_change(sam, column, move, order, entries):
    # For Won, the close date stays too.
    for stage, chance in (("proposal", 60), ("won", 100)):
        top, card = column(stage, "AB", probability=chance)
        saved = move(card, stage, top, sam).json()
        assert saved == card | {"position": saved["position"]}
        assert order(stage) == "BA"
        assert len(entries(card)) == 1


def test_moving_to_another_stage(database, sam, column, move, entries):
    [card] = column("proposal", "A", probability=60)
    saved = move(card, "negotiation", headers=sam).json()
    assert (saved["stage"], saved["probability"]) == ("negotiation", 75)
    assert saved["close_date"] == card["close_date"]
    assert saved["changed_by"] == "Sam Example"
    newest, _added = entries(card)
    assert newest["person"] == "Sam Example"
    assert newest["changes"] == [
        {"field": "stage", "old": "proposal", "new": "negotiation"},
        {"field": "probability", "old": 60, "new": 75},
    ]
    assert stages_entered(database, card) == [("proposal", "negotiation")]


@pytest.mark.parametrize(
    ("start", "stage", "chance"),
    [("proposal", "won", 100), ("proposal", "lost", 0), ("won", "lost", 0)],
)
def test_winning_or_losing_sets_the_close_date(
    column, move, entries, start, stage, chance
):
    [card] = column(start, "A")
    closed = move(card, stage).json()
    assert (closed["close_date"], closed["probability"]) == (TOMORROW, chance)
    newest, _added = entries(card)
    assert newest["changes"][-1] == {
        "field": "close_date",
        "old": "2026-04-01",
        "new": TOMORROW,
    }
    reopened = move(card, "proposal").json()
    assert (reopened["close_date"], reopened["probability"]) == (TOMORROW, 50)


@pytest.mark.parametrize("gone", ["deleted", "moved"])
def test_a_card_it_was_dropped_on_has_gone(client, ada, column, move, order, gone):
    top, _middle, _bottom = column("new", "ABC")
    [card] = column("won", "D")
    if gone == "deleted":
        client.delete(f"{DEALS}/{top['id']}", headers=ada)
    else:
        # High in its new column, where its position is one in the middle of this one.
        move(top, "lost", column("lost", "XYZ")[0])
    assert move(card, "new", top).status_code == 200
    assert order("new") == "BCD"


def test_a_card_dropped_on_itself_stays(database, column, move, order):
    _third, second, _first = column("new", "321")
    assert move(second, "new", second).status_code == 200
    assert order("new") == "321"
    with database.begin() as connection:
        connection.execute(deals.update().values(position=0))
    assert move(second, "new", second).status_code == 200
    assert order("new") == "123"


@pytest.mark.parametrize(
    "bad",
    [
        {"stage": "paused"},
        {"stage": None},
        {"before_id": 2_147_483_648},
        {"today": None},
        {"today": "2026-02-30"},
    ],
)
def test_bad_moves_are_refused(client, ada, column, bad):
    [card] = column("new", "A")
    body = {"stage": "won", "before_id": None, "today": TOMORROW} | bad
    url = f"{DEALS}/{card['id']}"
    assert client.post(f"{url}/move", json=body, headers=ada).status_code == 422
    assert client.get(url, headers=ada).json() == card


@pytest.mark.parametrize("days", [-3, 3])
def test_a_date_that_is_nobodys_today_is_refused(client, ada, column, move, days):
    [card] = column("new", "A")
    wrong = datetime.now(UTC).date() + timedelta(days=days)
    refused = move(card, "won", today=wrong.isoformat())
    assert refused.status_code == 422
    message = "Your computer's date looks wrong. Correct it, then try again."
    assert refused.json() == {"detail": message}
    assert client.get(f"{DEALS}/{card['id']}", headers=ada).json() == card


def test_today_can_be_a_day_from_the_servers_date():
    now = datetime(2026, 3, 1, 23, 59, tzinfo=UTC)
    for near in (date(2026, 2, 28), date(2026, 3, 1), date(2026, 3, 2)):
        check_today(near, now)
    for far in (date(2026, 2, 27), date(2026, 3, 3), date.min, date.max):
        with pytest.raises(Exception, match="date looks wrong"):
            check_today(far, now)


def test_moving_a_missing_deal_is_a_404(move):
    missing = move({"id": 1}, "won")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "This deal no longer exists."}
    assert move({"id": 2_147_483_648}, "won").status_code == 422


@needs_row_locks
@pytest.mark.parametrize("a_first", [True, False])
def test_two_moves_in_a_column_at_once_both_work(
    database, sam, column, move, order, a_first
):
    a, b, c = column("new", "ABC")
    # Each moves a card past the one the other is moving.
    moves = [lambda: move(a, "new"), lambda: move(c, "new", a, sam)]
    answers = in_turn(database, b, *(moves if a_first else moves[::-1]))
    assert answers == [200, 200]
    assert order("new") == ("BCA" if a_first else "CBA")


@needs_row_locks
@pytest.mark.parametrize("held", [0, 1, 2, 3])
@pytest.mark.parametrize("a_first", [True, False])
def test_two_moves_across_columns_at_once_both_work(
    database, sam, column, move, order, entries, held, a_first
):
    a, b = column("new", "AB")
    x, y = column("won", "XY")
    moves = [lambda: move(a, "won", y), lambda: move(y, "new", b, sam)]
    answers = in_turn(
        database, (a, b, x, y)[held], *(moves if a_first else moves[::-1])
    )
    assert answers == [200, 200]
    assert (order("won"), order("new")) == ("XA", "YB")
    assert stages_entered(database, a) == [("new", "won")]
    assert stages_entered(database, y) == [("won", "new")]
    assert len(entries(a)) == len(entries(y)) == 2


@needs_row_locks
def test_two_cards_dropped_in_a_column_at_once_both_keep_their_place(
    database, sam, column, move, order
):
    # X is older than A, so at the same position it would be above it.
    x, y = column("won", "XY")
    a, b = column("new", "AB")
    answers = in_turn(
        database, a, lambda: move(x, "new", b), lambda: move(y, "new", a, sam)
    )
    assert answers == [200, 200]
    assert order("new") == "YAXB"


@needs_row_locks
@pytest.mark.parametrize(
    ("stage", "chance", "entered"),
    [
        ("negotiation", 75, [("new", "won"), ("won", "negotiation")]),
        # To where the page still shows it, and to where it is by now.
        ("new", 10, [("new", "won"), ("won", "new")]),
        ("won", 100, [("new", "won")]),
    ],
)
def test_a_move_during_an_edit_records_the_stage_it_left(
    database, sam, column, move, stage, chance, entered
):
    [card] = column("new", "A")
    with ThreadPoolExecutor() as pool:
        with writing(ADA) as write:
            edit = {"stage": "won", "name": "Upgrade", "probability": 100}
            save_record(write, DEAL_SECTION, card["id"], edit)
            moving = pool.submit(move, card, stage, None, sam)
            wait_until_blocked(database)
        saved = moving.result(timeout=5).json()
    assert (saved["name"], saved["stage"]) == ("Upgrade", stage)
    assert (saved["probability"], saved["close_date"]) == (chance, "2026-04-01")
    assert stages_entered(database, card) == entered


@needs_row_locks
def test_an_edit_during_a_move_records_the_stage_it_left(
    client, database, ada, sam, column, move
):
    held, card = column("new", "AB")
    body = {"name": "B", "stage": "won", "value": 100, "close_date": "2026-04-01"}
    url = f"{DEALS}/{card['id']}"
    # The move holds the older card while it waits for the newer one.
    assert card["id"] < held["id"]
    answers = in_turn(
        database,
        held,
        lambda: move(card, "negotiation", headers=sam),
        lambda: client.put(url, json=body, headers=ada),
    )
    assert answers == [200, 200]
    assert stages_entered(database, card) == [
        ("new", "negotiation"),
        ("negotiation", "won"),
    ]


@needs_row_locks
def test_moving_a_deal_deleted_meanwhile_is_a_404(database, column, move, order):
    kept, card = column("new", "AB")
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            connection.execute(deals.delete().where(deals.c.id == card["id"]))
            moving = pool.submit(move, card, "new", kept)
            wait_until_blocked(database)
        response = moving.result(timeout=5)
    assert response.status_code == 404
    assert response.json() == {"detail": "This deal no longer exists."}
    assert order("new") == "A"


@needs_row_locks
def test_a_card_dropped_on_one_deleted_meanwhile_goes_to_the_end(
    database, column, move, order
):
    top, _bottom = column("new", "AB")
    [card] = column("won", "C")
    with ThreadPoolExecutor() as pool:
        with database.begin() as connection:
            connection.execute(deals.delete().where(deals.c.id == top["id"]))
            moving = pool.submit(move, card, "new", top)
            wait_until_blocked(database)
        assert moving.result(timeout=5).status_code == 200
    assert order("new") == "BC"


@needs_row_locks
@pytest.mark.parametrize("move_first", [True, False])
@pytest.mark.parametrize("stage", ["new", "won"])
@pytest.mark.parametrize("linked", ["organization", "contact"])
def test_a_move_while_a_linked_record_is_deleted_works_for_both(
    client, database, sam, add, column, move, entries, linked, stage, move_first
):
    """They lock in the same order, so neither is ended as a deadlock."""
    status = {"status": "lead"} if linked == "contact" else {}
    url = f"/api/{linked}s"
    id = add(url, name="Acme", **status)["id"]
    # Each is moved, or makes room, so both are updated.
    top, middle, bottom = column("new", "ABC", **{f"{linked}_id": id})
    requests = [
        lambda: move(middle, stage, top),
        lambda: client.delete(f"{url}/{id}", headers=sam),
    ]
    answers = in_turn(database, bottom, *(requests if move_first else requests[::-1]))
    assert answers == ([200, 204] if move_first else [204, 200])
    changed = [
        {change["field"] for change in entry["changes"]} for entry in entries(middle)
    ]
    moved = [{"stage", "probability", "close_date"}] if stage == "won" else []
    unlinked = [{linked}]
    newest_first = unlinked + moved if move_first else moved + unlinked
    assert changed == [*newest_first, set()]
    entered = [("new", "won")] if stage == "won" else []
    assert stages_entered(database, middle) == entered
