from datetime import datetime
from typing import Literal

from app.constants import BloodType, DonationStatus, Governorate, RequestStatus, Urgency
from app.schemas.common import Schema


class DonationAction(Schema):
    action: Literal["confirm", "mark_donated", "cancel"]


class RequestBrief(Schema):
    id: int
    blood_type_needed: BloodType
    urgency: Urgency
    hospital_name: str
    governorate: Governorate
    city: str
    status: RequestStatus
    is_verified: bool
    expires_at: datetime


class DonationOut(Schema):
    id: int
    donor_id: int
    blood_request_id: int
    status: DonationStatus
    created_at: datetime
    confirmed_at: datetime | None
    donated_at: datetime | None
    request: RequestBrief
