import io
import sys
from datetime import UTC, datetime

import pytest
import sqlalchemy as sa

from backend.database import engine_for, upgrade_database
from backend.seed import main
from backend.tables import organizations, people

NOW = datetime(2026, 3, 1, 12, tzinfo=UTC)
POSTGRES = "postgresql://postgres.abc:s3cr%40t@db.example.com:5432/postgres"


@pytest.fixture
def type_in(monkeypatch):
    """Answers as a person in a terminal would. No text is the end of input."""

    def answer(text: str) -> None:
        stdin = io.StringIO(text)
        monkeypatch.setattr(stdin, "isatty", lambda: True, raising=False)
        monkeypatch.setattr(sys, "stdin", stdin)

    return answer


@pytest.fixture
def no_terminal(monkeypatch):
    # The right answer, so that only the missing terminal can refuse it.
    monkeypatch.setattr(sys, "stdin", io.StringIO("yes\n"))


@pytest.fixture
def engines_made(monkeypatch) -> list[str]:
    made = []

    def refuse(url, **_options):
        made.append(url)
        raise AssertionError("Tried to connect")

    monkeypatch.setattr(sa, "create_engine", refuse)
    return made


@pytest.fixture
def ours(database) -> sa.Engine:
    """A database with one organization that a person added."""
    with database.begin() as connection:
        connection.execute(people.insert().values(id="u1", name="Ada Example"))
        audit = {"added_by": "u1", "added_at": NOW, "changed_by": "u1"}
        connection.execute(
            organizations.insert().values(name="Ours", changed_at=NOW, **audit)
        )
    return database


def names(database: sa.Engine) -> list[str]:
    with database.connect() as connection:
        return list(connection.scalars(sa.select(organizations.c.name)))


def test_no_terminal_changes_nothing(monkeypatch, no_terminal, engines_made):
    monkeypatch.setenv("DATABASE_URL", POSTGRES)
    assert main([]) == 1
    assert engines_made == []


@pytest.mark.parametrize("answer", ["y\n", "YES\n", "\n", ""])
def test_only_yes_is_accepted(ours, type_in, engines_made, capsys, answer):
    type_in(answer)
    assert main([]) == 1
    assert engines_made == []
    assert names(ours) == ["Ours"]
    assert "Nothing was changed" in capsys.readouterr().out


def test_yes_resets_the_data(ours, type_in):
    type_in("yes\n")
    assert main([]) == 0
    assert len(names(ours)) == 14
    assert "Ours" not in names(ours)


def test_it_names_the_database_without_the_password(monkeypatch, no_terminal, capsys):
    monkeypatch.setenv("DATABASE_URL", f"{POSTGRES}?password=other")
    main([])
    printed = "".join(capsys.readouterr())
    assert "database postgres on db.example.com" in printed
    assert "postgres.abc" in printed
    assert "s3cr" not in printed
    assert "other" not in printed


@pytest.mark.parametrize(
    "url",
    [
        # The part after the question mark wins, so another database would be named.
        f"{POSTGRES}?host=live.example.com",
        f"{POSTGRES}?hostaddr=192.0.2.1",
        f"{POSTGRES}?dbname=live",
        f"{POSTGRES}?user=live",
        f"{POSTGRES}?port=6543",
        f"{POSTGRES}?service=live",
        # An @ or no @ makes a part of the password look like the host or the port.
        "postgresql://me:pass@s3cr@db.example.com/postgres",
        "postgresql://me:pass@x:s3cr@db.example.com/postgres",
        "postgresql://me:s3cr/postgres",
        "postgresql://me:s3cr@/postgres",
        "postgresql://me:s3cr@db.example.com",
    ],
)
def test_a_database_it_cannot_name_for_sure_is_refused(
    monkeypatch, type_in, engines_made, capsys, url
):
    monkeypatch.setenv("DATABASE_URL", url)
    type_in("yes\n")
    with pytest.raises(SystemExit) as refused:
        main([])
    assert "DATABASE_URL must" in str(refused.value.code)
    assert "s3cr" not in f"{refused.value.code}{capsys.readouterr()}"
    assert engines_made == []


def test_a_local_file_needs_no_terminal(tmp_path, monkeypatch, no_terminal, capsys):
    monkeypatch.delenv("DATABASE_URL")
    file = tmp_path / "new.db"
    assert main(["--local", str(file)]) == 0
    assert len(names(engine_for(f"sqlite:///{file}"))) == 14
    assert f"{file} now has the sample data" in capsys.readouterr().out


def test_a_local_file_is_changed_instead_of_the_database(ours, tmp_path, no_terminal):
    assert main(["--local", str(tmp_path / "new.db")]) == 0
    assert names(ours) == ["Ours"]


def test_a_local_file_in_a_terminal_asks_too(tmp_path, type_in):
    file = tmp_path / "local.db"
    upgrade_database(f"sqlite:///{file}")
    type_in("no\n")
    assert main(["--local", str(file)]) == 1
    assert names(engine_for(f"sqlite:///{file}")) == []


@pytest.mark.parametrize("file", ["postgresql://x", ""])
def test_local_refuses_a_url(ours, type_in, engines_made, file):
    type_in("yes\n")
    with pytest.raises(SystemExit) as refused:
        main(["--local", file])
    assert refused.value.code == 2
    assert engines_made == []
    assert names(ours) == ["Ours"]
