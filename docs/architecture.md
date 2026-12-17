# Architecture

## Components (Phase 1, local development)

```mermaid
flowchart LR
    browser["Browser<br/>React SPA"]
    vite["Vite dev server :5173<br/>serves the app, proxies /api and /ws"]
    api["FastAPI (uvicorn) :8000"]
    worker["Celery worker"]
    beat["Celery beat"]
    subgraph docker["docker-compose.dev.yml"]
        db[("PostgreSQL 15 :5432")]
        redis[("Redis 7 :6379<br/>pub/sub + broker")]
    end
    browser --> vite
    vite -- "/api, /ws" --> api
    api --> db
    api -- "publish / subscribe user:{id}" --> redis
    beat -- "schedule" --> redis
    redis -- "tasks" --> worker
    worker --> db
    worker -- "publish" --> redis
```

- The browser only talks to one origin: Vite forwards `/api` and `/ws` to the API. In Phase 2 a reverse proxy takes
  this role, so the frontend code does not change.
- Only PostgreSQL and Redis run in Docker during development; the API, Celery and Vite run directly on the machine.

## Components (Phase 2, containerized VM)

```mermaid
flowchart LR
    browser["Host Browser<br/>http://192.168.56.10"]
    subgraph vm["Ubuntu 24.04 VM (192.168.56.10) · UFW: 22, 80"]
        subgraph web["Docker network: web"]
            proxy["Nginx reverse proxy :80<br/>(single entry point)"]
            frontend["React SPA<br/>(nginx:1.27-alpine)"]
            api["FastAPI (uvicorn x2)<br/>:8000"]
        end
        subgraph data["Docker network: data (internal: true)"]
            worker["Celery worker"]
            beat["Celery beat"]
            db[("PostgreSQL 15<br/>volume: pgdata")]
            redis[("Redis 7 AOF<br/>volume: redisdata")]
        end
    end
    browser -- ":80" --> proxy
    proxy -- "/" --> frontend
    proxy -- "/api, /ws, /docs" --> api
    api --> db
    api -- "pub/sub" --> redis
    beat --> redis
    redis --> worker
    worker --> db
    worker -- "publish" --> redis
```

- Only the Nginx `proxy` publishes port `80` on the VM; `frontend`, `backend`, `db`, `redis`, `worker`, and `beat` are never exposed directly to the host.
- The `data` network is marked `internal: true`, isolating PostgreSQL, Redis, and Celery workers from external access.
- PostgreSQL (`pgdata`) and Redis (`redisdata`, AOF enabled) use named Docker volumes so data persists across container restarts and rebuilds.

## Data model

```mermaid
erDiagram
    USERS ||--o{ BLOOD_REQUESTS : "posts"
    USERS ||--o{ BLOOD_REQUESTS : "verifies"
    USERS ||--o{ HEALTH_CHECKS : "submits"
    USERS ||--o{ HEALTH_CHECKS : "reviews"
    USERS ||--o{ DONATION_RESPONSES : "responds"
    BLOOD_REQUESTS ||--o{ DONATION_RESPONSES : "receives"
    USERS ||--o{ NOTIFICATIONS : "receives"
    BLOOD_REQUESTS |o--o{ NOTIFICATIONS : "about"

    USERS {
        int id PK
        string email UK
        string username UK
        string hashed_password
        string role "donor | recipient | hospital_admin"
        string governorate "one of 24"
        string city
        string blood_type "nullable for non-donors"
        bool is_available
        bool is_active
        date last_donation_date
        bool eligibility_override "null = automatic"
    }
    BLOOD_REQUESTS {
        int id PK
        int requester_id FK
        string blood_type_needed
        string urgency "critical | urgent | standard"
        string governorate
        string hospital_name
        int units_needed "> 0"
        int units_fulfilled
        string status "open | partially_fulfilled | fulfilled | cancelled | expired"
        bool is_verified
        int verified_by_id FK
        datetime expires_at
    }
    DONATION_RESPONSES {
        int id PK
        int donor_id FK
        int blood_request_id FK
        string status "pending | confirmed | donated | cancelled"
        datetime confirmed_at
        datetime donated_at
    }
    HEALTH_CHECKS {
        int id PK
        int donor_id FK
        bool had_recent_illness
        bool recent_travel
        bool on_medication
        bool recent_tattoo_or_piercing
        bool alcohol_last_24h
        string status "pending | approved | rejected"
        int reviewed_by_id FK
        string rejection_reason
    }
    NOTIFICATIONS {
        int id PK
        int recipient_id FK
        string type
        string title
        string message
        int blood_request_id FK
        bool is_read
    }
```

Constraints worth noting: a partial unique index allows only one non-cancelled response per donor and request; check
constraints keep units positive and every enum column within its allowed values; indexes support donor matching
(`governorate, blood_type, is_available`), request listing and the notification inbox.

## Main flow: from request to donation

```mermaid
sequenceDiagram
    actor R as Recipient
    participant API as FastAPI
    participant DB as PostgreSQL
    participant RD as Redis
    actor D as Donor (browser, WebSocket open)
    actor A as Hospital admin

    R->>API: POST /api/requests
    API->>DB: insert request, select matching donors
    API->>DB: bulk insert notifications
    API->>RD: PUBLISH user:{donor_id}
    RD-->>API: message (worker holding the donor's socket)
    API-->>D: WebSocket {type: notification}
    A->>API: PATCH /api/admin/requests/{id}/verify
    API-->>R: notification "request verified"
    D->>API: POST /api/donations/respond/{id}
    API->>DB: check rules, insert response
    API-->>R: notification "a donor responded"
    R->>API: PATCH /api/donations/{rid}/status confirm
    API-->>D: notification "donation confirmed"
    R->>API: PATCH /api/donations/{rid}/status mark_donated
    API->>DB: one transaction: response donated, units +1, donor last_donation_date, request status
```

## Authentication

1. `POST /api/auth/login` checks the bcrypt hash, returns a 15-minute **access token** in the body and sets a 7-day
   **refresh token** as an httpOnly, SameSite=Lax cookie restricted to `/api/auth`.
2. The frontend keeps the access token in memory (Zustand), never in localStorage, so a script injected into the page
   cannot steal a long-lived credential.
3. On a 401, the axios interceptor calls `POST /api/auth/refresh` once (concurrent requests wait for the same
   refresh), retries the request, and signs out if the refresh fails. Each refresh issues a new refresh cookie.
4. On page load the app calls refresh to restore the session from the cookie.
5. The WebSocket authenticates with the access token in the query string; an invalid token closes it with code 4401
   and the client reconnects after refreshing the token.

## Code layering

**Backend** (`backend/app`)

- `routers/` HTTP layer: validation, permissions, status codes. One file per resource.
- `services/` business rules: compatibility, eligibility (Python and SQL versions), donor matching and notifications,
  donation transitions.
- `models/` SQLAlchemy models; `schemas/` Pydantic request and response models.
- `websocket/manager.py` Redis pub/sub publishing and the per-socket subscription.
- `workers/` Celery app and tasks; task logic is in plain functions taking a session.
- `core/` settings (environment only), database engines, security helpers, FastAPI dependencies.

**Frontend** (`frontend/src`)

- `pages/` one component per route; `components/` grouped by feature, `components/ui` the shared primitives.
- `lib/api.ts` typed API client with the refresh interceptor; `lib/websocket.ts` the reconnecting socket.
- `hooks/` data hooks (TanStack Query) and the notification stream; `store/` Zustand stores (auth, unread count).
- `routes/` route guards: `ProtectedRoute` (signed in) and `RoleRoute` (role check).
