from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import aliased

from app.constants import HealthCheckStatus, NotificationType
from app.core.deps import AdminUser, DbSession, DonorUser
from app.models import HealthCheck, User
from app.models.base import utcnow
from app.schemas.common import Page, PageParams, page_params
from app.schemas.health_check import HealthCheckCreate, HealthCheckOut, HealthCheckReview
from app.services import notification_service
from app.services.serializers import health_check_out

router = APIRouter(prefix="/health-checks", tags=["health checks"])

Donor = aliased(User)
Reviewer = aliased(User)


def with_people(stmt):  # type: ignore[no-untyped-def]
    return stmt.join(Donor, Donor.id == HealthCheck.donor_id).outerjoin(
        Reviewer, Reviewer.id == HealthCheck.reviewed_by_id
    )


@router.post("", response_model=HealthCheckOut, status_code=status.HTTP_201_CREATED)
async def submit(data: HealthCheckCreate, donor: DonorUser, db: DbSession) -> HealthCheckOut:
    pending = await db.scalar(
        select(HealthCheck.id).where(
            HealthCheck.donor_id == donor.id, HealthCheck.status == HealthCheckStatus.PENDING
        )
    )
    if pending is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already have a health check waiting for review")
    hc = HealthCheck(
        donor_id=donor.id, status=HealthCheckStatus.PENDING, submitted_at=utcnow(), **data.model_dump()
    )
    db.add(hc)
    await db.commit()
    return health_check_out(hc, donor, None)


@router.get("/my", response_model=list[HealthCheckOut])
async def my_history(donor: DonorUser, db: DbSession) -> list[HealthCheckOut]:
    rows = (
        await db.execute(
            with_people(select(HealthCheck, Donor, Reviewer))
            .where(HealthCheck.donor_id == donor.id)
            .order_by(HealthCheck.submitted_at.desc(), HealthCheck.id.desc())
        )
    ).all()
    return [health_check_out(*row) for row in rows]


@router.get("", response_model=Page[HealthCheckOut])
async def list_all(
    _: AdminUser,
    db: DbSession,
    pagination: Annotated[PageParams, Depends(page_params)],
    status_filter: Annotated[HealthCheckStatus | None, Query(alias="status")] = None,
) -> Page[HealthCheckOut]:
    filters = [HealthCheck.status == status_filter] if status_filter else []
    total = await db.scalar(select(func.count(HealthCheck.id)).where(*filters)) or 0
    rows = (
        await db.execute(
            with_people(select(HealthCheck, Donor, Reviewer))
            .where(*filters)
            .order_by(
                HealthCheck.submitted_at.asc()
                if status_filter == HealthCheckStatus.PENDING
                else HealthCheck.submitted_at.desc()
            )
            .offset(pagination.offset)
            .limit(pagination.size)
        )
    ).all()
    return Page.build([health_check_out(*row) for row in rows], total, pagination.page, pagination.size)


@router.patch("/{health_check_id}/review", response_model=HealthCheckOut)
async def review(
    health_check_id: int, data: HealthCheckReview, admin: AdminUser, db: DbSession
) -> HealthCheckOut:
    row = (
        await db.execute(
            with_people(select(HealthCheck, Donor, Reviewer)).where(HealthCheck.id == health_check_id)
        )
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Health check not found")
    hc, donor, _ = row
    if hc.status != HealthCheckStatus.PENDING:
        raise HTTPException(status.HTTP_409_CONFLICT, f"This health check was already {hc.status.value}")
    hc.status = HealthCheckStatus.APPROVED if data.approved else HealthCheckStatus.REJECTED
    hc.reviewed_by_id = admin.id
    hc.reviewed_at = utcnow()
    hc.rejection_reason = None if data.approved else (data.rejection_reason or "").strip()
    if data.approved:
        title, message = "Health check approved", "You can now respond to compatible blood requests."
    else:
        title = "Health check not approved"
        message = (
            f"Reason: {hc.rejection_reason}. You can submit a new health check when this no longer applies."
        )
    notification = notification_service.add_notification(
        db, hc.donor_id, NotificationType.HEALTH_CHECK_REVIEWED, title, message
    )
    await db.commit()
    await notification_service.publish([notification])
    return health_check_out(hc, donor, admin)
