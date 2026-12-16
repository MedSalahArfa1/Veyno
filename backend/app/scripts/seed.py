"""Load demo data. Idempotent: running it twice changes nothing. `--reset` wipes all data first.

Usage:  python -m app.scripts.seed [--reset]
All demo accounts use the password Demo1234!
"""

import argparse
from datetime import date, timedelta

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.constants import (
    BloodType,
    DonationStatus,
    Governorate,
    HealthCheckStatus,
    RequestStatus,
    Role,
    Urgency,
)
from app.core.database import get_sync_sessionmaker
from app.core.security import hash_password
from app.models import BloodRequest, DonationResponse, HealthCheck, User
from app.models.base import utcnow

DEMO_PASSWORD = "Demo1234!"

ADMIN = dict(
    email="admin@demo.tn",
    username="admin",
    first_name="Hela",
    last_name="Trabelsi",
    phone_number="+21671000001",
    role=Role.HOSPITAL_ADMIN,
    governorate=Governorate.TUNIS,
    city="Bab Saadoun",
)
RECIPIENTS = [
    dict(
        email="recipient1@demo.tn",
        username="recipient1",
        first_name="Salma",
        last_name="Ben Ali",
        phone_number="+21674000001",
        governorate=Governorate.SFAX,
        city="Sfax city",
    ),
    dict(
        email="recipient2@demo.tn",
        username="recipient2",
        first_name="Mehdi",
        last_name="Gharbi",
        phone_number="+21673000002",
        governorate=Governorate.SOUSSE,
        city="Hammam Sousse",
    ),
]
# (key, first, last, governorate, city, blood type, health check, days since donation, available)
DONORS = [
    (
        "donor1",
        "Yassine",
        "Mansouri",
        Governorate.TUNIS,
        "El Menzah",
        BloodType.O_POS,
        "approved",
        None,
        True,
    ),
    ("donor2", "Amira", "Sassi", Governorate.TUNIS, "La Marsa", BloodType.A_POS, "pending", None, True),
    ("donor3", "Karim", "Haddad", Governorate.TUNIS, "Bardo", BloodType.O_NEG, "rejected", None, True),
    ("donor4", "Nour", "Ayari", Governorate.TUNIS, "Lafayette", BloodType.A_NEG, "approved", 20, True),
    ("donor5", "Fares", "Jlassi", Governorate.ARIANA, "Ennasr", BloodType.B_POS, "approved", None, False),
    ("donor6", "Rania", "Bouzid", Governorate.ARIANA, "Ariana city", BloodType.AB_POS, "approved", 90, True),
    ("donor7", "Omar", "Chaabane", Governorate.SFAX, "Sakiet Ezzit", BloodType.O_NEG, "approved", None, True),
    ("donor8", "Ines", "Karray", Governorate.SFAX, "Sfax city", BloodType.B_NEG, "approved", 120, True),
    ("donor9", "Walid", "Dridi", Governorate.SOUSSE, "Sahloul", BloodType.B_POS, "approved", None, True),
    ("donor10", "Leila", "Hammami", Governorate.SOUSSE, "Khezama", BloodType.O_POS, None, None, True),
]


def get_or_create_user(session: Session, **fields: object) -> User:
    user = session.scalar(select(User).where(User.email == fields["email"]))
    if user is None:
        user = User(hashed_password=hash_password(DEMO_PASSWORD), is_active=True, **fields)
        session.add(user)
        session.flush()
    return user


def seed(session: Session) -> list[tuple[str, str, str]]:
    accounts: list[tuple[str, str, str]] = []
    admin = get_or_create_user(session, **ADMIN, is_available=False)
    accounts.append((admin.email, "hospital_admin", "Charles Nicolle Hospital admin"))

    recipients = [
        get_or_create_user(session, **r, role=Role.RECIPIENT, is_available=False) for r in RECIPIENTS
    ]
    for r in recipients:
        accounts.append((r.email, "recipient", f"{r.full_name}, {r.governorate.value}"))

    today = date.today()
    donors: dict[str, User] = {}
    for key, first, last, gov, city, bt, hc_status, days_ago, available in DONORS:
        donor = get_or_create_user(
            session,
            email=f"{key}@demo.tn",
            username=key,
            first_name=first,
            last_name=last,
            phone_number=f"+2162{len(donors):07d}",
            role=Role.DONOR,
            governorate=gov,
            city=city,
            blood_type=bt,
            is_available=available,
            last_donation_date=today - timedelta(days=days_ago) if days_ago else None,
        )
        donors[key] = donor
        if (
            hc_status
            and session.scalar(select(HealthCheck.id).where(HealthCheck.donor_id == donor.id)) is None
        ):
            status = HealthCheckStatus(hc_status)
            session.add(
                HealthCheck(
                    donor_id=donor.id,
                    had_recent_illness=False,
                    recent_travel=False,
                    on_medication=False,
                    recent_tattoo_or_piercing=status == HealthCheckStatus.REJECTED,
                    alcohol_last_24h=False,
                    status=status,
                    submitted_at=utcnow() - timedelta(days=10),
                    reviewed_by_id=None if status == HealthCheckStatus.PENDING else admin.id,
                    reviewed_at=None if status == HealthCheckStatus.PENDING else utcnow() - timedelta(days=9),
                    rejection_reason="Recent tattoo (less than 4 months ago)"
                    if status == HealthCheckStatus.REJECTED
                    else None,
                )
            )
        note = {
            "approved": "eligible, approved health check",
            "pending": "health check pending",
            "rejected": "health check rejected",
            None: "no health check yet",
        }[hc_status]
        if days_ago and days_ago < 56:
            note = f"donated {days_ago} days ago (not eligible)"
        if not available:
            note = "not available"
        accounts.append((donor.email, f"donor {bt.value}", f"{first} {last}, {gov.value}: {note}"))

    if session.scalar(select(BloodRequest.id).limit(1)) is None:
        now = utcnow()
        s1, s2 = recipients
        requests = [
            # (requester, type, urgency, governorate, city, hospital, units, hours, verified by admin)
            (
                admin,
                BloodType.A_POS,
                Urgency.CRITICAL,
                Governorate.TUNIS,
                "Bab Saadoun",
                "Charles Nicolle Hospital",
                3,
                9,
                True,
            ),
            (
                admin,
                BloodType.O_POS,
                Urgency.URGENT,
                Governorate.TUNIS,
                "Jebel Lahmar",
                "La Rabta Hospital",
                2,
                48,
                True,
            ),
            (
                s1,
                BloodType.O_NEG,
                Urgency.CRITICAL,
                Governorate.SFAX,
                "Sfax city",
                "Habib Bourguiba University Hospital",
                4,
                14,
                True,
            ),
            (
                s2,
                BloodType.B_POS,
                Urgency.URGENT,
                Governorate.SOUSSE,
                "Hammam Sousse",
                "Sahloul University Hospital",
                2,
                72,
                True,
            ),
            (
                s1,
                BloodType.AB_POS,
                Urgency.STANDARD,
                Governorate.SFAX,
                "Sfax city",
                "Hedi Chaker University Hospital",
                1,
                120,
                False,
            ),
            (
                s2,
                BloodType.B_NEG,
                Urgency.STANDARD,
                Governorate.SOUSSE,
                "Sousse city",
                "Farhat Hached University Hospital",
                2,
                144,
                False,
            ),
        ]
        created = []
        for requester, bt, urgency, gov, city, hospital, units, hours, verified in requests:
            req = BloodRequest(
                requester_id=requester.id,
                blood_type_needed=bt,
                urgency=urgency,
                governorate=gov,
                city=city,
                hospital_name=hospital,
                units_needed=units,
                units_fulfilled=0,
                status=RequestStatus.OPEN,
                description=(
                    f"Patient needs {bt.value} blood. Go to the blood bank of {hospital} and mention "
                    "this request. Bring your national ID card."
                ),
                is_verified=verified,
                verified_by_id=admin.id if verified else None,
                verified_at=now if verified else None,
                created_at=now - timedelta(hours=2),
                expires_at=now + timedelta(hours=hours),
            )
            session.add(req)
            created.append(req)
        session.flush()
        # One response already in progress, so the owner flow can be demonstrated immediately.
        session.add(
            DonationResponse(
                donor_id=donors["donor1"].id,
                blood_request_id=created[0].id,
                status=DonationStatus.PENDING,
                created_at=now - timedelta(hours=1),
            )
        )
    session.commit()
    return accounts


def reset(session: Session) -> None:
    session.execute(
        text(
            "TRUNCATE notifications, donation_responses, health_checks, blood_requests, users "
            "RESTART IDENTITY CASCADE"
        )
    )
    session.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="Load Veyno demo data")
    parser.add_argument("--reset", action="store_true", help="delete all data before seeding")
    args = parser.parse_args()
    with get_sync_sessionmaker()() as session:
        if args.reset:
            reset(session)
            print("All data deleted.")
        accounts = seed(session)
    width = max(len(a[0]) for a in accounts)
    print(f"\nDemo accounts (password for all: {DEMO_PASSWORD})\n")
    print(f"{'Email'.ljust(width)}  {'Role'.ljust(14)}  Notes")
    print(f"{'-' * width}  {'-' * 14}  {'-' * 40}")
    for email, role, note in accounts:
        print(f"{email.ljust(width)}  {role.ljust(14)}  {note}")


if __name__ == "__main__":
    main()
