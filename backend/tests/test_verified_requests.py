from helpers import auth, future

from app.constants import NotificationType, Role, Urgency


async def test_admin_request_is_auto_verified_recipient_is_not(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    recipient = factory.user(Role.RECIPIENT)
    body = {
        "blood_type_needed": "O+",
        "urgency": "urgent",
        "governorate": "Tunis",
        "city": "Tunis",
        "hospital_name": "La Rabta Hospital",
        "description": "Patient needs blood for surgery.",
        "units_needed": 1,
        "expires_at": future(),
    }
    by_admin = (await client.post("/api/requests", json=body, headers=auth(admin))).json()
    assert by_admin["is_verified"] is True and by_admin["verified_by_name"] == admin.full_name
    by_recipient = (await client.post("/api/requests", json=body, headers=auth(recipient))).json()
    assert by_recipient["is_verified"] is False and by_recipient["verified_at"] is None


async def test_admin_verifies_and_notifies_requester(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    recipient = factory.user(Role.RECIPIENT)
    req = factory.request(recipient)

    r = await client.patch(
        f"/api/admin/requests/{req.id}/verify", json={"verified": True}, headers=auth(admin)
    )
    assert r.status_code == 200
    body = r.json()
    assert body["is_verified"] is True and body["verified_by_name"] == admin.full_name and body["verified_at"]
    items = (await client.get("/api/notifications", headers=auth(recipient))).json()["items"]
    assert items[0]["type"] == NotificationType.REQUEST_VERIFIED.value

    r = await client.patch(
        f"/api/admin/requests/{req.id}/verify", json={"verified": False}, headers=auth(admin)
    )
    assert r.json()["is_verified"] is False and r.json()["verified_by_name"] is None


async def test_non_admin_cannot_verify(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    req = factory.request(recipient)
    r = await client.patch(
        f"/api/admin/requests/{req.id}/verify", json={"verified": True}, headers=auth(recipient)
    )
    assert r.status_code == 403


async def test_owner_edit_resets_verification(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    recipient = factory.user(Role.RECIPIENT)
    req = factory.request(recipient, is_verified=True, verified_by_id=admin.id)
    r = await client.patch(
        f"/api/requests/{req.id}",
        json={"description": "Updated description for the request."},
        headers=auth(recipient),
    )
    assert r.json()["is_verified"] is False

    own = factory.request(admin, is_verified=True, verified_by_id=admin.id)
    r = await client.patch(f"/api/requests/{own.id}", json={"units_needed": 4}, headers=auth(admin))
    assert r.json()["is_verified"] is True  # an admin editing its own request keeps verification


async def test_verified_only_filter_and_sort(client, factory) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    recipient = factory.user(Role.RECIPIENT)
    unverified = factory.request(recipient, urgency=Urgency.URGENT)
    verified = factory.request(recipient, urgency=Urgency.URGENT, is_verified=True, verified_by_id=admin.id)
    critical = factory.request(recipient, urgency=Urgency.CRITICAL)

    ids = [i["id"] for i in (await client.get("/api/requests", headers=auth(recipient))).json()["items"]]
    assert ids == [critical.id, verified.id, unverified.id]
    r = await client.get("/api/requests", params={"verified_only": True}, headers=auth(recipient))
    assert [i["id"] for i in r.json()["items"]] == [verified.id]

    admin_list = await client.get("/api/admin/requests", params={"is_verified": False}, headers=auth(admin))
    assert [i["id"] for i in admin_list.json()["items"]] == [critical.id, unverified.id]
