"""Import every model so Alembic autogenerate and relationship resolution see them all."""

from app.models.base import Base
from app.models.blood_request import BloodRequest
from app.models.donation import DonationResponse
from app.models.health_check import HealthCheck
from app.models.notification import Notification
from app.models.user import User

__all__ = ["Base", "BloodRequest", "DonationResponse", "HealthCheck", "Notification", "User"]
