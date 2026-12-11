from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, update

from app.core.deps import CurrentUser, DbSession
from app.models import Notification
from app.schemas.common import Page, PageParams, page_params
from app.schemas.notification import NotificationOut, UnreadCount
from app.services.serializers import notification_out

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=Page[NotificationOut])
async def list_notifications(
    user: CurrentUser,
    db: DbSession,
    pagination: Annotated[PageParams, Depends(page_params)],
    unread_only: bool = False,
) -> Page[NotificationOut]:
    filters = [Notification.recipient_id == user.id]
    if unread_only:
        filters.append(Notification.is_read.is_(False))
    total = await db.scalar(select(func.count(Notification.id)).where(*filters)) or 0
    items = (
        await db.scalars(
            select(Notification)
            .where(*filters)
            .order_by(Notification.created_at.desc(), Notification.id.desc())
            .offset(pagination.offset)
            .limit(pagination.size)
        )
    ).all()
    return Page.build([notification_out(n) for n in items], total, pagination.page, pagination.size)


@router.get("/unread-count", response_model=UnreadCount)
async def unread_count(user: CurrentUser, db: DbSession) -> UnreadCount:
    count = await db.scalar(
        select(func.count(Notification.id)).where(
            Notification.recipient_id == user.id, Notification.is_read.is_(False)
        )
    )
    return UnreadCount(count=count or 0)


@router.post("/read-all", response_model=UnreadCount)
async def read_all(user: CurrentUser, db: DbSession) -> UnreadCount:
    await db.execute(
        update(Notification)
        .where(Notification.recipient_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True)
    )
    await db.commit()
    return UnreadCount(count=0)


@router.patch("/{notification_id}/read", response_model=NotificationOut)
async def mark_read(notification_id: int, user: CurrentUser, db: DbSession) -> NotificationOut:
    notification = await db.get(Notification, notification_id)
    if notification is None or notification.recipient_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Notification not found")
    notification.is_read = True
    await db.commit()
    return notification_out(notification)
