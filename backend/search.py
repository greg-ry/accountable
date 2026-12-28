"""The search box: finds organizations, contacts and deals by part of their name."""

from typing import Annotated, Any

import sqlalchemy as sa
from fastapi import APIRouter
from pydantic import Field

from backend.database import engine
from backend.inputs import Text
from backend.tables import contacts, deals, organizations

MOST_OF_A_KIND = 6

router = APIRouter()


def select_linked(table: sa.Table) -> sa.Select:
    """Each record with the name of its organization as the detail."""
    link = table.c.organization_id == organizations.c.id
    detail = organizations.c.name.label("detail")
    return sa.select(table.c.id, table.c.name, detail).select_from(
        table.outerjoin(organizations, link)
    )


# In the order the results are shown.
SEARCHED = (
    (
        "organization",
        organizations.c.name,
        sa.select(
            organizations.c.id,
            organizations.c.name,
            organizations.c.industry.label("detail"),
        ),
    ),
    ("contact", contacts.c.name, select_linked(contacts)),
    ("deal", deals.c.name, select_linked(deals)),
)


def best_matches(select: sa.Select, name: sa.Column[str], text: str) -> sa.Select:
    starts_with_it = name.istartswith(text, autoescape=True)
    return (
        select.where(name.icontains(text, autoescape=True))
        .order_by(
            sa.case((starts_with_it, 0), else_=1),
            # The shortest first, so that a name typed in full is always there.
            sa.func.length(name),
            name.table.c.id,
        )
        .limit(MOST_OF_A_KIND)
    )


@router.get("/search")
def search(q: Annotated[Text, Field(max_length=200)]) -> list[dict[str, Any]]:
    if not q:
        return []
    with engine().connect() as connection:
        return [
            {"kind": kind, **row}
            for kind, name, select in SEARCHED
            for row in connection.execute(best_matches(select, name, q)).mappings()
        ]
