import calendar
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from threading import Barrier
from types import SimpleNamespace

import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient
from sqlalchemy import event

from backend.main import app
from backend.organizations import web_address
from backend.sample_data import fill_if_new, in_month, replace_with_sample_data
from backend.tables import (
    STAGES,
    STATUSES,
    activities,
    app_state,
    contacts,
    deals,
    history,
    metadata,
    organizations,
    people,
)

NOW = datetime(2026, 3, 1, 12, tzinfo=UTC)
DATES = [date(2026, 1, 31), date(2026, 3, 1), date(2028, 2, 29), date(2026, 12, 31)]
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
USUAL_CHANCE = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}


def rows_of(database: sa.Engine, table: sa.Table) -> list[sa.Row]:
    with database.connect() as connection:
        in_order = sa.select(table).order_by(*table.primary_key.columns)
        return list(connection.execute(in_order))


def counts(database: sa.Engine) -> dict[str, int]:
    tables = metadata.tables.values()
    return {table.name: len(rows_of(database, table)) for table in tables}


@pytest.fixture(params=DATES, ids=str)
def today(request) -> date:
    return request.param


@pytest.fixture
def now(today) -> datetime:
    return datetime(today.year, today.month, today.day, 12, tzinfo=UTC)


@pytest.fixture
def filled(database, now) -> sa.Engine:
    assert fill_if_new(database, now)
    return database


def test_sample_data_has_the_planned_size(database):
    fill_if_new(database, NOW)
    found = counts(database)
    assert (found["organizations"], found["contacts"], found["deals"]) == (14, 24, 32)
    assert 40 <= found["activities"] <= 50
    assert len({row.industry for row in rows_of(database, organizations)}) >= 6
    assert [tuple(row) for row in rows_of(database, people)] == [
        ("sample-data", "Sample data")
    ]


def test_sample_data_fills_every_screen(filled, today):
    all_deals = rows_of(filled, deals)
    assert {row.status for row in rows_of(filled, contacts)} == set(STATUSES)
    assert {deal.stage for deal in all_deals} == set(STAGES)

    months_ago = {
        (today.year - deal.close_date.year) * 12 + today.month - deal.close_date.month
        for deal in all_deals
        if deal.stage == "won"
    }
    assert 0 in months_ago
    assert len(months_ago & set(range(1, 12))) >= 6

    until_close = [
        (deal.close_date - today).days
        for deal in all_deals
        if deal.stage in OPEN_STAGES
    ]
    assert sum(0 <= days <= 90 for days in until_close) >= 4
    assert 2 <= sum(days < 0 for days in until_close) <= 4

    follow_ups = [row for row in rows_of(filled, activities) if row.follow_up_on]
    until_due = [(row.follow_up_on - today).days for row in follow_ups if not row.done]
    assert sum(2 <= days <= 10 for days in until_due) >= 3
    assert sum(-10 <= days <= -2 for days in until_due) >= 2
    assert any(row.done for row in follow_ups)

    lost_from = {
        row.from_stage for row in rows_of(filled, history) if row.to_stage == "lost"
    }
    assert len(lost_from) >= 2


def assert_nothing_is_in_the_future(database: sa.Engine, now: datetime) -> None:
    for table in (organizations, contacts, deals, activities):
        for row in rows_of(database, table):
            assert row.added_at <= row.changed_at <= now
    assert all(row.happened_at <= now for row in rows_of(database, activities))
    assert all(row.at <= now for row in rows_of(database, history))
    for deal in rows_of(database, deals):
        assert deal.stage in OPEN_STAGES or deal.close_date <= now.date()


def test_nothing_in_the_sample_happened_in_the_future(filled, now):
    assert_nothing_is_in_the_future(filled, now)


def test_nothing_is_in_the_future_just_after_midnight_on_the_first(database):
    just_after_midnight = datetime(2026, 3, 1, 0, 0, 30, tzinfo=UTC)
    fill_if_new(database, just_after_midnight)
    assert_nothing_is_in_the_future(database, just_after_midnight)


def test_each_deals_stage_entries_lead_to_its_stage(filled):
    entries = [row for row in rows_of(filled, history) if row.to_stage]
    for deal in rows_of(filled, deals):
        stage = "new"
        for entry in entries:
            if entry.deal_id == deal.id:
                assert entry.from_stage == stage
                stage = entry.to_stage
        assert stage == deal.stage


def test_the_sample_obeys_the_rules_for_deals(filled):
    set_by_hand = 0
    for deal in rows_of(filled, deals):
        chance = USUAL_CHANCE["new"]
        for entry in rows_of(filled, history):
            if entry.deal_id != deal.id or not entry.to_stage:
                continue
            [stage, probability] = entry.changes
            assert stage == {
                "field": "stage",
                "old": entry.from_stage,
                "new": entry.to_stage,
            }
            assert (probability["field"], probability["old"]) == ("probability", chance)
            chance = probability["new"]
            if entry.to_stage in ("won", "lost"):
                assert deal.close_date == entry.at.date()
        assert chance == deal.probability
        if deal.probability != USUAL_CHANCE[deal.stage]:
            assert deal.stage in OPEN_STAGES
            set_by_hand += 1
    assert 1 <= set_by_hand <= 2


def test_each_records_history_fits_the_record(filled):
    entries = rows_of(filled, history)
    for table, kind in (
        (organizations, "organization_id"),
        (contacts, "contact_id"),
        (deals, "deal_id"),
    ):
        for record in rows_of(filled, table):
            about = [row for row in entries if getattr(row, kind) == record.id]
            assert [row.at for row in about] == sorted(row.at for row in about)
            assert about[0].action == "added"
            assert (about[0].person_id, about[0].at) == (
                record.added_by,
                record.added_at,
            )
            # An activity is in its record's history, but doesn't change the record.
            last = [row for row in about if row.action in ("added", "changed")][-1]
            assert (last.person_id, last.at) == (record.changed_by, record.changed_at)


def test_each_activity_is_in_the_history_of_its_record(filled):
    logged = sorted(
        (row.contact_id or 0, row.deal_id or 0, row.at, row.note)
        for row in rows_of(filled, history)
        if row.action == "activity_added"
    )
    assert logged == sorted(
        (
            row.contact_id or 0,
            row.deal_id or 0,
            row.added_at,
            f"{row.type.capitalize()}: {row.description}"[:100],
        )
        for row in rows_of(filled, activities)
    )


def test_linked_records_were_there_first(filled):
    organization = {row.id: row for row in rows_of(filled, organizations)}
    contact = {row.id: row for row in rows_of(filled, contacts)}
    for row in contact.values():
        assert organization[row.organization_id].added_at <= row.added_at
    for deal in rows_of(filled, deals):
        assert contact[deal.contact_id].organization_id == deal.organization_id
        assert contact[deal.contact_id].added_at <= deal.added_at
    deal = {row.id: row for row in rows_of(filled, deals)}
    for row in rows_of(filled, activities):
        about = deal[row.deal_id] if row.deal_id else contact[row.contact_id]
        assert about.added_at <= row.happened_at


def test_nobody_real_can_be_reached_from_the_sample(database):
    fill_if_new(database, NOW)
    for organization in rows_of(database, organizations):
        assert organization.website.startswith("https://")
        assert organization.website.endswith(".example.com")
        assert web_address(organization.website) == organization.website
    for contact in rows_of(database, contacts):
        assert contact.email.endswith(".example.com")
        assert " 555-01" in contact.phone


def test_a_day_in_a_month_stays_in_it_and_never_passes_today():
    for offset in range(731):
        today = date(2028, 1, 1) + timedelta(days=offset)
        for months_ago in range(12):
            closed = in_month(months_ago, 31)(today)
            months = (today.year - closed.year) * 12 + today.month - closed.month
            last_day = calendar.monthrange(closed.year, closed.month)[1]
            assert months == months_ago
            assert closed == today if months_ago == 0 else closed.day == last_day


def test_a_new_database_is_filled_once(database):
    assert fill_if_new(database, NOW) is True
    before = counts(database)
    assert fill_if_new(database, NOW) is False
    assert counts(database) == before


def test_an_emptied_database_stays_empty(database):
    fill_if_new(database, NOW)
    with database.begin() as connection:
        for table in (history, activities, deals, contacts, organizations):
            connection.execute(table.delete())
    assert fill_if_new(database, NOW) is False
    assert rows_of(database, organizations) == []


def test_two_starts_at_once_fill_once(database, database_url):
    both_ready = Barrier(2)

    def start() -> bool:
        own_engine = sa.create_engine(database_url, poolclass=sa.NullPool)
        both_ready.wait(timeout=5)
        return fill_if_new(own_engine, NOW)

    with ThreadPoolExecutor() as pool:
        starts = [pool.submit(start) for _ in range(2)]
        assert sorted(each.result(timeout=10) for each in starts) == [False, True]
    assert len(rows_of(database, organizations)) == 14


@pytest.fixture
def failing_history(database):
    """The history is written last, so everything else is there when it fails."""
    failing = SimpleNamespace(now=True)

    def fail(_connection, _cursor, statement, *_rest):
        if failing.now and statement.startswith("INSERT INTO history"):
            raise RuntimeError("The connection was lost")

    event.listen(database, "before_cursor_execute", fail)
    yield failing
    # On Postgres the next test gets the same engine.
    event.remove(database, "before_cursor_execute", fail)


def test_a_failed_fill_leaves_nothing(database, failing_history):
    with pytest.raises(RuntimeError, match="lost"):
        fill_if_new(database, NOW)
    assert set(counts(database).values()) == {0}
    failing_history.now = False
    assert fill_if_new(database, NOW) is True
    assert len(rows_of(database, organizations)) == 14


def add_a_persons_organization(database: sa.Engine) -> None:
    audit = {"added_by": "u1", "added_at": NOW, "changed_by": "u1", "changed_at": NOW}
    with database.begin() as connection:
        connection.execute(people.insert().values(id="u1", name="Ada Example"))
        connection.execute(organizations.insert().values(name="Ours", **audit))


def test_replacing_removes_what_was_there(database):
    fill_if_new(database, NOW)
    before = counts(database)
    add_a_persons_organization(database)
    replace_with_sample_data(database, NOW)
    assert "Ours" not in {row.name for row in rows_of(database, organizations)}
    assert counts(database) == before | {"people": 2}


def test_replacing_marks_the_database_as_filled(database):
    replace_with_sample_data(database, NOW)
    assert len(rows_of(database, app_state)) == 1
    assert fill_if_new(database, NOW) is False
    assert len(rows_of(database, organizations)) == 14


def test_a_failed_replacement_keeps_what_was_there(database, failing_history):
    add_a_persons_organization(database)
    with pytest.raises(RuntimeError, match="lost"):
        replace_with_sample_data(database, NOW)
    assert [row.name for row in rows_of(database, organizations)] == ["Ours"]


def test_two_replacements_at_once_leave_one_set(database, database_url):
    fill_if_new(database, NOW)
    both_ready = Barrier(2)

    def replace() -> None:
        own_engine = sa.create_engine(database_url, poolclass=sa.NullPool)
        both_ready.wait(timeout=5)
        replace_with_sample_data(own_engine, NOW)

    with ThreadPoolExecutor() as pool:
        for each in [pool.submit(replace) for _ in range(2)]:
            each.result(timeout=10)
    assert len(rows_of(database, organizations)) == 14


def test_records_survive_a_restart(database, ada):
    with TestClient(app) as client:
        client.post("/api/organizations", json={"name": "Ours"}, headers=ada)
    with TestClient(app) as client:
        listed = client.get("/api/organizations", headers=ada).json()
    assert len(listed) == 15
    assert listed[-1]["name"] == "Ours"
    assert listed[0]["added_by"] == "Sample data"
