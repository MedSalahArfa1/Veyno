"""Redis pub/sub notification publishing and per-WebSocket streaming."""

import asyncio
import contextlib
import json
import logging
from collections.abc import Iterable
from typing import Any

import redis
import redis.asyncio as aioredis
from fastapi import WebSocket, WebSocketDisconnect

from app.core.config import settings

logger = logging.getLogger("veyno.websocket")

PING_INTERVAL_SECONDS = 30.0
_async_redis: aioredis.Redis | None = None


def channel_for(user_id: int) -> str:
    return f"user:{user_id}"


def get_async_redis() -> aioredis.Redis:
    global _async_redis
    if _async_redis is None:
        _async_redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    return _async_redis


async def close_async_redis() -> None:
    global _async_redis
    client = _async_redis
    _async_redis = None
    if client is not None:
        with contextlib.suppress(Exception):
            await client.aclose()


async def publish(messages: Iterable[tuple[int, dict[str, Any]]]) -> None:
    """Publish notification payloads to each recipient's Redis channel.

    Failures are logged and never propagate, since notifications are already persisted in PostgreSQL.
    """
    items = list(messages)
    if not items:
        return
    try:
        client = get_async_redis()
        async with client.pipeline(transaction=False) as pipe:
            for user_id, data in items:
                frame = json.dumps({"type": "notification", "data": data})
                pipe.publish(channel_for(user_id), frame)
            await pipe.execute()
    except Exception:  # noqa: BLE001
        logger.warning("Failed to publish %d notification(s) to Redis", len(items), exc_info=True)


def publish_sync(messages: Iterable[tuple[int, dict[str, Any]]]) -> None:
    """Synchronous variant of `publish`, used by Celery background tasks."""
    items = list(messages)
    if not items:
        return
    client = redis.from_url(settings.REDIS_URL, decode_responses=True)
    try:
        pipe = client.pipeline(transaction=False)
        for user_id, data in items:
            frame = json.dumps({"type": "notification", "data": data})
            pipe.publish(channel_for(user_id), frame)
        pipe.execute()
    except Exception:  # noqa: BLE001
        logger.warning("Failed to publish %d notification(s) to Redis", len(items), exc_info=True)
    finally:
        client.close()


async def stream_to_websocket(websocket: WebSocket, user_id: int) -> None:
    """Subscribe to `user:{user_id}` and forward notifications while sending periodic pings."""
    client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    pubsub = client.pubsub()
    channel = channel_for(user_id)
    await pubsub.subscribe(channel)

    async def forward_redis() -> None:
        loop = asyncio.get_running_loop()
        next_ping = loop.time() + PING_INTERVAL_SECONDS
        while True:
            remaining = max(0.1, next_ping - loop.time())
            message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=remaining)
            if message is not None and isinstance(message.get("data"), str):
                await websocket.send_text(message["data"])
            if loop.time() >= next_ping:
                await websocket.send_json({"type": "ping"})
                next_ping = loop.time() + PING_INTERVAL_SECONDS

    async def watch_disconnect() -> None:
        while True:
            event = await websocket.receive()
            if event["type"] == "websocket.disconnect":
                return

    forward_task = asyncio.create_task(forward_redis())
    disconnect_task = asyncio.create_task(watch_disconnect())
    try:
        _, pending = await asyncio.wait(
            {forward_task, disconnect_task},
            return_when=asyncio.FIRST_COMPLETED,
        )
        for task in pending:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError, WebSocketDisconnect):
                await task
    except WebSocketDisconnect:
        pass
    finally:
        with contextlib.suppress(Exception):
            await pubsub.unsubscribe(channel)
        with contextlib.suppress(Exception):
            await pubsub.aclose()
        with contextlib.suppress(Exception):
            await client.aclose()
