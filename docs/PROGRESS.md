# Progress

## Phase 1: Application (weeks 1 to 4)

- [x] Requirements and use cases (`docs/requirements.md`)
- [x] Architecture, data model and sequence diagrams (`docs/architecture.md`)
- [x] Database schema with constraints and indexes, Alembic migration
- [x] Authentication: register, login, refresh rotation, logout, role guards
- [x] Blood requests, donor matching, real-time notifications (WebSocket + Redis)
- [x] Donation flow with transactional updates
- [x] Health checks and admin review
- [x] Verified requests
- [x] Admin: users, eligibility override, statistics
- [x] Celery tasks: request expiry, eligibility restored
- [x] Frontend: all pages, responsive, loading / empty / error states
- [x] Seed data and demo script
- [x] Backend tests: 65 passing (`pytest`), `ruff` clean
- [x] Frontend tests: 14 passing (`vitest`), type-check, lint and build clean

## Phase 2: Infrastructure (weeks 5 to 8)

- [ ] Generate with `PHASE2_PROMPT.md` (VM, Dockerfiles, Compose, volumes, networks, Nginx reverse proxy)

## Phase 3: Operations (weeks 9 to 12)

- [ ] GitLab repository with a branching model (main, develop, feature branches, merge requests)
- [ ] CI pipeline: lint, tests and image builds on every push (no automatic deployment)
- [x] Configuration outside the code (`.env`), already in place
- [x] README and runbook, already in place; to be reviewed against "a new contributor needs no help"
