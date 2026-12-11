from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.constants import ACTIVE_REQUEST_STATUSES, BloodType, Governorate, RequestStatus, Role, Urgency
from app.core.deps import CurrentUser, DbSession, RequesterUser
from app.models import BloodRequest, DonationResponse, User
from app.models.base import utcnow
from app.schemas.blood_request import RequestCreate, RequestDetail, RequestOut, RequestUpdate
from app.schemas.common import Page, PageParams, page_params
from app.services import notification_service
from app.services.compatibility import recipients_for_donor
from app.services.donation_service import active_response, check_can_respond
from app.services.serializers import request_out, response_summary

router = APIRouter(prefix="/requests", tags=["blood requests"])

Requester = aliased(User)
Verifier = aliased(User)

URGENCY_ORDER = case(
    (BloodRequest.urgency == Urgency.CRITICAL, 0),
    (BloodRequest.urgency == Urgency.URGENT, 1),
    else_=2,
)


def with_people(stmt):  # type: ignore[no-untyped-def]
    return stmt.join(Requester, Requester.id == BloodRequest.requester_id).outerjoin(
        Verifier, Verifier.id == BloodRequest.verified_by_id
    )


async def load_request(db: AsyncSession, request_id: int) -> tuple[BloodRequest, User, User | None]:
    row = (
        await db.execute(
            with_people(select(BloodRequest, Requester, Verifier)).where(BloodRequest.id == request_id)
        )
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Blood request not found")
    return row[0], row[1], row[2]


def ensure_owner(req: BloodRequest, user: User) -> None:
    if req.requester_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the owner of this request can change it")


@router.get("", response_model=Page[RequestOut])
async def list_requests(
    db: DbSession,
    user: CurrentUser,
    pagination: Annotated[PageParams, Depends(page_params)],
    governorate: Governorate | None = None,
    blood_type: BloodType | None = None,
    urgency: Urgency | None = None,
    compatible_with_me: bool = False,
    verified_only: bool = False,
) -> Page[RequestOut]:
    filters = [BloodRequest.status.in_(ACTIVE_REQUEST_STATUSES), BloodRequest.expires_at > utcnow()]
    if governorate:
        filters.append(BloodRequest.governorate == governorate)
    if blood_type:
        filters.append(BloodRequest.blood_type_needed == blood_type)
    if urgency:
        filters.append(BloodRequest.urgency == urgency)
    if verified_only:
        filters.append(BloodRequest.is_verified.is_(True))
    if compatible_with_me:
        if user.role != Role.DONOR or user.blood_type is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only donors can filter by compatibility")
        filters.append(BloodRequest.blood_type_needed.in_(recipients_for_donor(user.blood_type)))

    total = await db.scalar(select(func.count(BloodRequest.id)).where(*filters)) or 0
    rows = (
        await db.execute(
            with_people(select(BloodRequest, Requester, Verifier))
            .where(*filters)
            .order_by(URGENCY_ORDER, BloodRequest.is_verified.desc(), BloodRequest.created_at.desc())
            .offset(pagination.offset)
            .limit(pagination.size)
        )
    ).all()
    items = [request_out(r, req_user, ver) for r, req_user, ver in rows]
    return Page.build(items, total, pagination.page, pagination.size)


@router.post("", response_model=RequestOut, status_code=status.HTTP_201_CREATED)
async def create_request(data: RequestCreate, user: RequesterUser, db: DbSession) -> RequestOut:
    expires_at = (
        data.expires_at if data.expires_at.tzinfo else data.expires_at.replace(tzinfo=utcnow().tzinfo)
    )
    now = utcnow()
    if expires_at <= now + timedelta(minutes=5):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The expiry date must be in the future")
    if expires_at > now + timedelta(days=60):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The expiry date cannot be more than 60 days away")
    is_admin = user.role == Role.HOSPITAL_ADMIN
    req = BloodRequest(
        requester_id=user.id,
        blood_type_needed=data.blood_type_needed,
        urgency=data.urgency,
        governorate=data.governorate,
        city=data.city.strip(),
        hospital_name=data.hospital_name.strip(),
        description=data.description.strip(),
        units_needed=data.units_needed,
        units_fulfilled=0,
        status=RequestStatus.OPEN,
        is_verified=is_admin,
        verified_by_id=user.id if is_admin else None,
        verified_at=now if is_admin else None,
        expires_at=expires_at,
        created_at=now,
    )
    db.add(req)
    await db.flush()
    notifications = await notification_service.notify_matching_donors(db, req)
    await db.commit()
    await notification_service.publish(notifications)
    return request_out(req, user, user if is_admin else None)


@router.get("/my", response_model=Page[RequestOut])
async def my_requests(
    db: DbSession,
    user: CurrentUser,
    pagination: Annotated[PageParams, Depends(page_params)],
    status_filter: Annotated[RequestStatus | None, Query(alias="status")] = None,
) -> Page[RequestOut]:
    filters = [BloodRequest.requester_id == user.id]
    if status_filter:
        filters.append(BloodRequest.status == status_filter)
    total = await db.scalar(select(func.count(BloodRequest.id)).where(*filters)) or 0
    rows = (
        await db.execute(
            with_people(select(BloodRequest, Requester, Verifier))
            .where(*filters)
            .order_by(BloodRequest.created_at.desc())
            .offset(pagination.offset)
            .limit(pagination.size)
        )
    ).all()
    return Page.build([request_out(*row) for row in rows], total, pagination.page, pagination.size)


@router.get("/{request_id}", response_model=RequestDetail)
async def get_request(request_id: int, user: CurrentUser, db: DbSession) -> RequestDetail:
    req, requester, verifier = await load_request(db, request_id)
    is_owner = req.requester_id == user.id
    base = request_out(req, requester, verifier).model_dump()

    responses = None
    if is_owner or user.role == Role.HOSPITAL_ADMIN:
        rows = (
            await db.execute(
                select(DonationResponse, User)
                .join(User, User.id == DonationResponse.donor_id)
                .where(DonationResponse.blood_request_id == req.id)
                .order_by(DonationResponse.created_at)
            )
        ).all()
        responses = [response_summary(resp, donor, show_phone=True) for resp, donor in rows]

    my_response = None
    can_respond, reason = False, None
    if user.role == Role.DONOR:
        mine = await active_response(db, user.id, req.id)
        if mine is not None:
            my_response = response_summary(mine, user, show_phone=False)
        check = await check_can_respond(db, user, req)
        can_respond, reason = check.allowed, check.reason
    elif not is_owner:
        reason = "Only donors can respond to blood requests"

    return RequestDetail(
        **base,
        is_owner=is_owner,
        can_respond=can_respond,
        cannot_respond_reason=reason,
        my_response=my_response,
        responses=responses,
    )


@router.patch("/{request_id}", response_model=RequestOut)
async def update_request(
    request_id: int, data: RequestUpdate, user: CurrentUser, db: DbSession
) -> RequestOut:
    req, requester, verifier = await load_request(db, request_id)
    ensure_owner(req, user)
    if req.status not in ACTIVE_REQUEST_STATUSES:
        raise HTTPException(status.HTTP_409_CONFLICT, f"A {req.status.value} request cannot be edited")
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if not changes:
        return request_out(req, requester, verifier)
    if "units_needed" in changes and changes["units_needed"] < req.units_fulfilled:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Units needed cannot be lower than units already collected ({req.units_fulfilled})",
        )
    if "expires_at" in changes:
        exp = changes["expires_at"]
        exp = exp if exp.tzinfo else exp.replace(tzinfo=utcnow().tzinfo)
        if exp <= utcnow():
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "The expiry date must be in the future")
        changes["expires_at"] = exp
    for field, value in changes.items():
        setattr(req, field, value.strip() if isinstance(value, str) else value)
    req.recompute_status()
    if user.role != Role.HOSPITAL_ADMIN and req.is_verified:
        # The content a hospital verified has changed: verification must be given again.
        req.is_verified = False
        req.verified_by_id = None
        req.verified_at = None
        verifier = None
    await db.commit()
    return request_out(req, requester, verifier)


@router.delete("/{request_id}", response_model=RequestOut)
async def cancel_request(request_id: int, user: CurrentUser, db: DbSession) -> RequestOut:
    req, requester, verifier = await load_request(db, request_id)
    ensure_owner(req, user)
    if req.status not in ACTIVE_REQUEST_STATUSES:
        raise HTTPException(status.HTTP_409_CONFLICT, f"A {req.status.value} request cannot be cancelled")
    req.status = RequestStatus.CANCELLED
    await db.commit()
    return request_out(req, requester, verifier)
