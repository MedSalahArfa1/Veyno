"""Create a hospital_admin account (public registration cannot).

Usage:
  python -m app.scripts.create_admin --email admin@hospital.tn --first-name Hela --last-name Trabelsi \
      --phone +21671000000 --governorate Tunis --city "Bab Saadoun"
The password is asked interactively (or read from the ADMIN_PASSWORD environment variable).
"""

import argparse
import getpass
import os
import sys

from sqlalchemy import func, or_, select

from app.constants import TUNISIAN_GOVERNORATES, Governorate, Role
from app.core.database import get_sync_sessionmaker
from app.core.security import hash_password
from app.models import User


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a Veyno hospital admin")
    parser.add_argument("--email", required=True)
    parser.add_argument("--username")
    parser.add_argument("--first-name", required=True)
    parser.add_argument("--last-name", required=True)
    parser.add_argument("--phone", required=True)
    parser.add_argument("--governorate", required=True, choices=TUNISIAN_GOVERNORATES)
    parser.add_argument("--city", required=True)
    args = parser.parse_args()

    password = os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Password (min 8 characters): ")
    if len(password) < 8:
        sys.exit("Password must be at least 8 characters.")
    email = args.email.lower()
    username = args.username or email.split("@")[0]

    with get_sync_sessionmaker()() as session:
        exists = session.scalar(
            select(User.id).where(
                or_(func.lower(User.email) == email, func.lower(User.username) == username.lower())
            )
        )
        if exists:
            sys.exit("A user with this email or username already exists.")
        session.add(
            User(
                email=email,
                username=username,
                hashed_password=hash_password(password),
                first_name=args.first_name,
                last_name=args.last_name,
                phone_number=args.phone,
                role=Role.HOSPITAL_ADMIN,
                governorate=Governorate(args.governorate),
                city=args.city,
                is_available=False,
                is_active=True,
            )
        )
        session.commit()
    print(f"Hospital admin {email} created.")


if __name__ == "__main__":
    main()
