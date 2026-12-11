"""ABO/Rh red cell compatibility: which donor types a patient of a given type can receive."""

from app.constants import BloodType

COMPATIBLE_DONORS: dict[str, list[str]] = {
    "A+": ["A+", "A-", "O+", "O-"],
    "A-": ["A-", "O-"],
    "B+": ["B+", "B-", "O+", "O-"],
    "B-": ["B-", "O-"],
    "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    "AB-": ["A-", "B-", "AB-", "O-"],
    "O+": ["O+", "O-"],
    "O-": ["O-"],
}


def compatible_donor_types(needed: BloodType | str) -> list[BloodType]:
    return [BloodType(t) for t in COMPATIBLE_DONORS[str(needed)]]


def can_donate_to(donor: BloodType | str, needed: BloodType | str) -> bool:
    return str(donor) in COMPATIBLE_DONORS[str(needed)]


def recipients_for_donor(donor: BloodType | str) -> list[BloodType]:
    """Blood types a donor of this type can give to."""
    return [BloodType(needed) for needed, donors in COMPATIBLE_DONORS.items() if str(donor) in donors]
