"""The CRM tables."""

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"

# Written out in full: backend/tables.py moves on, this migration must not.
TIME = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.Text, nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_people"),
    )
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("website", sa.Text),
        sa.Column("industry", sa.Text),
        sa.Column("notes", sa.Text),
        *audit_columns("organizations"),
        sa.PrimaryKeyConstraint("id", name="pk_organizations"),
        sqlite_autoincrement=True,
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("email", sa.Text),
        sa.Column("phone", sa.Text),
        sa.Column("job_title", sa.Text),
        sa.Column("organization_id", sa.Integer),
        sa.Column("status", sa.Text, nullable=False),
        *audit_columns("contacts"),
        sa.PrimaryKeyConstraint("id", name="pk_contacts"),
        foreign_key("contacts", "organization_id", "organizations", "SET NULL"),
        sa.CheckConstraint(
            sa.column("status").in_(("lead", "qualified", "customer")),
            name="ck_contacts_status",
        ),
        sqlite_autoincrement=True,
    )
    create_indexes("contacts", "organization_id")
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("organization_id", sa.Integer),
        sa.Column("contact_id", sa.Integer),
        sa.Column("stage", sa.Text, nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date, nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        *audit_columns("deals"),
        sa.PrimaryKeyConstraint("id", name="pk_deals"),
        foreign_key("deals", "organization_id", "organizations", "SET NULL"),
        foreign_key("deals", "contact_id", "contacts", "SET NULL"),
        sa.CheckConstraint(
            sa.column("stage").in_(
                ("new", "qualified", "proposal", "negotiation", "won", "lost")
            ),
            name="ck_deals_stage",
        ),
        sa.CheckConstraint(
            sa.column("value").between(0, 1_000_000_000), name="ck_deals_value"
        ),
        sa.CheckConstraint(
            sa.column("probability").between(0, 100), name="ck_deals_probability"
        ),
        sqlite_autoincrement=True,
    )
    create_indexes("deals", "organization_id", "contact_id")
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("type", sa.Text, nullable=False),
        sa.Column("contact_id", sa.Integer),
        sa.Column("deal_id", sa.Integer),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("happened_at", TIME, nullable=False),
        sa.Column("follow_up_on", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False),
        *audit_columns("activities"),
        sa.PrimaryKeyConstraint("id", name="pk_activities"),
        foreign_key("activities", "contact_id", "contacts", "CASCADE"),
        foreign_key("activities", "deal_id", "deals", "CASCADE"),
        sa.CheckConstraint(
            sa.column("type").in_(("note", "call", "email")),
            name="ck_activities_type",
        ),
        sa.CheckConstraint(
            exactly_one_set("contact_id", "deal_id"),
            name="ck_activities_one_parent",
        ),
        sqlite_autoincrement=True,
    )
    create_indexes("activities", "contact_id", "deal_id", "follow_up_on")
    op.create_table(
        "history",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("organization_id", sa.Integer),
        sa.Column("contact_id", sa.Integer),
        sa.Column("deal_id", sa.Integer),
        sa.Column("at", TIME, nullable=False),
        sa.Column("person_id", sa.Text, nullable=False),
        sa.Column("action", sa.Text, nullable=False),
        sa.Column("changes", sa.JSON, nullable=False),
        sa.Column("note", sa.Text),
        sa.Column("from_stage", sa.Text),
        sa.Column("to_stage", sa.Text),
        sa.PrimaryKeyConstraint("id", name="pk_history"),
        foreign_key("history", "organization_id", "organizations", "CASCADE"),
        foreign_key("history", "contact_id", "contacts", "CASCADE"),
        foreign_key("history", "deal_id", "deals", "CASCADE"),
        foreign_key("history", "person_id", "people"),
        sa.CheckConstraint(
            sa.column("action").in_(
                (
                    "added",
                    "changed",
                    "activity_added",
                    "activity_changed",
                    "activity_deleted",
                )
            ),
            name="ck_history_action",
        ),
        sa.CheckConstraint(
            exactly_one_set("organization_id", "contact_id", "deal_id"),
            name="ck_history_one_parent",
        ),
        sa.CheckConstraint(
            sa.or_(
                sa.and_(
                    sa.column("from_stage").is_(None),
                    sa.column("to_stage").is_(None),
                ),
                sa.and_(
                    sa.column("from_stage").is_not(None),
                    sa.column("to_stage").is_not(None),
                ),
            ),
            name="ck_history_stages",
        ),
        sqlite_autoincrement=True,
    )
    create_indexes("history", "organization_id", "contact_id", "deal_id")
    op.create_table(
        "app_state",
        sa.Column("key", sa.Text, nullable=False),
        sa.PrimaryKeyConstraint("key", name="pk_app_state"),
    )


def downgrade() -> None:
    for table in (
        "app_state",
        "history",
        "activities",
        "deals",
        "contacts",
        "organizations",
        "people",
    ):
        op.drop_table(table)


def audit_columns(table: str) -> list[sa.Column | sa.ForeignKeyConstraint]:
    return [
        sa.Column("added_by", sa.Text, nullable=False),
        sa.Column("added_at", TIME, nullable=False),
        sa.Column("changed_by", sa.Text, nullable=False),
        sa.Column("changed_at", TIME, nullable=False),
        foreign_key(table, "added_by", "people"),
        foreign_key(table, "changed_by", "people"),
    ]


def foreign_key(
    table: str, column: str, target: str, ondelete: str | None = None
) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        [column], [f"{target}.id"], name=f"fk_{table}_{column}", ondelete=ondelete
    )


def create_indexes(table: str, *columns: str) -> None:
    for column in columns:
        op.create_index(f"ix_{table}_{column}", table, [column])


def exactly_one_set(*columns: str) -> sa.ColumnElement[bool]:
    return sa.or_(
        *(
            sa.and_(
                *(
                    sa.column(other).is_not(None)
                    if other == chosen
                    else sa.column(other).is_(None)
                    for other in columns
                )
            )
            for chosen in columns
        )
    )
