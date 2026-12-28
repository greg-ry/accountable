from functools import cache
from pathlib import Path

import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from sqlalchemy import event

from backend.settings import load_settings

MIGRATIONS = Path(__file__).parent / "migrations"


def engine() -> sa.Engine:
    return engine_for(load_settings().database_url)


@cache
def engine_for(url: str) -> sa.Engine:
    # hide_parameters: an error ends up in the logs, which must not hold customer details.
    if sa.make_url(url).get_backend_name() == "postgresql":
        return sa.create_engine(
            url, pool_pre_ping=True, pool_size=5, max_overflow=5, hide_parameters=True
        )
    sqlite = sa.create_engine(url, hide_parameters=True)
    event.listen(sqlite, "connect", make_sqlite_behave_like_postgres)
    return sqlite


def make_sqlite_behave_like_postgres(connection, _record) -> None:
    connection.execute("PRAGMA foreign_keys=ON")
    # SQLite's own lower() only handles A to Z.
    connection.create_function("lower", 1, lower, deterministic=True)


def lower(value: object) -> object:
    return value.lower() if isinstance(value, str) else value


def alembic_config(url: str) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    # Not a main option: those treat the % in an encoded password as a placeholder.
    config.attributes["database_url"] = url
    return config


def upgrade_database(url: str) -> None:
    command.upgrade(alembic_config(url), "head")
