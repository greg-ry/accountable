"""`npm run seed`: replaces all the data with the sample data, after asking."""

import argparse
import os
import sys
from datetime import UTC, datetime

import sqlalchemy as sa

from backend.database import engine_for, upgrade_database
from backend.sample_data import replace_with_sample_data
from backend.settings import load_settings

# After the question mark these win over the address, so it would name another database.
OVERRIDES = {"host", "hostaddr", "port", "dbname", "user", "service", "options"}
# Postgres's own settings, which can lead to another server or other tables.
REDIRECTS = ("PGHOSTADDR", "PGOPTIONS", "PGPORT", "PGSERVICE")


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="python -m backend.seed", description=__doc__)
    parser.add_argument("--local", metavar="FILE", help="a SQLite file to use instead")
    file = parser.parse_args(argv).local
    if file is None:
        url = load_settings().database_url
        name = name_of(url)
    elif not file or "://" in file:
        parser.error("--local needs the name of a file")
    else:
        # Not pasted into a URL, where a ? would end the name.
        url = sa.URL.create("sqlite", database=file).render_as_string()
        name = file

    print(f"This deletes everything in {name}, whoever added it,")
    print("and puts the sample data in its place. It can't be undone.")
    if sys.stdin.isatty():
        if not said_yes():
            print("Nothing was changed.")
            return 1
    elif file is None:
        print("Nothing was changed. Run this in a terminal, where you can type yes.")
        return 1
    upgrade_database(url)
    replace_with_sample_data(engine_for(url), datetime.now(UTC))
    print(f"{name} now has the sample data.")
    return 0


def name_of(url: str) -> str:
    """The database the URL leads to, never with any part of its password."""
    if url.startswith("sqlite"):
        return str(sa.make_url(url).database)
    # Checked before parsing: another @ makes part of the password look like the host.
    if url.count("@") != 1:
        raise SystemExit(cannot_name("have one @. Write an @ in the password as %40."))
    parsed = sa.make_url(url)
    if not (parsed.host and parsed.database and parsed.username):
        raise SystemExit(cannot_name("have a user, a host and a database."))
    if OVERRIDES & parsed.query.keys():
        raise SystemExit(cannot_name("name its database before the question mark."))
    for variable in REDIRECTS:
        if os.environ.get(variable):
            raise SystemExit(
                f"Nothing was changed. Unset {variable}: it can lead to other data."
            )
    return f"the database {parsed.database} on {parsed.host} (user {parsed.username})"


def cannot_name(rule: str) -> str:
    return f"Nothing was changed. DATABASE_URL must {rule}"


def said_yes() -> bool:
    try:
        return input("Type yes to go ahead: ") == "yes"
    except EOFError:
        return False


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
