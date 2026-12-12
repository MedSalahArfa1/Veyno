import pytest

from app.constants import BloodType
from app.services.compatibility import (
    COMPATIBLE_DONORS,
    can_donate_to,
    compatible_donor_types,
    recipients_for_donor,
)

EXPECTED = {
    "A+": {"A+", "A-", "O+", "O-"},
    "A-": {"A-", "O-"},
    "B+": {"B+", "B-", "O+", "O-"},
    "B-": {"B-", "O-"},
    "AB+": {"A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"},
    "AB-": {"A-", "B-", "AB-", "O-"},
    "O+": {"O+", "O-"},
    "O-": {"O-"},
}


@pytest.mark.parametrize("needed", list(EXPECTED))
def test_matrix_for_every_type(needed: str) -> None:
    assert set(COMPATIBLE_DONORS[needed]) == EXPECTED[needed]
    assert {t.value for t in compatible_donor_types(needed)} == EXPECTED[needed]


def test_universal_donor_and_recipient() -> None:
    assert all(can_donate_to(BloodType.O_NEG, t) for t in BloodType)
    assert {t.value for t in compatible_donor_types(BloodType.AB_POS)} == {t.value for t in BloodType}


def test_incompatible_pairs() -> None:
    assert not can_donate_to("A+", "O+")
    assert not can_donate_to("B-", "A-")
    assert not can_donate_to("AB+", "AB-")


def test_recipients_for_donor_is_inverse() -> None:
    assert {t.value for t in recipients_for_donor("O+")} == {"O+", "A+", "B+", "AB+"}
    assert {t.value for t in recipients_for_donor("AB-")} == {"AB-", "AB+"}
