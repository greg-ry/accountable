"""Supabase's Data API serves any table without it to every visitor."""

import os
from collections.abc import Generator
from datetime import UTC, datetime

import pytest
import sqlalchemy as sa
from alembic import command
from sqlalchemy.exc import ProgrammingError

from backend.database import alembic_config, upgrade_database
from backend.sample_data import replace_with_sample_data

pytestmark = pytest.mark.skipif(
    "TEST_POSTGRES_URL" not in os.environ,
    reason="SQLite has no row-level security",
)


def security_by_table(database: sa.Engine) -> dict[str, bool]:
    """From the catalog, so that a table added later is here too."""
    tables = sa.table(
        "pg_class",
        *map(sa.column, ("relname", "relkind", "relnamespace", "relrowsecurity")),
    )
    schemas = sa.table("pg_namespace", sa.column("oid"), sa.column("nspname"))
    in_public = (
        sa.select(tables.c.relname, tables.c.relrowsecurity)
        .join_from(tables, schemas, tables.c.relnamespace == schemas.c.oid)
        .where(schemas.c.nspname == "public", tables.c.relkind.in_(("r", "p")))
    )
    with database.connect() as connection:
        return {name: secured for name, secured in connection.execute(in_public)}


def count_rows(connection: sa.Connection, table: str) -> int:
    rows = sa.select(sa.func.count()).select_from(sa.table(table))
    return connection.scalars(rows).one()


@pytest.fixture
def filled(database) -> sa.Engine:
    replace_with_sample_data(database, datetime.now(UTC))
    return database


@pytest.fixture
def outsider(filled) -> Generator[sa.Connection]:
    """Someone with every right on the tables who doesn't own them, as in the Data API."""
    with filled.connect() as connection:
        for statement in (
            "CREATE ROLE outsider",
            "GRANT outsider TO CURRENT_USER",
            "GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO outsider",
            "GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO outsider",
            "SET LOCAL ROLE outsider",
        ):
            connection.execute(sa.DDL(statement))
        yield connection
        # Takes the role away again, which belongs to the whole server.
        connection.rollback()


def test_every_table_has_it(database):
    security = security_by_table(database)
    assert "alembic_version" in security
    assert [name for name, secured in security.items() if not secured] == []


def test_someone_who_is_not_the_owner_reads_nothing(filled, outsider):
    for table in security_by_table(filled):
        with filled.connect() as owner:
            assert count_rows(owner, table) > 0, table
        assert count_rows(outsider, table) == 0, table


def test_someone_who_is_not_the_owner_adds_nothing(filled, outsider):
    for table in security_by_table(filled):
        with (
            pytest.raises(ProgrammingError, match="violates row-level security"),
            outsider.begin_nested(),
        ):
            outsider.execute(sa.insert(sa.table(table)))


def test_a_database_with_data_gets_it_and_keeps_the_data(database_url, filled):
    config = alembic_config(database_url)

    def rows() -> dict[str, int]:
        with filled.connect() as connection:
            return {
                table: count_rows(connection, table)
                for table in security_by_table(filled)
            }

    before = rows()
    command.downgrade(config, "0002")
    assert not any(security_by_table(filled).values())
    assert rows() == before
    upgrade_database(database_url)
    assert all(security_by_table(filled).values())
    assert rows() == before
