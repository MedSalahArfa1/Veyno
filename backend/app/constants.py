"""Domain constants and enumerations shared across the backend."""

from enum import StrEnum

DONATION_INTERVAL_DAYS = 56


class Role(StrEnum):
    DONOR = "donor"
    RECIPIENT = "recipient"
    HOSPITAL_ADMIN = "hospital_admin"


class BloodType(StrEnum):
    A_POS = "A+"
    A_NEG = "A-"
    B_POS = "B+"
    B_NEG = "B-"
    AB_POS = "AB+"
    AB_NEG = "AB-"
    O_POS = "O+"
    O_NEG = "O-"


class Urgency(StrEnum):
    CRITICAL = "critical"
    URGENT = "urgent"
    STANDARD = "standard"


class RequestStatus(StrEnum):
    OPEN = "open"
    PARTIALLY_FULFILLED = "partially_fulfilled"
    FULFILLED = "fulfilled"
    CANCELLED = "cancelled"
    EXPIRED = "expired"


ACTIVE_REQUEST_STATUSES = (RequestStatus.OPEN, RequestStatus.PARTIALLY_FULFILLED)


class DonationStatus(StrEnum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    DONATED = "donated"
    CANCELLED = "cancelled"


class HealthCheckStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class NotificationType(StrEnum):
    NEW_REQUEST = "new_request"
    DONOR_RESPONDED = "donor_responded"
    DONOR_CONFIRMED = "donor_confirmed"
    REQUEST_FULFILLED = "request_fulfilled"
    HEALTH_CHECK_REQUIRED = "health_check_required"
    HEALTH_CHECK_REVIEWED = "health_check_reviewed"
    ELIGIBILITY_RESTORED = "eligibility_restored"
    REQUEST_VERIFIED = "request_verified"


class Governorate(StrEnum):
    ARIANA = "Ariana"
    BEJA = "Beja"
    BEN_AROUS = "Ben Arous"
    BIZERTE = "Bizerte"
    GABES = "Gabes"
    GAFSA = "Gafsa"
    JENDOUBA = "Jendouba"
    KAIROUAN = "Kairouan"
    KASSERINE = "Kasserine"
    KEBILI = "Kebili"
    KEF = "Kef"
    MAHDIA = "Mahdia"
    MANOUBA = "Manouba"
    MEDENINE = "Medenine"
    MONASTIR = "Monastir"
    NABEUL = "Nabeul"
    SFAX = "Sfax"
    SIDI_BOUZID = "Sidi Bouzid"
    SILIANA = "Siliana"
    SOUSSE = "Sousse"
    TATAOUINE = "Tataouine"
    TOZEUR = "Tozeur"
    TUNIS = "Tunis"
    ZAGHOUAN = "Zaghouan"


TUNISIAN_GOVERNORATES: list[str] = [g.value for g in Governorate]
