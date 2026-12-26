from pathlib import Path

from alembic import command
from alembic.config import Config

MIGRATIONS = Path(__file__).parent / "migrations"


def upgrade_database(url: str) -> None:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    # Not a main option: those treat the % in an encoded password as a placeholder.
    config.attributes["database_url"] = url
    command.upgrade(config, "head")
