# Decisions

| # | Decision | Why |
|---|---|---|
| 1 | FastAPI + React (Vite) instead of Django + Next.js | Lighter, explicit layers that are easy to explain; a static SPA is simple to serve behind Nginx in Phase 2. |
| 2 | Enums stored as VARCHAR with CHECK constraints, not native PostgreSQL enums | Same integrity, but adding a value later is a one-line migration instead of an `ALTER TYPE`. |
| 3 | Notifications triggered explicitly from the service layer, not ORM events | Easier to follow, test and debug; publishing happens only after the commit succeeds. |
| 4 | Redis pub/sub for WebSocket delivery | Works with several uvicorn workers and lets Celery tasks push notifications. Publishing failures are logged, never fail the request: the notification is already saved. |
| 5 | Access token in memory, refresh token in an httpOnly cookie, rotated on refresh | A script injected into the page cannot read a long-lived credential. |
| 6 | Public registration limited to donor and recipient | Hospital admins verify requests and health checks, so they are created by script only. |
| 7 | Hospital admins can also post requests (auto-verified) | A hospital is the most trustworthy source of a request. |
| 8 | Unverified requests still notify donors immediately | Urgent cases must not wait for a review; the status is visible everywhere. |
| 9 | When a request is fulfilled, pending responses are cancelled | Donors waiting for confirmation should not go to the hospital for nothing; they are notified. |
| 10 | Respond rules evaluated in a fixed order; the first failing rule is the message | Donors get one clear, actionable reason. |
| 11 | Request deadline between 5 minutes and 60 days ahead | Prevents mistakes (past dates) and requests that stay open forever. |
| 12 | `eligibility_override` is tri-state (`true`, `false`, `null` = automatic) | Lets an admin handle cases the 56-day rule does not cover, and go back to the rule. |
| 13 | Tests use a real PostgreSQL database (`blood_donation_test`) | Partial indexes, CHECK constraints and row locks behave as in production. Redis publishing is captured in memory except in the WebSocket test. |
| 14 | UI components written in the shadcn/ui style (Tailwind + small primitives) instead of the shadcn CLI | Fewer generated files, same approach; colors and fonts come from the Veyno design. |
