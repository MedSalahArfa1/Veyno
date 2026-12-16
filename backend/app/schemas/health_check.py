from datetime import datetime

from pydantic import Field, model_validator

from app.constants import HealthCheckStatus
from app.schemas.common import Schema


class HealthCheckCreate(Schema):
    had_recent_illness: bool
    recent_travel: bool
    travel_destination: str | None = Field(default=None, max_length=255)
    on_medication: bool
    medication_details: str | None = Field(default=None, max_length=255)
    recent_tattoo_or_piercing: bool
    alcohol_last_24h: bool
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def check_conditional_fields(self) -> "HealthCheckCreate":
        if self.recent_travel and not (self.travel_destination or "").strip():
            raise ValueError("Travel destination is required when you have travelled recently")
        if self.on_medication and not (self.medication_details or "").strip():
            raise ValueError("Medication details are required when you take medication")
        if not self.recent_travel:
            self.travel_destination = None
        if not self.on_medication:
            self.medication_details = None
        return self


class HealthCheckReview(Schema):
    approved: bool
    rejection_reason: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def reason_when_rejected(self) -> "HealthCheckReview":
        if not self.approved and not (self.rejection_reason or "").strip():
            raise ValueError("A rejection reason is required when rejecting a health check")
        return self


class HealthCheckOut(Schema):
    id: int
    donor_id: int
    donor_name: str
    donor_blood_type: str | None
    submitted_at: datetime
    had_recent_illness: bool
    recent_travel: bool
    travel_destination: str | None
    on_medication: bool
    medication_details: str | None
    recent_tattoo_or_piercing: bool
    alcohol_last_24h: bool
    status: HealthCheckStatus
    reviewed_by_name: str | None
    reviewed_at: datetime | None
    rejection_reason: str | None
    notes: str | None
