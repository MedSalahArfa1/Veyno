from datetime import date, datetime
from decimal import Decimal

from pydantic import EmailStr, Field, model_validator

from app.constants import BloodType, Governorate, HealthCheckStatus, Role
from app.schemas.common import Schema


class RegisterIn(Schema):
    email: EmailStr
    username: str = Field(min_length=3, max_length=150, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    phone_number: str = Field(min_length=6, max_length=30)
    role: Role
    governorate: Governorate
    city: str = Field(min_length=1, max_length=120)
    blood_type: BloodType | None = None

    @model_validator(mode="after")
    def check_role_rules(self) -> "RegisterIn":
        if self.role == Role.HOSPITAL_ADMIN:
            raise ValueError("Hospital admin accounts cannot be created through public registration")
        if self.role == Role.DONOR and self.blood_type is None:
            raise ValueError("Blood type is required for donors")
        return self


class UserUpdate(Schema):
    phone_number: str | None = Field(default=None, min_length=6, max_length=30)
    governorate: Governorate | None = None
    city: str | None = Field(default=None, min_length=1, max_length=120)
    is_available: bool | None = None
    latitude: Decimal | None = Field(default=None, ge=-90, le=90)
    longitude: Decimal | None = Field(default=None, ge=-180, le=180)


class UserPublic(Schema):
    id: int
    first_name: str
    last_name: str
    full_name: str
    role: Role
    governorate: Governorate
    city: str
    blood_type: BloodType | None


class UserOut(Schema):
    id: int
    email: str
    username: str
    first_name: str
    last_name: str
    full_name: str
    phone_number: str
    role: Role
    governorate: Governorate
    city: str
    latitude: Decimal | None
    longitude: Decimal | None
    blood_type: BloodType | None
    is_available: bool
    is_active: bool
    last_donation_date: date | None
    eligibility_override: bool | None
    is_eligible: bool
    days_until_eligible: int
    next_eligible_date: date | None
    created_at: datetime
    latest_health_check_status: HealthCheckStatus | None = None
    has_approved_health_check: bool = False
