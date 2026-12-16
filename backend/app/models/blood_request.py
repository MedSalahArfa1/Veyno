from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.constants import ACTIVE_REQUEST_STATUSES, BloodType, Governorate, RequestStatus, Urgency
from app.models.base import Base, TZDateTime, enum_column, utcnow
from app.models.user import User
from app.services.compatibility import compatible_donor_types


class BloodRequest(Base):
    __tablename__ = "blood_requests"
    __table_args__ = (
        Index(
            "ix_blood_requests_listing",
            "status",
            "governorate",
            "blood_type_needed",
            "urgency",
            "is_verified",
        ),
        CheckConstraint("units_needed > 0", name="units_needed_positive"),
        CheckConstraint("units_fulfilled >= 0", name="units_fulfilled_non_negative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    requester_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    blood_type_needed: Mapped[BloodType] = mapped_column(enum_column(BloodType, "blood_type_needed"))
    urgency: Mapped[Urgency] = mapped_column(enum_column(Urgency, "urgency"))
    governorate: Mapped[Governorate] = mapped_column(enum_column(Governorate, "request_governorate"))
    city: Mapped[str] = mapped_column(String(120))
    hospital_name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    units_needed: Mapped[int] = mapped_column(Integer)
    units_fulfilled: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[RequestStatus] = mapped_column(
        enum_column(RequestStatus, "request_status"), default=RequestStatus.OPEN
    )
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    verified_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    verified_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    created_at: Mapped[datetime] = mapped_column(TZDateTime, default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(TZDateTime)

    requester: Mapped[User] = relationship(foreign_keys=[requester_id], lazy="raise")
    verified_by: Mapped[User | None] = relationship(foreign_keys=[verified_by_id], lazy="raise")

    @property
    def compatible_types(self) -> list[BloodType]:
        return compatible_donor_types(self.blood_type_needed)

    @property
    def is_active(self) -> bool:
        return self.status in ACTIVE_REQUEST_STATUSES and self.expires_at > utcnow()

    def recompute_status(self) -> None:
        if self.status in (RequestStatus.CANCELLED, RequestStatus.EXPIRED):
            return
        if self.units_fulfilled >= self.units_needed:
            self.status = RequestStatus.FULFILLED
        elif self.units_fulfilled > 0:
            self.status = RequestStatus.PARTIALLY_FULFILLED
        else:
            self.status = RequestStatus.OPEN
