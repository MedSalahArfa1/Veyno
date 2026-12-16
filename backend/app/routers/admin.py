from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, or_, select

from app.constants import (
    ACTIVE_REQUEST_STATUSES,
    DonationStatus,
    Governorate,
    HealthCheckStatus,
    NotificationType,
    Role,
    Urgency,
)
from app.core.deps import AdminUser, DbSession
from app.models import BloodRequest, DonationResponse, HealthCheck, User
from app.models.base import utcnow
from app.routers.requests import URGENCY_ORDER, Requester, Verifier, load_request, with_people
from app.schemas.admin import AdminUserUpdate, GovernorateStats, StatsOut, StatsTotals, VerifyIn
from app.schemas.blood_request import RequestOut
from app.schemas.common import Page, PageParams, page_params
from app.schemas.user import UserOut
from app.services import notification_service
from app.services.serializers import request_out, user_out

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users", response_model=Page[UserOut])
async def list_users(
    _: AdminUser,
    db: DbSession,
    pagination: Annotated[PageParams, Depends(page_params)],
    search: str | None = None,
    role: Role | None = None,
    governorate: Governorate | None = None,
) -> Page[UserOut]:
    filters = []
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        filters.append(
            or_(
                func.lower(User.email).like(term),
                func.lower(User.first_name).like(term),
                func.lower(User.last_name).like(term),
                func.lower(User.username).like(term),
            )
        )
    if role:
        filters.append(User.role == role)
    if governorate:
        filters.append(User.governorate == governorate)
    total = await db.scalar(select(func.count(User.id)).where(*filters)) or 0
    users = (
        await db.scalars(
            select(User)
            .where(*filters)
            .order_by(User.created_at.desc(), User.id.desc())
            .offset(pagination.offset)
            .limit(pagination.size)
        )
    ).all()
    return Page.build([user_out(u) for u in users], total, pagination.page, pagination.size)


@router.patch("/users/{user_id}", response_model=UserOut)
async def update_user(user_id: int, data: AdminUserUpdate, admin: AdminUser, db: DbSession) -> UserOut:
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    sent = data.model_fields_set
    if user.id == admin.id and (
        ("is_active" in sent and data.is_active is False)
        or ("role" in sent and data.role != Role.HOSPITAL_ADMIN)
    ):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot deactivate or demote your own account")
    if "role" in sent and data.role is not None:
        if data.role == Role.DONOR and user.blood_type is None:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "This user has no blood type and cannot be a donor"
            )
        user.role = data.role
    if "is_active" in sent and data.is_active is not None:
        user.is_active = data.is_active
    if "eligibility_override" in sent:
        user.eligibility_override = data.eligibility_override
    await db.commit()
    return user_out(user)


@router.get("/requests", response_model=Page[RequestOut])
async def list_active_requests(
    _: AdminUser,
    db: DbSession,
    pagination: Annotated[PageParams, Depends(page_params)],
    is_verified: bool | None = None,
    governorate: Governorate | None = None,
    urgency: Urgency | None = None,
) -> Page[RequestOut]:
    filters = [BloodRequest.status.in_(ACTIVE_REQUEST_STATUSES), BloodRequest.expires_at > utcnow()]
    if is_verified is not None:
        filters.append(BloodRequest.is_verified.is_(is_verified))
    if governorate:
        filters.append(BloodRequest.governorate == governorate)
    if urgency:
        filters.append(BloodRequest.urgency == urgency)
    total = await db.scalar(select(func.count(BloodRequest.id)).where(*filters)) or 0
    rows = (
        await db.execute(
            with_people(select(BloodRequest, Requester, Verifier))
            .where(*filters)
            .order_by(BloodRequest.is_verified.asc(), URGENCY_ORDER, BloodRequest.created_at.desc())
            .offset(pagination.offset)
            .limit(pagination.size)
        )
    ).all()
    return Page.build([request_out(*row) for row in rows], total, pagination.page, pagination.size)


@router.patch("/requests/{request_id}/verify", response_model=RequestOut)
async def verify_request(request_id: int, data: VerifyIn, admin: AdminUser, db: DbSession) -> RequestOut:
    req, requester, verifier = await load_request(db, request_id)
    if req.status not in ACTIVE_REQUEST_STATUSES:
        raise HTTPException(status.HTTP_409_CONFLICT, f"A {req.status.value} request cannot be verified")
    notifications = []
    if data.verified and not req.is_verified:
        req.is_verified, req.verified_by_id, req.verified_at = True, admin.id, utcnow()
        verifier = admin
        notifications.append(
            notification_service.add_notification(
                db,
                req.requester_id,
                NotificationType.REQUEST_VERIFIED,
                "Your request was verified",
                f"{admin.full_name} verified your {req.blood_type_needed.value} request at "
                f"{req.hospital_name}. Donors now see it as verified by a hospital.",
                req.id,
            )
        )
    elif not data.verified and req.is_verified:
        req.is_verified, req.verified_by_id, req.verified_at = False, None, None
        verifier = None
    await db.commit()
    await notification_service.publish(notifications)
    return request_out(req, requester, verifier)


@router.get("/stats", response_model=StatsOut)
async def stats(_: AdminUser, db: DbSession) -> StatsOut:
    now = utcnow()
    active = (BloodRequest.status.in_(ACTIVE_REQUEST_STATUSES)) & (BloodRequest.expires_at > now)

    def count_if(condition):  # type: ignore[no-untyped-def]
        return func.coalesce(func.sum(case((condition, 1), else_=0)), 0)

    donor_rows = (
        await db.execute(
            select(
                User.governorate,
                count_if(User.role == Role.DONOR),
                count_if((User.role == Role.DONOR) & User.is_available.is_(True) & User.is_active.is_(True)),
                count_if(User.role == Role.RECIPIENT),
            ).group_by(User.governorate)
        )
    ).all()
    request_rows = (
        await db.execute(
            select(
                BloodRequest.governorate,
                count_if(active),
                count_if(active & BloodRequest.is_verified.is_(True)),
            ).group_by(BloodRequest.governorate)
        )
    ).all()
    donation_rows = (
        await db.execute(
            select(BloodRequest.governorate, func.count(DonationResponse.id))
            .join(BloodRequest, BloodRequest.id == DonationResponse.blood_request_id)
            .where(DonationResponse.status == DonationStatus.DONATED)
            .group_by(BloodRequest.governorate)
        )
    ).all()
    pending_hc = (
        await db.scalar(
            select(func.count(HealthCheck.id)).where(HealthCheck.status == HealthCheckStatus.PENDING)
        )
        or 0
    )

    data: dict[Governorate, dict[str, int]] = {
        g: {
            "donors": 0,
            "available_donors": 0,
            "recipients": 0,
            "open_requests": 0,
            "verified_open_requests": 0,
            "completed_donations": 0,
        }
        for g in Governorate
    }
    for gov, donors, available, recipients in donor_rows:
        data[gov].update(donors=int(donors), available_donors=int(available), recipients=int(recipients))
    for gov, open_count, verified in request_rows:
        data[gov].update(open_requests=int(open_count), verified_open_requests=int(verified))
    for gov, donated in donation_rows:
        data[gov]["completed_donations"] = int(donated)

    by_gov = [
        GovernorateStats(governorate=g, **{k: v for k, v in d.items() if k != "recipients"})
        for g, d in data.items()
    ]
    by_gov.sort(key=lambda s: (-(s.open_requests + s.donors), s.governorate.value))
    totals = StatsTotals(
        donors=sum(d["donors"] for d in data.values()),
        available_donors=sum(d["available_donors"] for d in data.values()),
        recipients=sum(d["recipients"] for d in data.values()),
        open_requests=sum(d["open_requests"] for d in data.values()),
        verified_open_requests=sum(d["verified_open_requests"] for d in data.values()),
        unverified_open_requests=sum(d["open_requests"] - d["verified_open_requests"] for d in data.values()),
        completed_donations=sum(d["completed_donations"] for d in data.values()),
        pending_health_checks=pending_hc,
    )
    return StatsOut(totals=totals, by_governorate=by_gov)
