from app.constants import Governorate, Role
from app.schemas.common import Schema


class AdminUserUpdate(Schema):
    """Only fields present in the body are applied (see `model_fields_set`).

    Sending `"eligibility_override": null` explicitly returns the user to the automatic 56-day rule.
    """

    role: Role | None = None
    is_active: bool | None = None
    eligibility_override: bool | None = None


class VerifyIn(Schema):
    verified: bool


class GovernorateStats(Schema):
    governorate: Governorate
    donors: int
    available_donors: int
    open_requests: int
    verified_open_requests: int
    completed_donations: int


class StatsTotals(Schema):
    donors: int
    available_donors: int
    recipients: int
    open_requests: int
    verified_open_requests: int
    unverified_open_requests: int
    completed_donations: int
    pending_health_checks: int


class StatsOut(Schema):
    totals: StatsTotals
    by_governorate: list[GovernorateStats]
