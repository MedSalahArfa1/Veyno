"""Test helpers: row factories and auth headers. Imported after conftest has configured the environment."""

from datetime import date, timedelta
from typing import Any

from app.constants import BloodType, Governorate, HealthCheckStatus, Role, Urgency
from app.core.security import create_token, hash_password
from app.models import BloodRequest, HealthCheck, User
from app.models.base import utcnow

PASSWORD = "Password123!"
_PASSWORD_HASH = hash_password(PASSWORD)


class Factory:
    """Creates rows directly in the database, for fast and explicit test setup."""

    def __init__(self, session: Any) -> None:
        self.session = session
        self.counter = 0

    def user(self, role: Role = Role.DONOR, **overrides: Any) -> User:
        self.counter += 1
        fields: dict[str, Any] = dict(
            email=f"user{self.counter}@test.tn",
            username=f"user{self.counter}",
            hashed_password=_PASSWORD_HASH,
            first_name="Test",
            last_name=f"User{self.counter}",
            phone_number="+21620000000",
            role=role,
            governorate=Governorate.TUNIS,
            city="Tunis",
            blood_type=BloodType.O_POS if role == Role.DONOR else None,
            is_available=True,
            is_active=True,
        )
        fields.update(overrides)
        user = User(**fields)
        self.session.add(user)
        self.session.commit()
        return user

    def donor(self, approved: bool = True, **overrides: Any) -> User:
        donor = self.user(Role.DONOR, **overrides)
        if approved:
            self.health_check(donor, HealthCheckStatus.APPROVED)
        return donor

    def health_check(self, donor: User, status: HealthCheckStatus = HealthCheckStatus.PENDING) -> HealthCheck:
        hc = HealthCheck(
            donor_id=donor.id,
            had_recent_illness=False,
            recent_travel=False,
            on_medication=False,
            recent_tattoo_or_piercing=False,
            alcohol_last_24h=False,
            status=status,
            submitted_at=utcnow(),
        )
        self.session.add(hc)
        self.session.commit()
        return hc

    def request(self, requester: User, **overrides: Any) -> BloodRequest:
        fields: dict[str, Any] = dict(
            requester_id=requester.id,
            blood_type_needed=BloodType.A_POS,
            urgency=Urgency.URGENT,
            governorate=Governorate.TUNIS,
            city="Tunis",
            hospital_name="Charles Nicolle Hospital",
            description="Patient needs blood after surgery.",
            units_needed=2,
            units_fulfilled=0,
            is_verified=False,
            created_at=utcnow(),
            expires_at=utcnow() + timedelta(days=2),
        )
        fields.update(overrides)
        req = BloodRequest(**fields)
        self.session.add(req)
        self.session.commit()
        return req


def auth(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_token(user.id, user.role.value, 'access')}"}


def days_ago(n: int) -> date:
    return date.today() - timedelta(days=n)


def future(hours: int = 48) -> str:
    return (utcnow() + timedelta(hours=hours)).isoformat()
