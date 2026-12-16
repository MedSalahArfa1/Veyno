from datetime import datetime

from app.constants import NotificationType
from app.schemas.common import Schema


class NotificationOut(Schema):
    id: int
    recipient_id: int
    type: NotificationType
    title: str
    message: str
    blood_request_id: int | None
    is_read: bool
    created_at: datetime


class UnreadCount(Schema):
    count: int
