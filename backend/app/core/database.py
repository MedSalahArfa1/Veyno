"""Database engines and sessions.

The API uses an async engine (asyncpg). Celery tasks and scripts use a sync engine (psycopg).
"""

from collections.abc import AsyncIterator

from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import settings

engine = (
    create_async_engine(settings.DATABASE_URL, poolclass=NullPool)
    if settings.DATABASE_NULLPOOL
    else create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

_sync_engine = None
_sync_sessionmaker: sessionmaker[Session] | None = None


def get_sync_sessionmaker() -> sessionmaker[Session]:
    """Lazily build the sync engine so the API process never opens it."""
    global _sync_engine, _sync_sessionmaker
    if _sync_sessionmaker is None:
        _sync_engine = create_engine(settings.SYNC_DATABASE_URL, pool_pre_ping=True)
        _sync_sessionmaker = sessionmaker(_sync_engine, expire_on_commit=False)
    return _sync_sessionmaker


async def get_session() -> AsyncIterator[AsyncSession]:
    async with AsyncSessionLocal() as session:
        yield session
