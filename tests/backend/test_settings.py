import pytest

from backend.settings import load_settings


def test_missing_and_blank_settings_are_named(monkeypatch):
    monkeypatch.delenv("DATABASE_URL")
    monkeypatch.setenv("SUPABASE_URL", " ")
    with pytest.raises(RuntimeError, match="DATABASE_URL, SUPABASE_URL$"):
        load_settings()


@pytest.mark.parametrize("scheme", ["postgres", "postgresql"])
def test_postgres_url_gets_the_psycopg_driver(monkeypatch, scheme):
    monkeypatch.setenv("DATABASE_URL", f"{scheme}://me:p%40ss@host:5432/db")
    expected = "postgresql+psycopg://me:p%40ss@host:5432/db"
    assert load_settings().database_url == expected


def test_trailing_slash_is_dropped_from_the_supabase_url(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://localhost:54321/")
    assert load_settings().supabase_url == "http://localhost:54321"


def test_a_supabase_url_without_a_scheme_is_refused(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "abc.supabase.co")
    with pytest.raises(RuntimeError, match="SUPABASE_URL must start with https://"):
        load_settings()
