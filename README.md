# El Buen Massage Center POS

A full-stack point-of-sale and operations system for massage and wellness businesses. The project is organized as a React web application, a NestJS API, and a MySQL database managed with Prisma.

> **Development status:** Active development. The SRS describes the target system; not every requirement should be assumed complete. Verify functionality in the source code before relying on it.

## What the system covers

- **Authentication and access control** — JWT-based login, user roles, and branch-aware access.
- **Role boundaries** — Owners manage users, roles, branches, audit logs, refunds, and payroll approvals/payments. Managers handle operations, staff, and attendance but cannot perform those Owner-only actions; commission changes remain PIN-protected.
- **Appointments** — appointment scheduling, calendar views, and availability.
- **Point of sale** — orders, payments, cash sessions, services, products, and packages.
- **Clients** — client records, profiles, and visit history.
- **Staff operations** — staff records, attendance, and commissions.
- Staff deactivation preserves history; the staff table shows active staff by default, with an Inactive filter for viewing or reactivating records.
- **QR attendance kiosk** — staff badge scans record clock-in and clock-out times on the logged-in kiosk; the kiosk needs network and camera access. Badge QR codes identify staff by employee code and are not authentication credentials. The development seed includes two active test therapists (`TEST-ATT-001` and `TEST-ATT-002`) for trying the flow.
- **Inventory** — products, stock, and stock movements.
- **Dashboards and reports** — operational and sales views.
- **Offline-related foundations** — the web app includes network-status, local database, service-worker registration, and sync-queue code. These files alone do not guarantee that every workflow supports reliable offline use.

## Technology

| Area | Technology |
| --- | --- |
| Web application | React 18, TypeScript, Vite |
| UI and state | Tailwind CSS, TanStack Query, Zustand |
| API | NestJS 10, TypeScript |
| Database access | Prisma ORM |
| Database | MySQL 8.4 |
| Authentication | Passport and JWT |
| Local development | Docker Compose |

## Project structure

```text
spa-pos/
├── apps/
│   ├── api/                         # NestJS backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma        # Database schema
│   │   │   └── seed.ts              # Development seed data
│   │   └── src/
│   │       ├── main.ts              # API bootstrap, CORS, validation, /api prefix
│   │       ├── app.module.ts        # Root NestJS module
│   │       ├── common/              # Shared guards and decorators
│   │       ├── prisma/              # Prisma service and module
│   │       └── modules/             # Feature APIs and business logic
│   │           ├── appointments/
│   │           ├── auth/
│   │           ├── audit/
│   │           ├── branches/
│   │           ├── clients/
│   │           ├── inventory/
│   │           ├── packages/
│   │           ├── pos/
│   │           ├── reports/
│   │           ├── roles/
│   │           ├── rooms/
│   │           ├── services/
│   │           ├── staff/
│   │           └── users/
│   └── web/                         # React frontend
│       ├── vite.config.ts           # Vite server and API/WebSocket proxies
│       └── src/
│           ├── App.tsx              # Application routes
│           ├── components/          # Shared UI and layout components
│           ├── features/            # Screens and feature-specific UI
│           ├── hooks/               # Reusable React hooks
│           ├── lib/                 # API client, local DB, sync utilities
│           ├── stores/              # Shared client-side state
│           └── styles/              # Global styles
├── infra/
│   └── nginx.conf                   # Nginx configuration
├── docker-compose.yml               # Local web, API, and database services
├── .env.example                     # Development environment template
├── EL_BUEN_SRS_ANALYSIS.md          # Secondary SRS analysis notes
└── README.md
```

### How the parts fit together

1. The browser loads the React app from Vite on port `5173`.
2. The frontend API client sends requests to the NestJS API on port `3001`.
3. API routes use the `/api` prefix (for example, `/api/auth/login`).
4. NestJS feature modules handle requests and use Prisma to access MySQL.
5. Docker Compose starts the database, API, and web app for local development.

## Run locally with Docker

### Requirements

- Docker Desktop with Docker Compose
- Git, if you are cloning the repository

### Start the system

Open PowerShell in the project folder. If you have cloned the project, change into its directory first:

```powershell
cd "C:\path\to\Spa POS"
```

Create a local environment file if you do not already have one, then build and start the services:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build -d
docker compose ps
```

Compose waits for MySQL's health check before starting the API. The API also retries transient database connection errors with an increasing delay, so it can start once MySQL becomes reachable without a manual restart. This does not change the database. For a new development database, sync the schema and seed initial data once:

```powershell
docker compose exec api npm run db:push
docker compose exec api npm run prisma:seed
```

Development source and configuration files are bind-mounted individually so Docker does not copy the large Linux `node_modules` trees into anonymous volumes during container creation. Rebuild the affected image after changing its dependencies or Dockerfile:

```powershell
docker compose up --build -d api web
```

The Vite development server does not register a service worker, avoiding stale offline fallbacks on `localhost`. Production builds retain the PWA service worker.

Follow API startup output with:

```powershell
docker compose logs -f api
```

### Local addresses

| Service | Address |
| --- | --- |
| Web application | <http://localhost:5173> |
| API | <http://localhost:3001> |
| Swagger documentation | <http://localhost:3001/docs> |
| phpMyAdmin database UI | <http://localhost:8080> |
| Grafana logs dashboard | <http://localhost:3000> |
| Loki API | <http://localhost:3100> |
| Alloy diagnostics | <http://localhost:12345> |
| MySQL | `localhost:3307` |

When the optional monitoring stack is running, Grafana has Loki configured as its default data source. Open **Dashboards → Spa POS → Spa POS API Logs** to see API container logs; its Loki query is provisioned with the dashboard, so you do not need to re-enter it. Alloy collects stdout and stderr from Docker containers and sends them to Loki; log data is retained for seven days. These observability endpoints bind to localhost and are intended for development use.

Grafana, Loki, and Alloy are optional and do not start with the regular POS services. Start the POS without monitoring using:

```powershell
docker compose up -d
```

Start the monitoring stack separately when needed; Grafana starts Loki as a dependency:

```powershell
docker compose --profile monitoring up -d grafana alloy
```

Stop monitoring without stopping the POS or deleting its saved data:

```powershell
docker compose stop grafana alloy loki
```

The development database defaults are database `spa_pos`, user `spa_user`, and password `dev_password`. The seed script creates these development accounts:

```text
Owner/admin:
Email:    admin@spa.com
Password: password123

Receptionist:
Email:    receptionist@spa.com
Password: receptionist123
```

These are development-only credentials. Do not use them in a deployed environment.

Open phpMyAdmin at <http://localhost:8080> and sign in with the MySQL application credentials:

| Setting | Value |
| --- | --- |
| Server | `mysql` |
| Username | `spa_user` |
| Password | `DB_PASSWORD` from the project-root `.env` (default: `dev_password`) |
| Database | `spa_pos` |

The API and phpMyAdmin connect to MySQL over the Docker network. The host port `3307` is bound to this computer only.

### Stop the services

```powershell
docker compose down
```

This stops the containers while keeping the database volume. To also delete the local database and all its data:

```powershell
docker compose down -v
```

Use the volume-removal command only when you intend to reset your local database.

## Environment configuration

Docker Compose reads `.env` from the project root. `.env.example` documents the variables used by the app:

| Variable | Purpose | Development default |
| --- | --- | --- |
| `DB_PASSWORD` | MySQL application and root password | `dev_password` |
| `JWT_SECRET` | Access-token signing key | Development fallback in Compose |
| `JWT_EXPIRES_IN` | Access-token lifetime | `15m` |
| `REFRESH_TOKEN_SECRET` | Refresh-token signing key | Development fallback in Compose |
| `REFRESH_TOKEN_EXPIRES_IN` | Refresh-token lifetime | `7d` |
| `PORT` | API listening port | `3001` |
| `FRONTEND_URL` | Allowed browser origin for API CORS | `http://localhost:5173` |
| `VITE_API_URL` | API base URL used by the frontend | `http://localhost:3001` |
| `VITE_WS_URL` | WebSocket base URL used by the frontend | `ws://localhost:3001` |

The values in `.env.example` and Compose fallbacks are for local development only. Use strong, unique secrets and a production-specific database configuration before deployment. Never commit `.env`.

## Useful development commands

Run these from the project root:

```powershell
# Follow service logs
docker compose logs -f api
docker compose logs -f web

# Rebuild and restart after Dockerfile or dependency changes
docker compose up --build -d

# Build the API
docker compose exec api npm run build

# Build and type-check the frontend
docker compose exec web npm run build

# Sync Prisma schema to the development database
docker compose exec api npm run db:push

# Run the development seed script again
docker compose exec api npm run prisma:seed
```

The development Compose command does not run schema synchronization or seeding automatically. Run those commands explicitly when setting up a new development database; avoid `db:push` against production.

## SRS and implementation status

The SRS is the specification for the intended business workflows. The source code is the authority for what currently works. The analysis document is helpful background, but may not reflect the latest implementation.

Areas to verify against the SRS as the project evolves include offline operation and synchronization, therapist rotation and live operations, walk-in and session-timer workflows, therapist performance and editable payslips, manual expenses, expanded financial reporting, daily uniform themes, and AI features. Some related UI and infrastructure files already exist; confirm behavior end-to-end before describing a requirement as complete.

## Contributing

1. Create a focused branch for your change.
2. Inspect the related frontend, API, and Prisma code before editing.
3. Keep changes scoped to the requested feature and follow existing patterns.
4. Run the relevant API or frontend build before opening a pull request.
5. Include a clear summary, test results, and screenshots for user-facing changes.

## Deployment

The repository includes production Dockerfile stages, but does not currently include a production Compose file. Review environment configuration, secrets, database migrations, backups, HTTPS, and deployment architecture before deploying. Do not use the development credentials or Compose defaults in production.
