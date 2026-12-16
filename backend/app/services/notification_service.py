"""Creating notifications, matching donors to a new request, and publishing in real time."""

from collections.abc import Sequence

from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import NotificationType, Role
from app.models import BloodRequest, Notification, User
from app.services.eligibility import eligible_clause
from app.services.serializers import notification_payload
from app.websocket import manager


def add_notification(
    db: AsyncSession,
    recipient_id: int,
    type_: NotificationType,
    title: str,
    message: str,
    blood_request_id: int | None = None,
) -> Notification:
    notification = Notification(
        recipient_id=recipient_id,
        type=type_,
        title=title,
        message=message,
        blood_request_id=blood_request_id,
        is_read=False,
    )
    db.add(notification)
    return notification


def verification_label(req: BloodRequest) -> str:
    return "Verified by hospital" if req.is_verified else "Not yet verified by a hospital"


async def matching_donor_ids(db: AsyncSession, req: BloodRequest) -> list[int]:
    stmt = select(User.id).where(
        User.role == Role.DONOR,
        User.is_active.is_(True),
        User.is_available.is_(True),
        User.blood_type.in_(req.compatible_types),
        User.governorate == req.governorate,
        User.id != req.requester_id,
        eligible_clause(User),
    )
    return list((await db.scalars(stmt)).all())


async def notify_matching_donors(db: AsyncSession, req: BloodRequest) -> list[Notification]:
    """Bulk-insert one `new_request` notification per matching donor. Caller commits, then publishes."""
    donor_ids = await matching_donor_ids(db, req)
    if not donor_ids:
        return []
    title = f"{req.urgency.value.capitalize()} request: {req.blood_type_needed.value} needed"
    message = (
        f"{req.hospital_name}, {req.city} ({req.governorate.value}) needs {req.units_needed} "
        f"unit(s) of {req.blood_type_needed.value}. Your blood type is compatible. "
        f"{verification_label(req)}."
    )
    rows = [
        {
            "recipient_id": donor_id,
            "type": NotificationType.NEW_REQUEST,
            "title": title,
            "message": message,
            "blood_request_id": req.id,
            "is_read": False,
        }
        for donor_id in donor_ids
    ]
    result = await db.scalars(insert(Notification).returning(Notification), rows)
    return list(result.all())


async def publish(notifications: Sequence[Notification]) -> None:
    """Push already committed notifications to connected clients."""
    await manager.publish(notification_payload(n) for n in notifications)
