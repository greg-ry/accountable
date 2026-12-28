import logging

import pytest
import sqlalchemy as sa
from conftest import empty_local_database
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import DBAPIError

from backend.database import engine, upgrade_database
from backend.main import app
from backend.tables import metadata

EVERY_TABLE = sorted(["alembic_version", *metadata.tables])


def table_names(url: str) -> list[str]:
    return sorted(inspect(create_engine(url)).get_table_names())


def test_upgrading_a_new_database_works_twice(database_url):
    upgrade_database(database_url)
    upgrade_database(database_url)
    assert table_names(database_url) == EVERY_TABLE


def test_starting_the_app_migrates_and_keeps_logging(database_url):
    logger = logging.getLogger("uvicorn.error")
    with TestClient(app):
        assert table_names(database_url) == EVERY_TABLE
    assert not logger.disabled


@pytest.mark.parametrize(
    "url",
    [
        "postgresql+psycopg://me@db.example.com/postgres",
        "postgresql+psycopg://me@localhost/postgres?host=db.example.com",
    ],
)
def test_tables_are_never_dropped_on_another_machine(url):
    with pytest.raises(RuntimeError, match="local"):
        empty_local_database(url)


def test_an_error_does_not_show_the_values_of_its_statement(database_url):
    missing = sa.table("missing", sa.column("name"))
    with (
        engine().connect() as connection,
        pytest.raises(DBAPIError, match="INSERT INTO missing") as raised,
    ):
        connection.execute(missing.insert().values(name="Private Person"))
    assert "Private Person" not in str(raised.value)
