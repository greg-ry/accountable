"""How sales are going: the figures and lists of the landing page."""

from collections.abc import Iterable, Sequence
from datetime import UTC, date, datetime
from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter

from backend.activities import select_activities, to_activity
from backend.database import engine
from backend.deals import OPEN_STAGES
from backend.inputs import check_today
from backend.tables import activities, deals, history
from backend.timeline import activity_items, newest_first, stage_items

FUNNEL = (*OPEN_STAGES, "won")
RECENT = 10

router = APIRouter(prefix="/dashboard")

Deals = Sequence[sa.RowMapping]


def total_value(deals: Iterable[sa.RowMapping]) -> int:
    return sum(deal["value"] for deal in deals)


def won_by_month(deals: Deals, today: date) -> list[dict[str, Any]]:
    """The 12 months that end with this one, oldest first."""
    this_month = today.year * 12 + today.month - 1
    months = []
    for number in range(this_month - 11, this_month + 1):
        month = f"{number // 12}-{number % 12 + 1:02}"
        won = [
            deal
            for deal in deals
            if deal["stage"] == "won" and deal["close_date"].isoformat()[:7] == month
        ]
        months.append(
            {"month": month, "deals_won": len(won), "revenue_won": total_value(won)}
        )
    return months


def totals(deals: Deals) -> dict[str, int]:
    hundredths = sum(deal["value"] * deal["probability"] for deal in deals)
    return {
        "deals": len(deals),
        "value": total_value(deals),
        # Rounded once and half up, as the board does. round() goes to the even one.
        "expected": (hundredths + 50) // 100,
    }


def open_totals(deals: Deals) -> dict[str, int]:
    return totals([deal for deal in deals if deal["stage"] in OPEN_STAGES])


def stage_totals(deals: Deals) -> list[dict[str, Any]]:
    return [
        {"stage": stage, **totals([deal for deal in deals if deal["stage"] == stage])}
        for stage in OPEN_STAGES
    ]


def funnel(deals: Deals, lost_from: dict[int, str]) -> list[dict[str, Any]]:
    """The deals that got to each stage, whatever happened to them later."""

    def furthest(deal: sa.RowMapping) -> int:
        if deal["stage"] != "lost":
            return FUNNEL.index(deal["stage"])
        # One won and then lost brought in nothing, so it doesn't count as won.
        last_open = FUNNEL.index("negotiation")
        return min(FUNNEL.index(lost_from.get(deal["id"], "new")), last_open)

    reached = [(furthest(deal), deal) for deal in deals]
    stages = []
    for place, stage in enumerate(FUNNEL):
        there = [deal for furthest_place, deal in reached if furthest_place >= place]
        stages.append(
            {"stage": stage, "deals": len(there), "value": total_value(there)}
        )
    return stages


def stages_lost_from(connection: sa.Connection) -> dict[int, str]:
    """For each deal ever lost, the stage it was in just before the last time."""
    lost = sa.select(history.c.deal_id, history.c.from_stage).where(
        history.c.to_stage == "lost"
    )
    rows = connection.execute(lost.order_by(history.c.id))
    return {row.deal_id: row.from_stage for row in rows}


def recent_items(connection: sa.Connection, now: datetime) -> list[dict[str, Any]]:
    # The newest 10 of both are among the newest 10 of each.
    happened = activities.c.happened_at <= now
    newest = activity_items(connection, happened, newest=RECENT) + stage_items(
        connection, newest=RECENT
    )
    return newest_first(newest)[:RECENT]


def follow_ups(connection: sa.Connection) -> list[dict[str, Any]]:
    to_do = (
        select_activities()
        .where(activities.c.follow_up_on.is_not(None), activities.c.done.is_(False))
        .order_by(activities.c.follow_up_on, activities.c.id)
    )
    return [to_activity(row) for row in connection.execute(to_do).mappings()]


@router.get("")
def dashboard(today: date) -> dict[str, Any]:
    now = datetime.now(UTC)
    check_today(today, now)
    columns = sa.select(
        deals.c.id,
        deals.c.stage,
        deals.c.value,
        deals.c.probability,
        deals.c.close_date,
    )
    with engine().connect() as connection:
        found = connection.execute(columns).mappings().all()
        return {
            "months": won_by_month(found, today),
            "open": open_totals(found),
            "stages": stage_totals(found),
            "funnel": funnel(found, stages_lost_from(connection)),
            "recent": recent_items(connection, now),
            "follow_ups": follow_ups(connection),
        }
