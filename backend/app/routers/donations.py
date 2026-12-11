from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.constants import DonationStatus, NotificationType
from app.core.deps import CurrentUser, DbSession, DonorUser
from app.models import BloodRequest, DonationResponse
from app.schemas.common import Page, PageParams, page_params
from app.schemas.donation import DonationAction, DonationOut
from app.services import notification_service
from app.services.donation_service import apply_action, check_can_respond
from app.services.serializers import donation_out

router = APIRouter(prefix="/donations", tags=["donations"])


@router.post("/respond/{request_id}", response_model=DonationOut, status_code=status.HTTP_201_CREATED)
async def respond(request_id: int, donor: DonorUser, db: DbSession) -> DonationOut:
    req = await db.get(BloodRequest, request_id)
    if req is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Blood request not found")
    check = await check_can_respond(db, donor, req)
    if not check.allowed:
        if check.missing_health_check_only:
            notification = notification_service.add_notification(
                db,
                donor.id,
                NotificationType.HEALTH_CHECK_REQUIRED,
                "Health check required",
                "Submit a health check and wait for approval before responding to blood requests.",
                req.id,
            )
            await db.commit()
            await notification_service.publish([notification])
        raise HTTPException(check.status_code, check.reason)

    response = DonationResponse(donor_id=donor.id, blood_request_id=req.id, status=DonationStatus.PENDING)
    db.add(response)
    notification = notification_service.add_notification(
        db,
        req.requester_id,
        NotificationType.DONOR_RESPONDED,
        f"A donor responded to your {req.blood_type_needed.value} request",
        f"{donor.full_name} ({donor.blood_type.value if donor.blood_type else '?'}) can donate at "
        f"{req.hospital_name}. Confirm the donor from the request page.",
        req.id,
    )
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "You have already responded to this request") from exc
    await notification_service.publish([notification])
    return donation_out(response, req)


@router.get("/my", response_model=Page[DonationOut])
async def my_donations(
    donor: DonorUser, db: DbSession, pagination: Annotated[PageParams, Depends(page_params)]
) -> Page[DonationOut]:
    total = (
        await db.scalar(select(func.count(DonationResponse.id)).where(DonationResponse.donor_id == donor.id))
        or 0
    )
    rows = (
        await db.execute(
            select(DonationResponse, BloodRequest)
            .join(BloodRequest, BloodRequest.id == DonationResponse.blood_request_id)
            .where(DonationResponse.donor_id == donor.id)
            .order_by(DonationResponse.created_at.desc())
            .offset(pagination.offset)
            .limit(pagination.size)
        )
    ).all()
    return Page.build([donation_out(r, q) for r, q in rows], total, pagination.page, pagination.size)


@router.patch("/{response_id}/status", response_model=DonationOut)
async def update_status(
    response_id: int, body: DonationAction, user: CurrentUser, db: DbSession
) -> DonationOut:
    resp, req, notifications = await apply_action(db, user, response_id, body.action)
    await db.commit()
    await notification_service.publish(notifications)
    return donation_out(resp, req)
