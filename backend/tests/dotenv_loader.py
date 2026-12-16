"""Point the application at the test database before any app module is imported."""

import os
from pathlib import Path

DEFAULTS = {
    "DATABASE_URL": "postgresql+asyncpg://postgres:postgres@localhost:5433/blood_donation",
    "TEST_DATABASE_URL": "postgresql+asyncpg://postgres:postgres@localhost:5433/blood_donation_test",
    "REDIS_URL": "redis://localhost:6379/0",
}


def _read_env_file() -> dict[str, str]:
    path = Path(__file__).resolve().parent.parent / ".env"
    values: dict[str, str] = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip()
    return values


def load_test_env() -> None:
    file_values = _read_env_file()

    def get(key: str) -> str:
        return os.environ.get(key) or file_values.get(key) or DEFAULTS[key]

    test_url = get("TEST_DATABASE_URL")
    os.environ["DATABASE_URL"] = test_url
    os.environ["SYNC_DATABASE_URL"] = test_url.replace("+asyncpg", "+psycopg")
    os.environ["REDIS_URL"] = get("REDIS_URL")
    os.environ.setdefault("SECRET_KEY", "test-secret-key-with-enough-length-0123456789")
    os.environ["DATABASE_NULLPOOL"] = "true"
    os.environ["COOKIE_SECURE"] = "false"
    os.environ["ALLOWED_HOSTS"] = "*"
    os.environ["LOG_LEVEL"] = "WARNING"
