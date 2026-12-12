from datetime import date, timedelta

from app.services.eligibility import days_until_eligible, is_eligible, next_eligible_date

TODAY = date(2026, 10, 16)


def ago(days: int) -> date:
    return TODAY - timedelta(days=days)


def test_never_donated_is_eligible() -> None:
    assert is_eligible(None, None, on=TODAY)
    assert days_until_eligible(None, None, on=TODAY) == 0
    assert next_eligible_date(None) is None


def test_55_days_is_not_eligible() -> None:
    assert not is_eligible(ago(55), None, on=TODAY)
    assert days_until_eligible(ago(55), None, on=TODAY) == 1


def test_56_days_is_eligible() -> None:
    assert is_eligible(ago(56), None, on=TODAY)
    assert days_until_eligible(ago(56), None, on=TODAY) == 0
    assert next_eligible_date(ago(56)) == TODAY


def test_override_true_wins() -> None:
    assert is_eligible(ago(3), True, on=TODAY)
    assert days_until_eligible(ago(3), True, on=TODAY) == 0


def test_override_false_wins() -> None:
    assert not is_eligible(None, False, on=TODAY)
    assert days_until_eligible(ago(200), False, on=TODAY) == -1
