from datetime import datetime

from pydantic import Field

from app.constants import BloodType, DonationStatus, Governorate, RequestStatus, Urgency
from app.schemas.common import Schema


class RequestCreate(Schema):
    blood_type_needed: BloodType
    urgency: Urgency
    governorate: Governorate
    city: str = Field(min_length=1, max_length=120)
    hospital_name: str = Field(min_length=2, max_length=200)
    description: str = Field(min_length=10, max_length=2000)
    units_needed: int = Field(ge=1, le=50)
    expires_at: datetime


class RequestUpdate(Schema):
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    units_needed: int | None = Field(default=None, ge=1, le=50)
    expires_at: datetime | None = None


class RequestOut(Schema):
    id: int
    requester_id: int
    requester_name: str
    blood_type_needed: BloodType
    compatible_types: list[BloodType]
    urgency: Urgency
    governorate: Governorate
    city: str
    hospital_name: str
    description: str
    units_needed: int
    units_fulfilled: int
    status: RequestStatus
    is_verified: bool
    verified_by_name: str | None
    verified_at: datetime | None
    created_at: datetime
    expires_at: datetime


class ResponseSummary(Schema):
    id: int
    donor_id: int
    donor_name: str
    donor_blood_type: BloodType | None
    donor_phone: str | None
    status: DonationStatus
    created_at: datetime
    confirmed_at: datetime | None
    donated_at: datetime | None


class RequestDetail(RequestOut):
    is_owner: bool
    can_respond: bool
    cannot_respond_reason: str | None
    my_response: ResponseSummary | None
    responses: list[ResponseSummary] | None
