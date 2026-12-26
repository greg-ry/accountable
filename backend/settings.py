import os
import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    supabase_url: str
    supabase_publishable_key: str


def load_settings() -> Settings:
    names = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
    values = {name: os.environ.get(name, "").strip() for name in names}
    missing = [name for name, value in values.items() if not value]
    if missing:
        raise RuntimeError(f"Missing settings: {', '.join(missing)}")
    if not values["SUPABASE_URL"].startswith(("https://", "http://")):
        raise RuntimeError("SUPABASE_URL must start with https://")
    return Settings(
        database_url=with_psycopg_driver(values["DATABASE_URL"]),
        supabase_url=values["SUPABASE_URL"].rstrip("/"),
        supabase_publishable_key=values["SUPABASE_PUBLISHABLE_KEY"],
    )


def with_psycopg_driver(url: str) -> str:
    return re.sub(r"^postgres(ql)?://", "postgresql+psycopg://", url)
