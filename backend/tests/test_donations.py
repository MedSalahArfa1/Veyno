from datetime import date

from helpers import auth, days_ago

from app.constants import BloodType, HealthCheckStatus, NotificationType, RequestStatus, Role


async def respond(client, donor, req):
    return await client.post(f"/api/donations/respond/{req.id}", headers=auth(donor))


async def act(client, user, response_id, action):
    return await client.patch(
        f"/api/donations/{response_id}/status", json={"action": action}, headers=auth(user)
    )


async def types_for(client, user):
    items = (await client.get("/api/notifications", headers=auth(user))).json()["items"]
    return [i["type"] for i in items]


async def test_full_flow_updates_units_status_and_eligibility(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner, blood_type_needed=BloodType.A_POS, units_needed=2)
    donor1 = factory.donor(blood_type=BloodType.O_NEG)
    donor2 = factory.donor(blood_type=BloodType.A_POS)
    waiting = factory.donor(blood_type=BloodType.A_NEG)

    r1 = await respond(client, donor1, req)
    assert r1.status_code == 201 and r1.json()["status"] == "pending"
    assert NotificationType.DONOR_RESPONDED.value in await types_for(client, owner)

    r = await act(client, owner, r1.json()["id"], "confirm")
    assert r.status_code == 200 and r.json()["status"] == "confirmed"
    assert NotificationType.DONOR_CONFIRMED.value in await types_for(client, donor1)

    r = await act(client, owner, r1.json()["id"], "mark_donated")
    assert r.status_code == 200 and r.json()["status"] == "donated"
    detail = (await client.get(f"/api/requests/{req.id}", headers=auth(owner))).json()
    assert detail["units_fulfilled"] == 1 and detail["status"] == "partially_fulfilled"
    me = (await client.get("/api/auth/me", headers=auth(donor1))).json()
    assert me["last_donation_date"] == date.today().isoformat()
    assert me["is_eligible"] is False and me["days_until_eligible"] == 56

    r2 = await respond(client, donor2, req)
    pending = await respond(client, waiting, req)
    await act(client, owner, r2.json()["id"], "confirm")
    await act(client, owner, r2.json()["id"], "mark_donated")
    detail = (await client.get(f"/api/requests/{req.id}", headers=auth(owner))).json()
    assert detail["units_fulfilled"] == 2 and detail["status"] == RequestStatus.FULFILLED.value

    assert NotificationType.REQUEST_FULFILLED.value in await types_for(client, owner)
    assert NotificationType.REQUEST_FULFILLED.value in await types_for(client, waiting)
    mine = (await client.get("/api/donations/my", headers=auth(waiting))).json()["items"]
    assert mine[0]["id"] == pending.json()["id"] and mine[0]["status"] == "cancelled"


async def test_duplicate_response_conflicts(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner)
    donor = factory.donor(blood_type=BloodType.O_NEG)
    assert (await respond(client, donor, req)).status_code == 201
    assert (await respond(client, donor, req)).status_code == 409


async def test_can_respond_again_after_cancelling(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner)
    donor = factory.donor(blood_type=BloodType.O_NEG)
    first = await respond(client, donor, req)
    assert (await act(client, donor, first.json()["id"], "cancel")).json()["status"] == "cancelled"
    assert (await respond(client, donor, req)).status_code == 201


async def test_invalid_transitions_conflict(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner)
    donor = factory.donor(blood_type=BloodType.O_NEG)
    resp_id = (await respond(client, donor, req)).json()["id"]
    assert (await act(client, owner, resp_id, "mark_donated")).status_code == 409  # not confirmed yet
    await act(client, owner, resp_id, "confirm")
    assert (await act(client, owner, resp_id, "confirm")).status_code == 409
    await act(client, owner, resp_id, "mark_donated")
    assert (await act(client, owner, resp_id, "cancel")).status_code == 409


async def test_only_owner_confirms_and_strangers_are_blocked(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    stranger = factory.user(Role.RECIPIENT)
    req = factory.request(owner)
    donor = factory.donor(blood_type=BloodType.O_NEG)
    resp_id = (await respond(client, donor, req)).json()["id"]
    assert (await act(client, donor, resp_id, "confirm")).status_code == 403
    assert (await act(client, stranger, resp_id, "cancel")).status_code == 403
    assert (await act(client, owner, 9999, "confirm")).status_code == 404


async def test_respond_without_approved_health_check(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner)
    donor = factory.donor(approved=False, blood_type=BloodType.O_NEG)
    factory.health_check(donor, HealthCheckStatus.PENDING)
    r = await respond(client, donor, req)
    assert r.status_code == 400 and "health check" in r.json()["detail"]
    assert NotificationType.HEALTH_CHECK_REQUIRED.value in await types_for(client, donor)


async def test_respond_rules(client, factory) -> None:
    owner = factory.user(Role.RECIPIENT)
    req = factory.request(owner, blood_type_needed=BloodType.A_POS)
    cases = {
        "not compatible": factory.donor(blood_type=BloodType.B_POS),
        "Available to donate": factory.donor(blood_type=BloodType.O_NEG, is_available=False),
        "56-day": factory.donor(blood_type=BloodType.O_NEG, last_donation_date=days_ago(30)),
    }
    for expected, donor in cases.items():
        r = await respond(client, donor, req)
        assert r.status_code == 400 and expected in r.json()["detail"], (expected, r.json())

    recipient_resp = await respond(client, owner, req)
    assert recipient_resp.status_code == 403
    closed = factory.request(owner, status=RequestStatus.CANCELLED)
    r = await respond(client, factory.donor(blood_type=BloodType.O_NEG), closed)
    assert r.status_code == 400 and "no longer open" in r.json()["detail"]
