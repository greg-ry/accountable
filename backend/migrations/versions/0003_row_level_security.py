"""Row-level security on every table, which closes Supabase's Data API to visitors.

There are no policies, so only the owner of the tables, as whom the app connects,
can reach them. A later migration that adds a table must do the same for it.
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"

# In the order a save uses them, so that a save and this don't wait for each other.
TABLES = (
    "people",
    "organizations",
    "contacts",
    "deals",
    "activities",
    "history",
    "app_state",
    "alembic_version",
)


def upgrade() -> None:
    row_level_security("ENABLE")


def downgrade() -> None:
    row_level_security("DISABLE")


def row_level_security(action: str) -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    for table in TABLES:
        # Neither Alembic nor SQLAlchemy has a function for this.
        op.execute(sa.DDL(f"ALTER TABLE {table} {action} ROW LEVEL SECURITY"))
