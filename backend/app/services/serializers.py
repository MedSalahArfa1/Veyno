"""Build response schemas from ORM objects (explicitly, so no lazy loading happens in async code)."""

from app.constants import HealthCheckStatus
from app.models import BloodRequest, DonationResponse, HealthCheck, Notification, User
from app.schemas.blood_request import RequestOut, ResponseSummary
from app.schemas.donation import DonationOut, RequestBrief
from app.schemas.health_check import HealthCheckOut
from app.schemas.notification import NotificationOut
from app.schemas.user import UserOut


def user_out(user: User, latest_hc: HealthCheckStatus | None = None, has_approved: bool = False) -> UserOut:
    out = UserOut.model_validate(user)
    out.latest_health_check_status = latest_hc
    out.has_approved_health_check = has_approved
    return out


def request_out(req: BloodRequest, requester: User, verifier: User | None) -> RequestOut:
    return RequestOut(
        id=req.id,
        requester_id=req.requester_id,
        requester_name=requester.full_name,
        blood_type_needed=req.blood_type_needed,
        compatible_types=req.compatible_types,
        urgency=req.urgency,
        governorate=req.governorate,
        city=req.city,
        hospital_name=req.hospital_name,
        description=req.description,
        units_needed=req.units_needed,
        units_fulfilled=req.units_fulfilled,
        status=req.status,
        is_verified=req.is_verified,
        verified_by_name=verifier.full_name if verifier else None,
        verified_at=req.verified_at,
        created_at=req.created_at,
        expires_at=req.expires_at,
    )


def response_summary(resp: DonationResponse, donor: User, show_phone: bool) -> ResponseSummary:
    return ResponseSummary(
        id=resp.id,
        donor_id=resp.donor_id,
        donor_name=donor.full_name,
        donor_blood_type=donor.blood_type,
        donor_phone=donor.phone_number if show_phone else None,
        status=resp.status,
        created_at=resp.created_at,
        confirmed_at=resp.confirmed_at,
        donated_at=resp.donated_at,
    )


def donation_out(resp: DonationResponse, req: BloodRequest) -> DonationOut:
    return DonationOut(
        id=resp.id,
        donor_id=resp.donor_id,
        blood_request_id=resp.blood_request_id,
        status=resp.status,
        created_at=resp.created_at,
        confirmed_at=resp.confirmed_at,
        donated_at=resp.donated_at,
        request=RequestBrief.model_validate(req),
    )


def health_check_out(hc: HealthCheck, donor: User, reviewer: User | None) -> HealthCheckOut:
    return HealthCheckOut(
        id=hc.id,
        donor_id=hc.donor_id,
        donor_name=donor.full_name,
        donor_blood_type=donor.blood_type.value if donor.blood_type else None,
        submitted_at=hc.submitted_at,
        had_recent_illness=hc.had_recent_illness,
        recent_travel=hc.recent_travel,
        travel_destination=hc.travel_destination,
        on_medication=hc.on_medication,
        medication_details=hc.medication_details,
        recent_tattoo_or_piercing=hc.recent_tattoo_or_piercing,
        alcohol_last_24h=hc.alcohol_last_24h,
        status=hc.status,
        reviewed_by_name=reviewer.full_name if reviewer else None,
        reviewed_at=hc.reviewed_at,
        rejection_reason=hc.rejection_reason,
        notes=hc.notes,
    )


def notification_out(n: Notification) -> NotificationOut:
    return NotificationOut.model_validate(n)


def notification_payload(n: Notification) -> tuple[int, dict]:
    return n.recipient_id, notification_out(n).model_dump(mode="json")
