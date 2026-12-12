from helpers import auth, days_ago

from app.constants import BloodType, Governorate, Role


async def test_admin_routes_are_admin_only(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    donor = factory.donor()
    for path in ("/api/admin/users", "/api/admin/requests", "/api/admin/stats"):
        assert (await client.get(path, headers=auth(recipient))).status_code == 403
        assert (await client.get(path, headers=auth(donor))).status_code == 403
        assert (await client.get(path)).status_code == 401


async def test_search_and_filter_users(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    factory.donor(first_name="Yassine", governorate=Governorate.SFAX)
    factory.user(Role.RECIPIENT, first_name="Salma")
    r = await client.get("/api/admin/users", params={"search": "yass"}, headers=auth(admin))
    assert [u["first_name"] for u in r.json()["items"]] == ["Yassine"]
    r = await client.get("/api/admin/users", params={"role": "recipient"}, headers=auth(admin))
    assert r.json()["total"] == 1
    r = await client.get("/api/admin/users", params={"governorate": "Sfax"}, headers=auth(admin))
    assert r.json()["total"] == 1


async def test_eligibility_override_and_deactivation(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    donor = factory.donor(last_donation_date=days_ago(10))
    r = await client.patch(
        f"/api/admin/users/{donor.id}", json={"eligibility_override": True}, headers=auth(admin)
    )
    assert r.json()["is_eligible"] is True
    r = await client.patch(
        f"/api/admin/users/{donor.id}", json={"eligibility_override": None}, headers=auth(admin)
    )
    assert r.json()["eligibility_override"] is None and r.json()["is_eligible"] is False
    r = await client.patch(f"/api/admin/users/{donor.id}", json={"is_active": False}, headers=auth(admin))
    assert r.json()["is_active"] is False
    assert (await client.get("/api/auth/me", headers=auth(donor))).status_code == 401


async def test_admin_cannot_lock_themselves_out(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    r = await client.patch(f"/api/admin/users/{admin.id}", json={"is_active": False}, headers=auth(admin))
    assert r.status_code == 400
    r = await client.patch(f"/api/admin/users/{admin.id}", json={"role": "recipient"}, headers=auth(admin))
    assert r.status_code == 400


async def test_stats(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    recipient = factory.user(Role.RECIPIENT, governorate=Governorate.SFAX)
    factory.donor(blood_type=BloodType.O_NEG, governorate=Governorate.SFAX)
    factory.donor(blood_type=BloodType.A_POS, governorate=Governorate.SFAX, is_available=False)
    factory.request(recipient, governorate=Governorate.SFAX, is_verified=True, verified_by_id=admin.id)
    factory.request(recipient, governorate=Governorate.SFAX)

    body = (await client.get("/api/admin/stats", headers=auth(admin))).json()
    assert body["totals"]["donors"] == 2 and body["totals"]["available_donors"] == 1
    assert body["totals"]["open_requests"] == 2 and body["totals"]["unverified_open_requests"] == 1
    sfax = next(g for g in body["by_governorate"] if g["governorate"] == "Sfax")
    assert sfax == {
        "governorate": "Sfax",
        "donors": 2,
        "available_donors": 1,
        "open_requests": 2,
        "verified_open_requests": 1,
        "completed_donations": 0,
    }
    assert len(body["by_governorate"]) == 24
