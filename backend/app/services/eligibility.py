"""56-day donation interval rule, with an optional admin override."""

from datetime import date, timedelta

from sqlalchemy import ColumnElement, and_, or_

from app.constants import DONATION_INTERVAL_DAYS


def today() -> date:
    return date.today()


def next_eligible_date(last_donation_date: date | None) -> date | None:
    if last_donation_date is None:
        return None
    return last_donation_date + timedelta(days=DONATION_INTERVAL_DAYS)


def is_eligible(last_donation_date: date | None, override: bool | None, on: date | None = None) -> bool:
    if override is not None:
        return override
    if last_donation_date is None:
        return True
    return ((on or today()) - last_donation_date).days >= DONATION_INTERVAL_DAYS


def days_until_eligible(
    last_donation_date: date | None, override: bool | None, on: date | None = None
) -> int:
    """0 when eligible now. When an admin forced 'not eligible', returns -1 (no automatic date)."""
    if override is True:
        return 0
    if override is False:
        return -1
    if last_donation_date is None:
        return 0
    remaining = DONATION_INTERVAL_DAYS - ((on or today()) - last_donation_date).days
    return max(remaining, 0)


def eligible_clause(user_model: type, on: date | None = None) -> ColumnElement[bool]:
    """SQL version of `is_eligible`, for filtering donors in queries."""
    cutoff = (on or today()) - timedelta(days=DONATION_INTERVAL_DAYS)
    return or_(
        user_model.eligibility_override.is_(True),
        and_(
            user_model.eligibility_override.is_(None),
            or_(user_model.last_donation_date.is_(None), user_model.last_donation_date <= cutoff),
        ),
    )
