# Veyno

A blood donation platform for Tunisia. Recipients and hospitals post blood requests; compatible, available and
eligible donors in the same governorate are notified in real time; hospital admins verify requests and review donor
health checks.

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand, React Hook Form + Zod |
| Backend | FastAPI, SQLAlchemy 2 (async), Alembic, Pydantic v2, JWT (access in memory, refresh in httpOnly cookie) |
| Real time | WebSockets + Redis pub/sub |
| Background jobs | Celery worker + Celery beat (Redis broker) |
| Database | PostgreSQL 15 |
| Local services | PostgreSQL and Redis in Docker (`docker-compose.dev.yml`) |

```
veyno/
├── backend/                FastAPI app, Alembic migrations, Dockerfile, pytest suite
├── frontend/               React app, multi-stage Dockerfile, vitest suite
├── proxy/                  Nginx reverse proxy configuration (single entry point)
├── infra/                  Linux VM provisioning script (Docker, Compose, UFW)
├── Vagrantfile             Ubuntu 24.04 VirtualBox VM definition (192.168.56.10)
├── docker-compose.yml      Full containerized stack (Phase 2)
├── docker-compose.dev.yml  PostgreSQL + Redis only, for local development (Phase 1)
├── .env.example            Environment template for the Phase 2 stack
└── docs/                   Requirements, architecture, API, decisions, progress
```

---

## Phase 1: run the application locally (Windows)

### Prerequisites

- Python 3.12 or newer, Node.js 20 or newer
- Docker Desktop (only to run PostgreSQL and Redis; installing them natively also works)

All commands below are for **PowerShell**, from the repository folder.

### 1. Start PostgreSQL and Redis

```powershell
docker compose -f docker-compose.dev.yml up -d
```

This also creates the `blood_donation_test` database used by the test suite.

### 2. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
alembic upgrade head
python -m app.scripts.seed
uvicorn app.main:app --reload --port 8000
```

Check it: <http://localhost:8000/api/health> returns `{"status":"ok","database":"ok","redis":"ok"}`.
Interactive API documentation: <http://localhost:8000/docs>.

### 3. Background jobs (two more terminals, venv activated, in `backend`)

```powershell
celery -A app.workers.celery_app worker --pool=solo --loglevel=info
celery -A app.workers.celery_app beat --loglevel=info
```

`--pool=solo` is required on Windows (Celery's default pool does not work there). The app works without these two
processes; they only run the hourly expiry of old requests and the daily "you can donate again" notifications.

### 4. Frontend (another terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Vite forwards `/api` and `/ws` to the backend, so the browser only ever talks to one
origin, exactly like in production.

### 5. Run the tests

```powershell
# backend (65 tests, uses the blood_donation_test database)
cd backend; pytest; ruff check .
# frontend
cd ..\frontend; npm run typecheck; npm run lint; npm test; npm run build
```

### Demo accounts

`python -m app.scripts.seed` creates these (password for all: `Demo1234!`). Add `--reset` to wipe and reload.

| Email | Role | Situation |
|---|---|---|
| admin@demo.tn | hospital admin | Charles Nicolle Hospital, Tunis |
| recipient1@demo.tn | recipient | Salma Ben Ali, Sfax |
| recipient2@demo.tn | recipient | Mehdi Gharbi, Sousse |
| donor1@demo.tn | donor O+ | Tunis, eligible, approved health check |
| donor2@demo.tn | donor A+ | Tunis, health check pending |
| donor3@demo.tn | donor O- | Tunis, health check rejected |
| donor4@demo.tn | donor A- | Tunis, donated 20 days ago (not eligible) |
| donor5@demo.tn | donor B+ | Ariana, not available |
| donor6 to donor10@demo.tn | various | Ariana, Sfax, Sousse |

To create a real hospital admin: `python -m app.scripts.create_admin --email ... --first-name ... --last-name ... --phone ... --governorate Tunis --city ...`

### Validation demo script (Phase 1)

Use two browser windows (one normal, one private) so two users are signed in at once.

1. **Window A:** sign in as `donor1@demo.tn`. The dashboard shows the O+ eligibility card, the approved health check
   and the Tunis requests donor1 can answer.
2. **Window B:** sign in as `admin@demo.tn`. Open **New request**, choose **AB+** (O+ donors can give to AB+), Tunis,
   urgent, and post it. It is verified automatically because an admin posted it.
3. **Window A:** a toast appears immediately and the bell count goes up (real-time WebSocket). Click the toast, then
   **I can donate**.
4. **Window B:** the request page now lists donor1's response. Click **Confirm donor**, then **Mark donated**. Units
   collected goes to 1 of 1 and the request becomes fulfilled.
5. **Window A:** refresh the dashboard: the card now says *56 days until you can donate*.
6. **Verification:** in window B open **Verify requests**, verify one of the two unverified recipient requests, then
   sign in as that recipient (`recipient1@demo.tn` or `recipient2@demo.tn`) and see the *Your request was verified* notification.
7. **Health check:** sign in as `donor2@demo.tn` (pending health check) and open any compatible request: the button
   is disabled with the reason. As admin, approve donor2 in **Health checks**: donor2 is notified and can now respond.
8. Show `pytest` passing (65 tests) and `npm test`.

---

## Phase 2: containerized deployment on a Linux VM

The full stack (Nginx reverse proxy, React frontend, FastAPI backend, Celery worker & beat, PostgreSQL 15, and Redis 7) runs via [docker-compose.yml](docker-compose.yml) on a provisioned Ubuntu 24.04 VM.

### Prerequisites

- Oracle VirtualBox and Vagrant (`winget install Hashicorp.Vagrant` on Windows)
- *(Optional, to store the VM and boxes on `D:` instead of `C:` before running `vagrant up`)*:
  ```powershell
  & "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" setproperty machinefolder "D:\VirtualBox VMs"
  [Environment]::SetEnvironmentVariable("VAGRANT_HOME", "D:\.vagrant.d", "User")
  ```

### 1. Provision and start the VM

From the repository root on your host machine:

```powershell
vagrant up
vagrant ssh
```

`Vagrantfile` creates an Ubuntu 24.04 VM (`2` vCPU, `4 GB` RAM, static IP `192.168.56.10`, fallback port forward `localhost:8080 -> 80`), mounts the repository at `/opt/veyno`, and runs `infra/provision.sh` (installs Docker Engine + Compose v2, configures 2 GB swap, and enables UFW allowing only ports `22` and `80`).

*(Manual Ubuntu VM alternative: clone the repo to `/opt/veyno`, run `sudo bash infra/provision.sh`, then `newgrp docker`.)*

### 2. Configure environment variables (inside the VM)

```bash
cd /opt/veyno
cp .env.example .env
openssl rand -hex 32   # copy into SECRET_KEY
nano .env              # set POSTGRES_PASSWORD and SECRET_KEY
```

### 3. Start the full stack (inside the VM)

```bash
docker compose up -d
docker compose ps
```

`backend` automatically runs `alembic upgrade head` on startup before serving traffic. Once healthy, optionally seed the demo accounts (or create a hospital admin):

```bash
docker compose exec backend python -m app.scripts.seed
```

### 4. Access and verify

- Application (via Nginx reverse proxy): <http://192.168.56.10> (or <http://localhost:8080>)
- Health check: <http://192.168.56.10/api/health> → `{"status":"ok","database":"ok","redis":"ok"}`
- API docs: <http://192.168.56.10/docs>
- Verify persistence across restarts inside the VM:
  ```bash
  docker compose down
  docker compose up -d
  ```
  All created requests, responses, and seeded accounts persist in the `pgdata` and `redisdata` named volumes.

### Useful VM commands (host PowerShell)

```powershell
vagrant halt       # stop VM cleanly
vagrant up         # start VM again
vagrant provision  # re-run infra/provision.sh
vagrant destroy -f # delete the VM
```

---

## Documentation

- [docs/requirements.md](docs/requirements.md): roles, use cases, business rules, limitations
- [docs/architecture.md](docs/architecture.md): component, data model and sequence diagrams
- [docs/api.md](docs/api.md): endpoint reference
- [docs/DECISIONS.md](docs/DECISIONS.md): choices made and why
- [docs/PROGRESS.md](docs/PROGRESS.md): checklist per phase
