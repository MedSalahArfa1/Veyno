from datetime import timedelta

from helpers import auth, future

from app.constants import BloodType, Governorate, RequestStatus, Role, Urgency
from app.models.base import utcnow


def payload(**overrides):
    body = {
        "blood_type_needed": "A+",
        "urgency": "critical",
        "governorate": "Tunis",
        "city": "Bab Saadoun",
        "hospital_name": "Charles Nicolle Hospital",
        "description": "Patient in surgery needs A+ blood urgently.",
        "units_needed": 3,
        "expires_at": future(24),
    }
    body.update(overrides)
    return body


async def test_recipient_and_admin_can_create_donor_cannot(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    admin = factory.user(Role.HOSPITAL_ADMIN)
    donor = factory.donor()
    assert (await client.post("/api/requests", json=payload(), headers=auth(recipient))).status_code == 201
    assert (await client.post("/api/requests", json=payload(), headers=auth(admin))).status_code == 201
    assert (await client.post("/api/requests", json=payload(), headers=auth(donor))).status_code == 403


async def test_expiry_must_be_in_the_future(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    past = (utcnow() - timedelta(hours=1)).isoformat()
    r = await client.post("/api/requests", json=payload(expires_at=past), headers=auth(recipient))
    assert r.status_code == 400


async def test_list_filters_and_hides_inactive(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    viewer = factory.donor(blood_type=BloodType.O_NEG)
    factory.request(recipient, blood_type_needed=BloodType.A_POS, governorate=Governorate.TUNIS)
    factory.request(
        recipient, blood_type_needed=BloodType.B_NEG, governorate=Governorate.SFAX, urgency=Urgency.CRITICAL
    )
    factory.request(recipient, status=RequestStatus.CANCELLED)
    factory.request(recipient, status=RequestStatus.FULFILLED)
    expired = factory.request(recipient)
    expired.expires_at = utcnow() - timedelta(minutes=1)
    factory.session.commit()

    r = await client.get("/api/requests", headers=auth(viewer))
    body = r.json()
    assert body["total"] == 2
    assert body["items"][0]["urgency"] == "critical"  # critical first

    r = await client.get("/api/requests", params={"governorate": "Sfax"}, headers=auth(viewer))
    assert [i["blood_type_needed"] for i in r.json()["items"]] == ["B-"]
    r = await client.get("/api/requests", params={"blood_type": "A+"}, headers=auth(viewer))
    assert r.json()["total"] == 1
    r = await client.get("/api/requests", params={"urgency": "urgent"}, headers=auth(viewer))
    assert r.json()["total"] == 1


async def test_compatible_with_me_filter(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    donor = factory.donor(blood_type=BloodType.A_NEG)
    factory.request(recipient, blood_type_needed=BloodType.A_POS)  # A- can give to A+
    factory.request(recipient, blood_type_needed=BloodType.B_POS)  # A- cannot give to B+
    r = await client.get("/api/requests", params={"compatible_with_me": True}, headers=auth(donor))
    assert [i["blood_type_needed"] for i in r.json()["items"]] == ["A+"]
    r = await client.get("/api/requests", params={"compatible_with_me": True}, headers=auth(recipient))
    assert r.status_code == 400


async def test_pagination_shape(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    for _ in range(3):
        factory.request(recipient)
    r = await client.get("/api/requests", params={"size": 2, "page": 2}, headers=auth(recipient))
    body = r.json()
    assert body["total"] == 3 and body["pages"] == 2 and body["page"] == 2 and len(body["items"]) == 1


async def test_my_requests_includes_all_statuses(client, factory) -> None:
    recipient = factory.user(Role.RECIPIENT)
    other = factory.user(Role.RECIPIENT)
    factory.request(recipient)
    factory.request(recipient, status=RequestStatus.CANCELLED)
    factory.request(other)
    r = await client.get("/api/requests/my", headers=auth(recipient))
    assert r.json()["total"] == 2


async def test_non_owner_cannot_update_or_cancel(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    intruder = factory.user(Role.RECIPIENT)
    req = factory.request(owner)
    r = await client.patch(f"/api/requests/{req.id}", json={"units_needed": 5}, headers=auth(intruder))
    assert r.status_code == 403
    assert (await client.delete(f"/api/requests/{req.id}", headers=auth(intruder))).status_code == 403


async def test_owner_updates_and_cancels(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner, units_fulfilled=1, status=RequestStatus.PARTIALLY_FULFILLED)
    r = await client.patch(f"/api/requests/{req.id}", json={"units_needed": 0}, headers=auth(owner))
    assert r.status_code == 422
    r = await client.patch(f"/api/requests/{req.id}", json={"units_needed": 1}, headers=auth(owner))
    assert r.status_code == 200 and r.json()["status"] == "fulfilled"

    req2 = factory.request(owner)
    r = await client.delete(f"/api/requests/{req2.id}", headers=auth(owner))
    assert r.status_code == 200 and r.json()["status"] == "cancelled"
    assert (await client.delete(f"/api/requests/{req2.id}", headers=auth(owner))).status_code == 409


async def test_detail_shows_respond_state(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner, blood_type_needed=BloodType.A_POS)
    ok_donor = factory.donor(blood_type=BloodType.O_NEG)
    bad_donor = factory.donor(blood_type=BloodType.B_POS)

    body = (await client.get(f"/api/requests/{req.id}", headers=auth(ok_donor))).json()
    assert body["can_respond"] is True and body["cannot_respond_reason"] is None
    assert body["responses"] is None and body["is_owner"] is False

    body = (await client.get(f"/api/requests/{req.id}", headers=auth(bad_donor))).json()
    assert body["can_respond"] is False and "not compatible" in body["cannot_respond_reason"]

    body = (await client.get(f"/api/requests/{req.id}", headers=auth(owner))).json()
    assert body["is_owner"] is True and body["responses"] == []
    assert (await client.get("/api/requests/9999", headers=auth(owner))).status_code == 404
