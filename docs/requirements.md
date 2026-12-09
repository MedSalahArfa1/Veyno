# Requirements

## Purpose

When a patient in Tunisia needs blood, families are often asked to find donors themselves, mostly through social media
posts and phone calls. Veyno replaces that with a direct match: a request reaches only the donors who can actually
answer it (compatible blood type, same governorate, available, eligible), in real time, and hospitals can verify
requests so donors know they are genuine.

## Roles

| Role | Who | How the account is created |
|---|---|---|
| Donor | A person willing to give blood | Public registration (blood type required) |
| Recipient | A patient's family member or carer | Public registration |
| Hospital admin | Staff of a hospital or blood bank | `create_admin` script or seed only (never public) |

## Use cases

| Actor | Use case | Description |
|---|---|---|
| Visitor | Register | Choose donor or recipient, enter details, governorate and city; donors choose their blood type |
| Any user | Sign in / sign out | Email and password; session restored automatically while the refresh cookie is valid |
| Any user | Receive notifications | Real-time toast and bell counter; full history with read / read all |
| Any user | Update profile | Phone, governorate, city; blood type and role cannot be changed |
| Donor | See eligibility | Eligible now, or days until the 56-day rest period ends |
| Donor | Toggle availability | Unavailable donors are not notified and cannot respond |
| Donor | Submit a health check | Pre-screening questionnaire, reviewed by a hospital admin |
| Donor | Browse requests | Filter by governorate, blood type, urgency, compatibility, verified only |
| Donor | Respond to a request | Allowed only if every rule in *Who can respond* holds |
| Donor | Follow donations | List of own responses and their status; cancel a pending or confirmed response |
| Recipient, admin | Post a request | Blood type, urgency, hospital, governorate, city, units, deadline, description |
| Recipient, admin | Manage own requests | Edit description, units or deadline; cancel |
| Recipient, admin | Handle responses | Confirm a donor, mark a donation as done, cancel a response |
| Hospital admin | Verify requests | Verify or remove the verification of recipients' requests |
| Hospital admin | Review health checks | Approve, or reject with a reason shown to the donor |
| Hospital admin | Manage users | Search, change role, deactivate, force eligibility on or off |
| Hospital admin | See statistics | Donors, available donors, open and verified requests, donations, per governorate |

## Business rules

**Compatibility (ABO/Rh red cells).** A patient can receive from:

| Needed | Compatible donors |
|---|---|
| A+ | A+, A-, O+, O- |
| A- | A-, O- |
| B+ | B+, B-, O+, O- |
| B- | B-, O- |
| AB+ | all eight types |
| AB- | A-, B-, AB-, O- |
| O+ | O+, O- |
| O- | O- |

**Eligibility.** A donor is eligible if they never donated or their last donation was at least 56 days ago. A hospital
admin can override this (force eligible or force not eligible); the override wins until it is reset to automatic.

**Who is notified of a new request.** Active donors, available, eligible, with a compatible blood type, in the same
governorate as the request, excluding the requester.

**Who can respond.** The donor is active, available, eligible, has an approved health check, has a compatible blood
type, is not the requester, has no active response to the same request, and the request is open (or partially
fulfilled) and not expired. A donor missing only the health check receives a *health check required* notification.

**Donation flow.** `pending -> confirmed -> donated`, by the request owner; `pending | confirmed -> cancelled` by the
donor or the owner; anything else is refused. Marking a donation as done increments the units collected, sets the
donor's last donation date to today and recomputes the request status (partially fulfilled, fulfilled). When a
request is fulfilled, the requester and the donors still waiting are notified and pending responses are closed.

**Health checks.** One pending health check at a time. Travel destination and medication details are required when
the donor answers yes. Rejection requires a reason.

**Verified requests.** Requests posted by a hospital admin are verified automatically. Recipients' requests start
unverified until an admin verifies them; the requester is notified. If the owner (not an admin) edits a verified
request, the verification is removed because the content the hospital checked has changed. Unverified requests are
still shown and still notify donors immediately, so urgent cases are never delayed; the status is always visible.

**Requests expire.** An hourly task marks open requests past their deadline as expired. A daily task tells donors
when their 56-day rest period ends.

## Non-functional requirements

- **Security:** bcrypt password hashes; 15-minute access tokens kept in memory only; 7-day refresh token in an
  httpOnly, SameSite=Lax cookie, rotated on every refresh; role checks on every protected endpoint; rate-limited login
  in production; secrets only in environment variables.
- **Real time:** notifications are pushed over WebSockets through Redis pub/sub, so several API workers and the Celery
  tasks can all deliver them.
- **Usability:** responsive down to phone width, keyboard accessible controls, 44 px touch targets, loading, empty and
  error states on every page.
- **Reliability:** database constraints back the business rules (one active response per donor and request, positive
  units, enum checks); donation updates run in one transaction with row locks.
- **Testability:** 65 backend tests and 14 frontend tests; the scheduled tasks are plain functions tested directly.

## Limitations and future work

- The health check is a self-reported pre-screening. Final eligibility is decided by medical staff at the blood bank,
  and the interface says so.
- Integration with the national blood transfusion system and hospital information systems.
- Verification of every request by a hospital, and hospital accounts tied to verified institutions.
- Health data protection under Tunisian personal data law (consent, retention, access logs).
- Abuse reporting on requests, SMS notifications for donors without the app open, Arabic and French interfaces.
