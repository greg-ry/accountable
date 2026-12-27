"""The tables as they are now. A change here needs a new migration."""

from datetime import UTC, datetime

import sqlalchemy as sa

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email")
HISTORY_ACTIONS = (
    "added",
    "changed",
    "activity_added",
    "activity_changed",
    "activity_deleted",
)


class UtcDateTime(sa.TypeDecorator[datetime]):
    """A time with a zone, stored and returned in UTC. SQLite forgets the zone."""

    impl = sa.DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.utcoffset() is None:
            raise ValueError("A time needs a time zone")
        return value.astimezone(UTC)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


metadata = sa.MetaData(
    naming_convention={
        "pk": "pk_%(table_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s",
        "ix": "ix_%(table_name)s_%(column_0_name)s",
    }
)


def number_id() -> sa.Column:
    return sa.Column("id", sa.Integer, primary_key=True)


def required(name: str, type_: type[sa.types.TypeEngine] | sa.types.TypeEngine):
    return sa.Column(name, type_, nullable=False)


def link(name: str, target: str, ondelete: str) -> sa.Column:
    foreign_key = sa.ForeignKey(target, ondelete=ondelete)
    return sa.Column(name, sa.Integer, foreign_key, index=True)


def audit_columns() -> list[sa.Column]:
    return [
        sa.Column("added_by", sa.Text, sa.ForeignKey("people.id"), nullable=False),
        required("added_at", UtcDateTime),
        sa.Column("changed_by", sa.Text, sa.ForeignKey("people.id"), nullable=False),
        required("changed_at", UtcDateTime),
    ]


def one_of(column: str, choices: tuple[str, ...], name: str) -> sa.CheckConstraint:
    return sa.CheckConstraint(sa.column(column).in_(choices), name=name)


def exactly_one_set(*columns: str, name: str) -> sa.CheckConstraint:
    alternatives = [
        sa.and_(
            *(
                sa.column(other).is_not(None)
                if other == chosen
                else sa.column(other).is_(None)
                for other in columns
            )
        )
        for chosen in columns
    ]
    return sa.CheckConstraint(sa.or_(*alternatives), name=name)


people = sa.Table(
    "people",
    metadata,
    sa.Column("id", sa.Text, primary_key=True),
    required("name", sa.Text),
)

organizations = sa.Table(
    "organizations",
    metadata,
    number_id(),
    required("name", sa.Text),
    sa.Column("website", sa.Text),
    sa.Column("industry", sa.Text),
    sa.Column("notes", sa.Text),
    *audit_columns(),
    sqlite_autoincrement=True,
)

contacts = sa.Table(
    "contacts",
    metadata,
    number_id(),
    required("name", sa.Text),
    sa.Column("email", sa.Text),
    sa.Column("phone", sa.Text),
    sa.Column("job_title", sa.Text),
    link("organization_id", "organizations.id", "SET NULL"),
    required("status", sa.Text),
    *audit_columns(),
    one_of("status", STATUSES, name="ck_contacts_status"),
    sqlite_autoincrement=True,
)

deals = sa.Table(
    "deals",
    metadata,
    number_id(),
    required("name", sa.Text),
    link("organization_id", "organizations.id", "SET NULL"),
    link("contact_id", "contacts.id", "SET NULL"),
    required("stage", sa.Text),
    required("value", sa.Integer),
    required("probability", sa.Integer),
    required("close_date", sa.Date),
    required("position", sa.Integer),
    *audit_columns(),
    one_of("stage", STAGES, name="ck_deals_stage"),
    sa.CheckConstraint(
        sa.column("value").between(0, 1_000_000_000), name="ck_deals_value"
    ),
    sa.CheckConstraint(
        sa.column("probability").between(0, 100), name="ck_deals_probability"
    ),
    sqlite_autoincrement=True,
)

activities = sa.Table(
    "activities",
    metadata,
    number_id(),
    required("type", sa.Text),
    link("contact_id", "contacts.id", "CASCADE"),
    link("deal_id", "deals.id", "CASCADE"),
    required("description", sa.Text),
    required("happened_at", UtcDateTime),
    sa.Column("follow_up_on", sa.Date, index=True),
    required("done", sa.Boolean),
    *audit_columns(),
    one_of("type", ACTIVITY_TYPES, name="ck_activities_type"),
    exactly_one_set("contact_id", "deal_id", name="ck_activities_one_parent"),
    sqlite_autoincrement=True,
)

history = sa.Table(
    "history",
    metadata,
    number_id(),
    link("organization_id", "organizations.id", "CASCADE"),
    link("contact_id", "contacts.id", "CASCADE"),
    link("deal_id", "deals.id", "CASCADE"),
    required("at", UtcDateTime),
    sa.Column("person_id", sa.Text, sa.ForeignKey("people.id"), nullable=False),
    required("action", sa.Text),
    # none_as_null: otherwise None is stored as the JSON text "null".
    required("changes", sa.JSON(none_as_null=True)),
    sa.Column("note", sa.Text),
    sa.Column("from_stage", sa.Text),
    sa.Column("to_stage", sa.Text),
    one_of("action", HISTORY_ACTIONS, name="ck_history_action"),
    exactly_one_set(
        "organization_id", "contact_id", "deal_id", name="ck_history_one_parent"
    ),
    sa.CheckConstraint(
        sa.or_(
            sa.and_(sa.column("from_stage").is_(None), sa.column("to_stage").is_(None)),
            sa.and_(
                sa.column("from_stage").is_not(None),
                sa.column("to_stage").is_not(None),
            ),
        ),
        name="ck_history_stages",
    ),
    sqlite_autoincrement=True,
)

app_state = sa.Table("app_state", metadata, sa.Column("key", sa.Text, primary_key=True))
