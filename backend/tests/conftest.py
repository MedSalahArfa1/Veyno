"""Test setup: a dedicated PostgreSQL database, a clean schema per session, truncation between tests.

The database comes from TEST_DATABASE_URL (see .env.example). Real-time publishing is captured in memory
so the suite does not depend on Redis, except for the WebSocket test, which skips if Redis is down.
"""

import os
from collections.abc import AsyncIterator, Iterator
from typing import Any

import pytest
from dotenv_loader import load_test_env

load_test_env()

from helpers import Factory  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from app.models import Base  # noqa: E402

SYNC_URL = os.environ["SYNC_DATABASE_URL"]


@pytest.fixture(scope="session")
def sync_engine() -> Iterator[Any]:
    engine = create_engine(SYNC_URL)
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture(autouse=True)
def clean_tables(sync_engine: Any) -> Iterator[None]:
    yield
    with sync_engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE notifications, donation_responses, health_checks, blood_requests, users "
                "RESTART IDENTITY CASCADE"
            )
        )


@pytest.fixture(autouse=True)
def published(monkeypatch: pytest.MonkeyPatch) -> list[tuple[int, dict]]:
    """Capture real-time messages instead of sending them to Redis."""
    sent: list[tuple[int, dict]] = []

    async def fake_publish(messages: Any) -> None:
        sent.extend(list(messages))

    from app.websocket import manager

    monkeypatch.setattr(manager, "publish", fake_publish)
    return sent


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    from app.main import app

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac


@pytest.fixture
def db(sync_engine: Any) -> Iterator[Any]:
    from sqlalchemy.orm import Session

    with Session(sync_engine, expire_on_commit=False) as session:
        yield session


@pytest.fixture
def factory(db: Any) -> Factory:
    return Factory(db)
