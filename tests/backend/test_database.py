import logging

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect

from backend.database import upgrade_database
from backend.main import app


def table_names(url: str) -> list[str]:
    return inspect(create_engine(url)).get_table_names()


def test_upgrading_a_new_database_works_twice(tmp_path):
    url = f"sqlite:///{tmp_path / 'new.db'}"
    upgrade_database(url)
    upgrade_database(url)
    assert table_names(url) == ["alembic_version"]


def test_starting_the_app_migrates_and_keeps_logging(tmp_path):
    logger = logging.getLogger("uvicorn.error")
    with TestClient(app):
        assert table_names(f"sqlite:///{tmp_path / 'test.db'}") == ["alembic_version"]
    assert not logger.disabled
