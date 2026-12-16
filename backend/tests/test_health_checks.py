from helpers import auth

from app.constants import NotificationType, Role

FORM = {
    "had_recent_illness": False,
    "recent_travel": False,
    "on_medication": False,
    "recent_tattoo_or_piercing": False,
    "alcohol_last_24h": False,
}


async def test_conditional_fields_are_required(client, factory) -> None:
    donor = factory.donor(approved=False)
    r = await client.post("/api/health-checks", json={**FORM, "recent_travel": True}, headers=auth(donor))
    assert r.status_code == 422
    r = await client.post("/api/health-checks", json={**FORM, "on_medication": True}, headers=auth(donor))
    assert r.status_code == 422
    r = await client.post(
        "/api/health-checks",
        json={**FORM, "recent_travel": True, "travel_destination": "France, back 2 Oct"},
        headers=auth(donor),
    )
    assert r.status_code == 201 and r.json()["status"] == "pending"


async def test_only_one_pending_at_a_time(client, factory) -> None:
    donor = factory.donor(approved=False)
    assert (await client.post("/api/health-checks", json=FORM, headers=auth(donor))).status_code == 201
    assert (await client.post("/api/health-checks", json=FORM, headers=auth(donor))).status_code == 409


async def test_only_donors_submit(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    assert (await client.post("/api/health-checks", json=FORM, headers=auth(recipient))).status_code == 403


async def test_admin_approves_and_rejects(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    donor = factory.donor(approved=False)
    hc_id = (await client.post("/api/health-checks", json=FORM, headers=auth(donor))).json()["id"]

    pending = await client.get("/api/health-checks", params={"status": "pending"}, headers=auth(admin))
    assert pending.json()["total"] == 1

    r = await client.patch(f"/api/health-checks/{hc_id}/review", json={"approved": True}, headers=auth(admin))
    assert r.status_code == 200 and r.json()["status"] == "approved"
    assert r.json()["reviewed_by_name"] == admin.full_name
    me = (await client.get("/api/auth/me", headers=auth(donor))).json()
    assert me["has_approved_health_check"] is True and me["latest_health_check_status"] == "approved"
    again = await client.patch(
        f"/api/health-checks/{hc_id}/review", json={"approved": True}, headers=auth(admin)
    )
    assert again.status_code == 409

    hc2 = (await client.post("/api/health-checks", json=FORM, headers=auth(donor))).json()["id"]
    r = await client.patch(f"/api/health-checks/{hc2}/review", json={"approved": False}, headers=auth(admin))
    assert r.status_code == 422  # reason required
    r = await client.patch(
        f"/api/health-checks/{hc2}/review",
        json={"approved": False, "rejection_reason": "Recent tattoo"},
        headers=auth(admin),
    )
    assert r.json()["status"] == "rejected" and r.json()["rejection_reason"] == "Recent tattoo"

    history = (await client.get("/api/health-checks/my", headers=auth(donor))).json()
    assert [h["status"] for h in history] == ["rejected", "approved"]
    types = [n["type"] for n in (await client.get("/api/notifications", headers=auth(donor))).json()["items"]]
    assert types.count(NotificationType.HEALTH_CHECK_REVIEWED.value) == 2


async def test_non_admin_cannot_review_or_list(client, factory) -> None:
    donor = factory.donor(approved=False)
    hc_id = (await client.post("/api/health-checks", json=FORM, headers=auth(donor))).json()["id"]
    r = await client.patch(f"/api/health-checks/{hc_id}/review", json={"approved": True}, headers=auth(donor))
    assert r.status_code == 403
    assert (await client.get("/api/health-checks", headers=auth(donor))).status_code == 403
