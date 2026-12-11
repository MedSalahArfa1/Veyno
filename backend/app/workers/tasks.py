"""Scheduled background tasks: request expiry and donor eligibility restoration."""

from datetime import date, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.constants import (
    ACTIVE_REQUEST_STATUSES,
    DONATION_INTERVAL_DAYS,
    NotificationType,
    RequestStatus,
    Role,
)
from app.core.database import get_sync_sessionmaker
from app.models import BloodRequest, Notification, User
from app.models.base import utcnow
from app.services.eligibility import today
from app.services.serializers import notification_payload
from app.websocket import manager
from app.workers.celery_app import celery_app


def expire_old_requests(session: Session, now: datetime | None = None) -> int:
    """Mark active blood requests whose deadline has passed as expired."""
    cutoff = now or utcnow()
    result = session.execute(
        update(BloodRequest)
        .where(
            BloodRequest.status.in_(ACTIVE_REQUEST_STATUSES),
            BloodRequest.expires_at <= cutoff,
        )
        .values(status=RequestStatus.EXPIRED)
    )
    session.commit()
    return int(result.rowcount or 0)


def notify_restored_eligibility(session: Session, on: date | None = None) -> list[Notification]:
    """Notify active donors whose 56-day rest period finishes today."""
    target_date = (on or today()) - timedelta(days=DONATION_INTERVAL_DAYS)
    donor_ids = list(
        session.scalars(
            select(User.id).where(
                User.role == Role.DONOR,
                User.is_active.is_(True),
                User.eligibility_override.is_(None),
                User.last_donation_date == target_date,
            )
        ).all()
    )
    if not donor_ids:
        return []

    notifications = [
        Notification(
            recipient_id=donor_id,
            type=NotificationType.ELIGIBILITY_RESTORED,
            title="You can donate blood again",
            message="Your 56-day rest period has ended. You are now eligible to respond to blood requests.",
            blood_request_id=None,
            is_read=False,
        )
        for donor_id in donor_ids
    ]
    session.add_all(notifications)
    session.commit()
    manager.publish_sync(notification_payload(n) for n in notifications)
    return notifications


@celery_app.task(name="app.workers.tasks.expire_requests_task")
def expire_requests_task() -> int:
    with get_sync_sessionmaker()() as session:
        return expire_old_requests(session)


@celery_app.task(name="app.workers.tasks.notify_restored_eligibility_task")
def notify_restored_eligibility_task() -> int:
    with get_sync_sessionmaker()() as session:
        return len(notify_restored_eligibility(session))
