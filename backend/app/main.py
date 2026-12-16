"""FastAPI application: routers, CORS, error handlers, health check and the notifications WebSocket."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Query, Request, WebSocket, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.core.database import AsyncSessionLocal, engine
from app.core.security import TokenError, decode_token
from app.models import User
from app.routers import admin, auth, donations, health_checks, notifications, requests
from app.websocket import manager

logging.basicConfig(
    level=settings.LOG_LEVEL.upper(),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("veyno")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    logger.info("Veyno API starting")
    yield
    await manager.close_async_redis()
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Blood donation platform for Tunisia: requests, donor matching, health checks.",
    lifespan=lifespan,
    docs_url="/docs",
    openapi_url="/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
if "*" not in settings.ALLOWED_HOSTS:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=[*settings.ALLOWED_HOSTS, "test", "testserver"])


@app.exception_handler(IntegrityError)
async def integrity_error_handler(_: Request, exc: IntegrityError) -> JSONResponse:
    logger.info("Integrity error: %s", exc.orig)
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"detail": "This action conflicts with existing data"},
    )


@app.exception_handler(Exception)
async def unexpected_error_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error", exc_info=exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected error occurred. Please try again."},
    )


for router in (
    auth.router,
    requests.router,
    donations.router,
    health_checks.router,
    notifications.router,
    admin.router,
):
    app.include_router(router, prefix="/api")


@app.get("/api/health", tags=["health"])
async def health() -> JSONResponse:
    result = {"status": "ok", "database": "ok", "redis": "ok"}
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001
        result["database"] = "unavailable"
    try:
        await manager.get_async_redis().ping()
    except Exception:  # noqa: BLE001
        result["redis"] = "unavailable"
    healthy = result["database"] == "ok" and result["redis"] == "ok"
    if not healthy:
        result["status"] = "degraded"
    return JSONResponse(result, status_code=200 if healthy else 503)


@app.websocket("/ws/notifications")
async def notifications_socket(websocket: WebSocket, token: str = Query(default="")) -> None:
    try:
        payload = decode_token(token, "access")
    except TokenError:
        await websocket.close(code=4401)
        return
    async with AsyncSessionLocal() as session:
        user = await session.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        await websocket.close(code=4401)
        return
    await websocket.accept()
    await manager.stream_to_websocket(websocket, user.id)
