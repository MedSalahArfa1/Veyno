"""Who may respond to a request, and donation status transitions."""

from dataclasses import dataclass

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import (
    ACTIVE_REQUEST_STATUSES,
    DonationStatus,
    HealthCheckStatus,
    NotificationType,
    RequestStatus,
    Role,
)
from app.models import BloodRequest, DonationResponse, HealthCheck, Notification, User
from app.models.base import utcnow
from app.services import eligibility
from app.services.compatibility import can_donate_to
from app.services.notification_service import add_notification


@dataclass
class RespondCheck:
    allowed: bool
    reason: str | None = None
    status_code: int = status.HTTP_400_BAD_REQUEST
    missing_health_check_only: bool = False


async def has_approved_health_check(db: AsyncSession, donor_id: int) -> bool:
    stmt = select(HealthCheck.id).where(
        HealthCheck.donor_id == donor_id, HealthCheck.status == HealthCheckStatus.APPROVED
    )
    return (await db.scalar(stmt.limit(1))) is not None


async def active_response(db: AsyncSession, donor_id: int, request_id: int) -> DonationResponse | None:
    stmt = select(DonationResponse).where(
        DonationResponse.donor_id == donor_id,
        DonationResponse.blood_request_id == request_id,
        DonationResponse.status != DonationStatus.CANCELLED,
    )
    return await db.scalar(stmt)


async def check_can_respond(db: AsyncSession, donor: User, req: BloodRequest) -> RespondCheck:
    """Evaluate every rule; the first failing one gives the reason shown to the donor."""
    forbidden = status.HTTP_403_FORBIDDEN
    if donor.role != Role.DONOR:
        return RespondCheck(False, "Only donors can respond to blood requests", forbidden)
    if not donor.is_active:
        return RespondCheck(False, "Your account is deactivated", forbidden)
    if req.requester_id == donor.id:
        return RespondCheck(False, "You cannot respond to your own request", forbidden)
    if req.status not in ACTIVE_REQUEST_STATUSES or req.expires_at <= utcnow():
        return RespondCheck(False, "This request is no longer open")
    if donor.blood_type is None or not can_donate_to(donor.blood_type, req.blood_type_needed):
        return RespondCheck(
            False,
            f"Your blood type ({donor.blood_type.value if donor.blood_type else 'unknown'}) "
            f"is not compatible with {req.blood_type_needed.value}",
        )
    if await active_response(db, donor.id, req.id) is not None:
        return RespondCheck(False, "You have already responded to this request", status.HTTP_409_CONFLICT)
    if not donor.is_available:
        return RespondCheck(False, "Turn on 'Available to donate' in your profile to respond")
    if not donor.is_eligible:
        days = donor.days_until_eligible
        if days > 0:
            return RespondCheck(False, f"You can donate again in {days} day(s) (56-day rest period)")
        return RespondCheck(False, "You are currently marked as not eligible to donate")
    if not await has_approved_health_check(db, donor.id):
        return RespondCheck(
            False,
            "You need an approved health check before responding",
            missing_health_check_only=True,
        )
    return RespondCheck(True)


async def _lock_request(db: AsyncSession, request_id: int) -> BloodRequest:
    req = await db.scalar(select(BloodRequest).where(BloodRequest.id == request_id).with_for_update())
    if req is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Blood request not found")
    return req


async def apply_action(
    db: AsyncSession, actor: User, response_id: int, action: str
) -> tuple[DonationResponse, BloodRequest, list[Notification]]:
    """Apply confirm / mark_donated / cancel inside the caller's transaction. Caller commits."""
    resp = await db.scalar(
        select(DonationResponse).where(DonationResponse.id == response_id).with_for_update()
    )
    if resp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Donation response not found")
    req = await _lock_request(db, resp.blood_request_id)
    is_owner = req.requester_id == actor.id
    is_donor = resp.donor_id == actor.id
    if not (is_owner or is_donor):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your donation response")

    notifications: list[Notification] = []
    now = utcnow()

    if action == "confirm":
        if not is_owner:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the request owner can confirm a donor")
        if resp.status != DonationStatus.PENDING:
            raise HTTPException(status.HTTP_409_CONFLICT, f"Cannot confirm a {resp.status.value} response")
        resp.status = DonationStatus.CONFIRMED
        resp.confirmed_at = now
        notifications.append(
            add_notification(
                db,
                resp.donor_id,
                NotificationType.DONOR_CONFIRMED,
                "Your donation was confirmed",
                f"{req.hospital_name} confirmed your response for {req.blood_type_needed.value}. "
                f"Please go to the blood bank before {req.expires_at:%d %b %Y %H:%M} UTC.",
                req.id,
            )
        )

    elif action == "mark_donated":
        if not is_owner:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the request owner can record a donation")
        if resp.status != DonationStatus.CONFIRMED:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Only confirmed responses can be marked donated ({resp.status.value})",
            )
        donor = await db.scalar(select(User).where(User.id == resp.donor_id).with_for_update())
        resp.status = DonationStatus.DONATED
        resp.donated_at = now
        if donor is not None:
            donor.last_donation_date = eligibility.today()
        req.units_fulfilled += 1
        req.recompute_status()
        if req.status == RequestStatus.FULFILLED:
            notifications.extend(await _notify_fulfilled(db, req))

    elif action == "cancel":
        if resp.status not in (DonationStatus.PENDING, DonationStatus.CONFIRMED):
            raise HTTPException(status.HTTP_409_CONFLICT, f"Cannot cancel a {resp.status.value} response")
        resp.status = DonationStatus.CANCELLED
    else:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unknown action")

    await db.flush()
    return resp, req, notifications


async def _notify_fulfilled(db: AsyncSession, req: BloodRequest) -> list[Notification]:
    title = f"Request fulfilled: {req.blood_type_needed.value} at {req.hospital_name}"
    notifications = [
        add_notification(
            db,
            req.requester_id,
            NotificationType.REQUEST_FULFILLED,
            title,
            f"All {req.units_needed} unit(s) have been collected. Thank you for using Veyno.",
            req.id,
        )
    ]
    open_responses = (
        await db.scalars(
            select(DonationResponse).where(
                DonationResponse.blood_request_id == req.id,
                DonationResponse.status.in_([DonationStatus.PENDING, DonationStatus.CONFIRMED]),
            )
        )
    ).all()
    for other in open_responses:
        notifications.append(
            add_notification(
                db,
                other.donor_id,
                NotificationType.REQUEST_FULFILLED,
                title,
                "This request no longer needs donors. Thank you for responding.",
                req.id,
            )
        )
    # Pending responses are no longer needed once the request is fulfilled.
    await db.execute(
        update(DonationResponse)
        .where(
            DonationResponse.blood_request_id == req.id,
            DonationResponse.status == DonationStatus.PENDING,
        )
        .values(status=DonationStatus.CANCELLED)
    )
    return notifications
