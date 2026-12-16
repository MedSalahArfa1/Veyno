from datetime import datetime

from sqlalchemy import ForeignKey, Index, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.constants import DonationStatus
from app.models.base import Base, TZDateTime, enum_column, utcnow
from app.models.blood_request import BloodRequest
from app.models.user import User


class DonationResponse(Base):
    __tablename__ = "donation_responses"
    __table_args__ = (
        # One non-cancelled response per donor and request.
        Index(
            "uq_donation_responses_active",
            "donor_id",
            "blood_request_id",
            unique=True,
            postgresql_where=text("status <> 'cancelled'"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    blood_request_id: Mapped[int] = mapped_column(
        ForeignKey("blood_requests.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[DonationStatus] = mapped_column(
        enum_column(DonationStatus, "donation_status"), default=DonationStatus.PENDING
    )
    created_at: Mapped[datetime] = mapped_column(TZDateTime, default=utcnow)
    confirmed_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    donated_at: Mapped[datetime | None] = mapped_column(TZDateTime)

    donor: Mapped[User] = relationship(lazy="raise")
    blood_request: Mapped[BloodRequest] = relationship(lazy="raise")
