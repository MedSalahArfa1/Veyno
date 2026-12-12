from datetime import UTC, datetime, timedelta

import jwt
from helpers import PASSWORD, auth

from app.constants import Role
from app.core.config import settings

REGISTER = {
    "email": "Amira@Example.tn",
    "username": "amira",
    "password": "Secret123!",
    "first_name": "Amira",
    "last_name": "Sassi",
    "phone_number": "+21620111222",
    "role": "donor",
    "governorate": "Ariana",
    "city": "Ennasr",
    "blood_type": "B+",
}


async def test_register_donor_and_login(client) -> None:
    r = await client.post("/api/auth/register", json=REGISTER)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["email"] == "amira@example.tn"
    assert body["role"] == "donor" and body["blood_type"] == "B+"
    assert body["is_eligible"] is True
    assert "hashed_password" not in body

    r = await client.post("/api/auth/login", json={"email": "amira@example.tn", "password": "Secret123!"})
    assert r.status_code == 200
    assert r.json()["access"]
    assert "refresh_token" in r.cookies

    me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {r.json()['access']}"})
    assert me.status_code == 200 and me.json()["username"] == "amira"


async def test_register_donor_without_blood_type_fails(client) -> None:
    r = await client.post("/api/auth/register", json={**REGISTER, "blood_type": None})
    assert r.status_code == 422


async def test_register_hospital_admin_publicly_fails(client) -> None:
    r = await client.post("/api/auth/register", json={**REGISTER, "role": "hospital_admin"})
    assert r.status_code == 422


async def test_register_duplicate_email_conflicts(client) -> None:
    assert (await client.post("/api/auth/register", json=REGISTER)).status_code == 201
    r = await client.post("/api/auth/register", json={**REGISTER, "username": "other"})
    assert r.status_code == 409


async def test_recipient_registers_without_blood_type(client) -> None:
    r = await client.post("/api/auth/register", json={**REGISTER, "role": "recipient", "blood_type": None})
    assert r.status_code == 201 and r.json()["blood_type"] is None


async def test_wrong_password_401(client, factory) -> None:
    user = factory.user(Role.RECIPIENT)
    r = await client.post("/api/auth/login", json={"email": user.email, "password": "nope-nope"})
    assert r.status_code == 401


async def test_deactivated_user_cannot_login(client, factory) -> None:
    user = factory.user(Role.RECIPIENT, is_active=False)
    r = await client.post("/api/auth/login", json={"email": user.email, "password": PASSWORD})
    assert r.status_code == 403


async def test_refresh_rotates_cookie_and_logout_clears_it(client, factory) -> None:
    user = factory.user(Role.RECIPIENT)
    login = await client.post("/api/auth/login", json={"email": user.email, "password": PASSWORD})
    first_cookie = login.cookies["refresh_token"]

    r = await client.post("/api/auth/refresh")
    assert r.status_code == 200 and r.json()["access"]
    assert r.cookies["refresh_token"] != first_cookie

    out = await client.post("/api/auth/logout")
    assert out.status_code == 204
    client.cookies.clear()
    assert (await client.post("/api/auth/refresh")).status_code == 401


async def test_access_token_cannot_be_used_as_refresh(client, factory) -> None:
    user = factory.user(Role.RECIPIENT)
    access = auth(user)["Authorization"].split()[1]
    client.cookies.set("refresh_token", access, domain="test", path="/api/auth")
    assert (await client.post("/api/auth/refresh")).status_code == 401


async def test_invalid_and_expired_tokens_401(client, factory) -> None:
    user = factory.user(Role.RECIPIENT)
    assert (await client.get("/api/auth/me")).status_code == 401
    assert (await client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"})).status_code == 401
    expired = jwt.encode(
        {
            "sub": str(user.id),
            "role": "recipient",
            "type": "access",
            "exp": datetime.now(UTC) - timedelta(minutes=1),
        },
        settings.SECRET_KEY,
        algorithm="HS256",
    )
    r = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401 and "expired" in r.json()["detail"].lower()


async def test_update_me_cannot_change_blood_type(client, factory) -> None:
    donor = factory.donor()
    r = await client.patch(
        "/api/auth/me",
        json={"is_available": False, "governorate": "Sfax", "city": "Sfax city", "blood_type": "AB-"},
        headers=auth(donor),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["is_available"] is False and body["governorate"] == "Sfax"
    assert body["blood_type"] == "O+"
    assert body["has_approved_health_check"] is True
