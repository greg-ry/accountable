import io
import json
import os
import time
import urllib.request
from collections.abc import Generator
from contextlib import contextmanager
from datetime import UTC, date, datetime
from types import SimpleNamespace
from typing import Any

import jwt
import pytest
import sqlalchemy as sa
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import event

from backend.auth import User, jwks_client
from backend.database import engine, upgrade_database
from backend.main import app
from backend.records import Write, changed_now
from backend.tables import activities, organizations, people

SUPABASE_URL = "http://supabase.test"
KEY_ID = "test-key"

ADA = User(id="user-1", email="ada@example.com", name="Ada Example")
DEAL = {
    "name": "Renewal",
    "stage": "proposal",
    "value": 100,
    "probability": 50,
    "close_date": date(2026, 4, 1),
    "position": 0,
}

needs_row_locks = pytest.mark.skipif(
    "TEST_POSTGRES_URL" not in os.environ,
    reason="SQLite lets only one person write at a time, so has no row locks",
)


def wait_until_blocked(database: sa.Engine, count: int = 1) -> None:
    """Returns once this many transactions are waiting for someone else's lock."""
    activity = sa.table("pg_stat_activity", sa.column("wait_event_type"))
    blocked = (
        sa.select(sa.func.count())
        .select_from(activity)
        .where(activity.c.wait_event_type == "Lock")
    )
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        # A new transaction each time, as Postgres keeps this view still within one.
        with database.connect() as connection:
            if connection.scalars(blocked).one() >= count:
                return
        time.sleep(0.01)
    raise AssertionError(f"There were never {count} transactions waiting for a lock")


@contextmanager
def statements_run(database: sa.Engine) -> Generator[list[str]]:
    """Every statement the database is given during the block."""
    statements = []

    def note(_connection, _cursor, statement, *_args) -> None:
        statements.append(statement)

    event.listen(database, "before_cursor_execute", note)
    try:
        yield statements
    finally:
        event.remove(database, "before_cursor_execute", note)


def lock(connection: sa.Connection, table: sa.Table, id: int) -> None:
    connection.execute(sa.select(table.c.id).where(table.c.id == id).with_for_update())


def add_call(write: Write, **link: int) -> None:
    write.connection.execute(
        activities.insert().values(
            type="call",
            description="Agreed the price",
            happened_at=write.at,
            done=False,
            added_by=write.person_id,
            added_at=write.at,
            **changed_now(write),
            **link,
        )
    )


@pytest.fixture(scope="session")
def signing_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture(scope="session")
def other_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


def empty_local_database(url: str) -> None:
    """Drops every table, so refuses any database that isn't on this machine."""
    parsed = sa.make_url(url)
    # A query such as ?host= would override the host.
    if parsed.host not in ("127.0.0.1", "localhost") or parsed.query:
        raise RuntimeError("TEST_POSTGRES_URL must be a local database")
    database = sa.create_engine(parsed, poolclass=sa.NullPool)
    tables = sa.MetaData()
    tables.reflect(database)
    tables.drop_all(database)


@pytest.fixture
def database_url(tmp_path) -> str:
    """An empty database for each test: SQLite, or TEST_POSTGRES_URL if set."""
    url = os.environ.get("TEST_POSTGRES_URL")
    if not url:
        return f"sqlite:///{tmp_path / 'test.db'}"
    empty_local_database(url)
    return url


@pytest.fixture
def database(database_url) -> sa.Engine:
    """The tables as the migrations make them, so a mistake there fails tests."""
    upgrade_database(database_url)
    return engine()


@pytest.fixture
def ours(database) -> sa.Engine:
    """A database with one organization that a person added."""
    now = datetime.now(UTC)
    audit = {"added_by": "u1", "added_at": now, "changed_by": "u1", "changed_at": now}
    with database.begin() as connection:
        connection.execute(people.insert().values(id="u1", name="Ada Example"))
        connection.execute(organizations.insert().values(name="Ours", **audit))
    return database


@pytest.fixture(autouse=True)
def settings_env(monkeypatch, database_url):
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "publishable-test-key")


@pytest.fixture(autouse=True)
def jwks(monkeypatch, signing_key):
    """Answers the key fetch without a network. Change `body` or `error` to fail it."""
    public = ECAlgorithm.to_jwk(signing_key.public_key(), as_dict=True)

    server = SimpleNamespace(
        body=json.dumps({"keys": [{**public, "kid": KEY_ID, "use": "sig"}]}),
        error=None,
        requested=[],
    )

    def open_url(_opener, request, *_args, **_kwargs):
        server.requested.append(request.full_url)
        if server.error:
            raise server.error
        return io.BytesIO(server.body.encode())

    monkeypatch.setattr(urllib.request.OpenerDirector, "open", open_url)
    jwks_client.cache_clear()
    return server


@pytest.fixture
def make_token(signing_key):
    def make(key: Any = signing_key, algorithm="ES256", kid=KEY_ID, **claims):
        payload = {
            "sub": "user-1",
            "email": "ada@example.com",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "aud": "authenticated",
            "exp": int(time.time()) + 3600,
            **claims,
        }
        payload = {name: value for name, value in payload.items() if value is not None}
        return jwt.encode(payload, key, algorithm=algorithm, headers={"kid": kid})

    return make


@pytest.fixture
def signed_in(make_token) -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token()}"}


@pytest.fixture
def sign_in(make_token):
    """Headers for a person, as many different people as a test needs."""

    def headers(name="Ada Example", id="user-1") -> dict[str, str]:
        token = make_token(sub=id, user_metadata={"display_name": name})
        return {"Authorization": f"Bearer {token}"}

    return headers


@pytest.fixture
def ada(sign_in) -> dict[str, str]:
    return sign_in()


@pytest.fixture
def sam(sign_in) -> dict[str, str]:
    return sign_in("Sam Example", "user-2")


@pytest.fixture
def client(database) -> TestClient:
    """The app on the migrated test database, without running its startup."""
    return TestClient(app)


@pytest.fixture
def add(client, ada):
    """Adds a record as Ada and returns it."""

    def add_to(url: str, **body) -> dict[str, Any]:
        added = client.post(url, json=body, headers=ada)
        assert added.status_code == 201
        return added.json()

    return add_to
