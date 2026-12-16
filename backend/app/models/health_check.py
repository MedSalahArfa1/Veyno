from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.constants import HealthCheckStatus
from app.models.base import Base, TZDateTime, enum_column, utcnow
from app.models.user import User


class HealthCheck(Base):
    __tablename__ = "health_checks"

    id: Mapped[int] = mapped_column(primary_key=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    submitted_at: Mapped[datetime] = mapped_column(TZDateTime, default=utcnow)
    had_recent_illness: Mapped[bool] = mapped_column(Boolean)
    recent_travel: Mapped[bool] = mapped_column(Boolean)
    travel_destination: Mapped[str | None] = mapped_column(String(255))
    on_medication: Mapped[bool] = mapped_column(Boolean)
    medication_details: Mapped[str | None] = mapped_column(String(255))
    recent_tattoo_or_piercing: Mapped[bool] = mapped_column(Boolean)
    alcohol_last_24h: Mapped[bool] = mapped_column(Boolean)
    status: Mapped[HealthCheckStatus] = mapped_column(
        enum_column(HealthCheckStatus, "health_check_status"), default=HealthCheckStatus.PENDING, index=True
    )
    reviewed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    rejection_reason: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)

    donor: Mapped[User] = relationship(foreign_keys=[donor_id], lazy="raise")
    reviewed_by: Mapped[User | None] = relationship(foreign_keys=[reviewed_by_id], lazy="raise")
