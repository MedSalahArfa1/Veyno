# API reference

All endpoints are under `/api`. Interactive documentation with request and response schemas: `/docs` (Swagger UI),
raw schema: `/openapi.json`.

- Authentication: `Authorization: Bearer <access token>`, except register, login, refresh, logout and health.
- Lists return `{ items, total, page, size, pages }`; query `page` (default 1) and `size` (default 20, max 100).
- Errors return `{ "detail": "..." }` with 400 (rule not met), 401 (not signed in), 403 (wrong role or not the
  owner), 404, 409 (conflict, invalid transition), 422 (validation).

## Auth

| Method | Path | Access | Description |
|---|---|---|---|
| POST | /auth/register | public | Register a donor (blood type required) or recipient |
| POST | /auth/login | public | Returns `{ access, user }`, sets the refresh cookie |
| POST | /auth/refresh | cookie | Returns `{ access }`, rotates the refresh cookie |
| POST | /auth/logout | public | Clears the refresh cookie |
| GET | /auth/me | signed in | Current user with eligibility and health check status |
| PATCH | /auth/me | signed in | Phone, governorate, city, availability, coordinates |

## Blood requests

| Method | Path | Access | Description |
|---|---|---|---|
| GET | /requests | signed in | Active requests. Filters: `governorate`, `blood_type`, `urgency`, `compatible_with_me` (donors), `verified_only`. Sorted critical first, verified first, newest first |
| POST | /requests | recipient, admin | Create; notifies matching donors; auto-verified for admins |
| GET | /requests/my | signed in | Own requests, all statuses, optional `status` |
| GET | /requests/{id} | signed in | Detail with `can_respond`, `cannot_respond_reason`, `my_response`; `responses` for the owner and admins |
| PATCH | /requests/{id} | owner | Description, units needed, deadline; removes verification when a non-admin edits |
| DELETE | /requests/{id} | owner | Cancel |

## Donations

| Method | Path | Access | Description |
|---|---|---|---|
| POST | /donations/respond/{request_id} | donor | Respond (all rules checked) |
| GET | /donations/my | donor | Own responses with a request summary |
| PATCH | /donations/{id}/status | owner or donor | `{ "action": "confirm" \| "mark_donated" \| "cancel" }` |

## Health checks

| Method | Path | Access | Description |
|---|---|---|---|
| POST | /health-checks | donor | Submit (one pending at a time) |
| GET | /health-checks/my | donor | Own history, newest first |
| GET | /health-checks | admin | All, optional `status`; pending ones oldest first |
| PATCH | /health-checks/{id}/review | admin | `{ "approved": bool, "rejection_reason": str }` (reason required to reject) |

## Notifications

| Method | Path | Access | Description |
|---|---|---|---|
| GET | /notifications | signed in | Own notifications, newest first, optional `unread_only` |
| GET | /notifications/unread-count | signed in | `{ count }` |
| PATCH | /notifications/{id}/read | recipient | Mark one as read |
| POST | /notifications/read-all | signed in | Mark all as read |

## Admin (hospital admin only)

| Method | Path | Description |
|---|---|---|
| GET | /admin/users | Search (`search`), filter (`role`, `governorate`) |
| PATCH | /admin/users/{id} | `role`, `is_active`, `eligibility_override` (`true`, `false`, or `null` for automatic) |
| GET | /admin/requests | Active requests, filters `is_verified`, `governorate`, `urgency`; unverified first |
| PATCH | /admin/requests/{id}/verify | `{ "verified": bool }`; notifies the requester when verified |
| GET | /admin/stats | Totals and per-governorate figures |

## Health and real time

| Path | Description |
|---|---|
| GET /api/health | `{ status, database, redis }`; 503 when a dependency is down |
| WS /ws/notifications?token=<access> | Pushes `{ "type": "notification", "data": Notification }`; `{ "type": "ping" }` every 30 s; closes with 4401 on a bad token |
