from helpers import auth, days_ago, future

from app.constants import BloodType, Governorate, NotificationType, Role


def new_request(**overrides):
    body = {
        "blood_type_needed": "A+",
        "urgency": "critical",
        "governorate": "Tunis",
        "city": "Tunis",
        "hospital_name": "La Rabta Hospital",
        "description": "Emergency surgery patient needs blood.",
        "units_needed": 2,
        "expires_at": future(),
    }
    body.update(overrides)
    return body


async def inbox(client, user):
    return (await client.get("/api/notifications", headers=auth(user))).json()


async def test_only_matching_donors_are_notified(client, factory, published) -> None:
    recipient = factory.user(Role.RECIPIENT)
    match_o = factory.donor(blood_type=BloodType.O_NEG)
    match_a = factory.donor(blood_type=BloodType.A_POS, last_donation_date=days_ago(56))
    override = factory.donor(
        blood_type=BloodType.A_NEG, last_donation_date=days_ago(3), eligibility_override=True
    )
    excluded = [
        factory.donor(blood_type=BloodType.O_NEG, governorate=Governorate.SFAX),  # wrong governorate
        factory.donor(blood_type=BloodType.B_POS),  # incompatible
        factory.donor(blood_type=BloodType.O_POS, is_available=False),  # unavailable
        factory.donor(blood_type=BloodType.O_POS, last_donation_date=days_ago(10)),  # ineligible
        factory.donor(blood_type=BloodType.O_POS, eligibility_override=False),  # forced ineligible
        factory.donor(blood_type=BloodType.O_POS, is_active=False),  # inactive
    ]
    r = await client.post("/api/requests", json=new_request(), headers=auth(recipient))
    assert r.status_code == 201

    notified = {user_id for user_id, _ in published}
    assert notified == {match_o.id, match_a.id, override.id}
    for donor in excluded:
        if donor.is_active:
            assert (await inbox(client, donor))["total"] == 0
    body = await inbox(client, match_o)
    assert body["total"] == 1
    item = body["items"][0]
    assert item["type"] == NotificationType.NEW_REQUEST.value
    assert item["blood_request_id"] == r.json()["id"]
    assert "Not yet verified" in item["message"]
    assert published[0][1]["type"] == "new_request"


async def test_admin_request_says_verified(client, factory, published) -> None:
    admin = factory.user(Role.HOSPITAL_ADMIN)
    factory.donor(blood_type=BloodType.O_NEG)
    r = await client.post("/api/requests", json=new_request(), headers=auth(admin))
    assert r.json()["is_verified"] is True
    assert "Verified by hospital" in published[0][1]["message"]


async def test_unread_count_mark_read_and_read_all(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    donor = factory.donor(blood_type=BloodType.O_NEG)
    for _ in range(3):
        await client.post("/api/requests", json=new_request(), headers=auth(recipient))

    count = await client.get("/api/notifications/unread-count", headers=auth(donor))
    assert count.json() == {"count": 3}
    first_id = (await inbox(client, donor))["items"][0]["id"]
    r = await client.patch(f"/api/notifications/{first_id}/read", headers=auth(donor))
    assert r.status_code == 200 and r.json()["is_read"] is True
    assert (await client.get("/api/notifications/unread-count", headers=auth(donor))).json()["count"] == 2
    unread = await client.get("/api/notifications", params={"unread_only": True}, headers=auth(donor))
    assert unread.json()["total"] == 2

    await client.post("/api/notifications/read-all", headers=auth(donor))
    assert (await client.get("/api/notifications/unread-count", headers=auth(donor))).json()["count"] == 0


async def test_cannot_read_another_users_notification(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    donor = factory.donor(blood_type=BloodType.O_NEG)
    await client.post("/api/requests", json=new_request(), headers=auth(recipient))
    notification_id = (await inbox(client, donor))["items"][0]["id"]
    r = await client.patch(f"/api/notifications/{notification_id}/read", headers=auth(recipient))
    assert r.status_code == 404
