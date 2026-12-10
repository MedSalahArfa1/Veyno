from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, Date, Index, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import BloodType, Governorate, Role
from app.models.base import Base, TZDateTime, enum_column, utcnow
from app.services import eligibility


class User(Base):
    __tablename__ = "users"
    __table_args__ = (Index("ix_users_matching", "governorate", "blood_type", "is_available"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    username: Mapped[str] = mapped_column(String(150), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    phone_number: Mapped[str] = mapped_column(String(30))
    role: Mapped[Role] = mapped_column(enum_column(Role, "role"))
    governorate: Mapped[Governorate] = mapped_column(enum_column(Governorate, "governorate"))
    city: Mapped[str] = mapped_column(String(120))
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    blood_type: Mapped[BloodType | None] = mapped_column(enum_column(BloodType, "blood_type"))
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_donation_date: Mapped[date | None] = mapped_column(Date)
    eligibility_override: Mapped[bool | None] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(TZDateTime, default=utcnow)

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def is_eligible(self) -> bool:
        return eligibility.is_eligible(self.last_donation_date, self.eligibility_override)

    @property
    def days_until_eligible(self) -> int:
        return eligibility.days_until_eligible(self.last_donation_date, self.eligibility_override)

    @property
    def next_eligible_date(self) -> date | None:
        return eligibility.next_eligible_date(self.last_donation_date)
