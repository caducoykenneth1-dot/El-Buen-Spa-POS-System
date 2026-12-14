# Performance Audit — Stage 1 (Read-only)

**Measurement date:** 2026-12-12
**Scope:** Development runtime observed on this Windows workstation. No application code, database settings, or runtime instrumentation were changed for this audit. This report is the only file created for the audit.

## Executive summary

The app is running in **Docker development mode**, not as a production build: the web container runs Vite and the API runs Nest watch mode. Windows source bind mounts plus Vite polling add development overhead, and the web container used about 26% CPU in two snapshots 10 seconds apart. A browser measurement of the unauthenticated login page also showed a 5.0-second LCP and 3.38 MB of JavaScript transfer.

**Dev mode contributes measurably, but the evidence does not show that it alone causes all the slowness.** The actual authenticated POS screen and business endpoints were not measured. All five requests to each requested GET endpoint were rejected with 401 before reaching the business handler, so those timings are not representative of receptionist use. No valid login or authenticated database query timing was obtained.

The sampled database is very small (0 orders, 0 payments, 0 products, 18 services). It does not show a data-volume problem. A few query plans show sorts that could matter at scale, and dashboard code loads unbounded same-day data for JavaScript aggregation; neither is proven to slow the current workload.

## 1. Environment and runtime

- `spapos-web-1` runs `npm run dev -- --host 0.0.0.0`; `spapos-api-1` runs `npm run start:dev`. The Compose dev override mounts source and configuration files from the Windows workspace into both containers (`docker-compose.override.yml:9-16,22-38`).
- Vite file watching is explicitly polled every 1,000 ms (`apps/web/vite.config.ts:134-136`); the Compose web service also enables `CHOKIDAR_USEPOLLING` (`docker-compose.override.yml:22-29`). This is consistent with Docker Desktop file-sharing overhead, though no separate native-vs-container benchmark was available.
- The source mounts do **not** mount host `node_modules` into the containers. Dependencies are not being file-shared from Windows.
- No per-container CPU or memory hard limits were configured. Docker showed a shared 3.763 GiB memory limit. Two CPU snapshots 10 seconds apart showed web at 25.68% and 26.56%, API at 27.63% and 4.18%, and MySQL at 67.27% and 8.93%. These are instantaneous samples, not sustained utilization. Memory in the later sample was web 168.9 MiB, API 508.8 MiB, MySQL 452.5 MiB, and phpMyAdmin 17.3 MiB.
- Observed published ports were web `127.0.0.1:5173`, API `127.0.0.1:3001`, phpMyAdmin `127.0.0.1:8080`, and MySQL `127.0.0.1:3307`. Nginx, Loki, Alloy, and Grafana were not running in the observed container list.
- `docker compose ps` could not render the current Compose configuration because `DB_PASSWORD` was not set in the host environment. Container inspection and `docker stats` still worked. No credential value is included here.
- A production-vs-development comparison was not made. Therefore, dev mode is a confirmed contributor, not a proven sole cause.

## 2. Layer A — Network and server response

The following local `curl` probes were each run five times. They report **time to first byte (TTFB)**; total time was within 0.3 ms of TTFB for these small 401 responses. These are loopback measurements, not internet or production-network measurements.

| Endpoint | Min / avg / max (ms) | HTTP result | DB queries counted |
|---|---:|---|---:|
| `POST /api/auth/login` (synthetic invalid probe) | 101 / 1,260 / 2,358 for 3 responses; 2 exceeded the 10 s timeout | 400 for the 3 responses; no successful login | Not measured |
| `GET /api/orders` | 114 / 369 / 1,263 | 401 on all 5 | 0 before guard rejection |
| `GET /api/appointments` | 66.5 / 152 / 313 | 401 on all 5 | 0 before guard rejection |
| `GET /api/clients` | 66 / 151 / 296 | 401 on all 5 | 0 before guard rejection |
| `GET /api/products` | 83.6 / 129 / 265 | 401 on all 5 | 0 before guard rejection |
| `GET /api/services` | 17.9 / 125 / 339 | 401 on all 5 | 0 before guard rejection |
| `GET /api/staff` | 26.4 / 56 / 98 | 401 on all 5 | 0 before guard rejection |
| `GET /api/pos/dashboard` | 15.5 / 39 / 73.9 | 401 on all 5 | 0 before guard rejection |
| `GET /api/reports/dashboard` | 12.2 / 36 / 63.5 | 401 on all 5 | 0 before guard rejection |
| `GET /api/health` (additional probe) | 109.4 / 213.8 / 534.8 | 200 on all 5 | 0 |

The controllers apply authentication guards, so the GET probes did not enter the business handlers. Consequently, the comparatively high or variable times above do **not** measure order, appointment, client, catalog, or dashboard work. The synthetic login timings are not a valid login benchmark and do not establish bcrypt duration.

`AuthService` uses `bcrypt.compare` for password verification (`apps/api/src/modules/auth/auth.service.ts:32`), and the two stored password hashes inspected had bcrypt cost 12. No hash or credential value is reported. The synthetic login did not establish the duration of a successful password comparison.

### Server-side paths reviewed (not benchmarked)

- Order listing is paginated at 50 rows by default and includes client, items, payments, and cash-session data (`apps/api/src/modules/pos/orders/orders.service.ts:21-58`).
- Appointment listing is paginated at 50 and includes client, room, services, variants, and staff (`apps/api/src/modules/appointments/appointments.service.ts:18-73`).
- Client and staff listing default to 20 rows and also include related records (`apps/api/src/modules/clients/clients.service.ts:10-45`, `apps/api/src/modules/staff/staff.service.ts:11-54`).
- The services list defaults to 50, includes variants, consumables/products, and staff relations, and sorts by category and name (`apps/api/src/modules/services/services.service.ts:14-31`). This may over-fetch for the POS catalog; the current request did not reach it.
- POS and report dashboard methods query all same-day orders and appointments without a `take`, include order payments, and perform sums/filtering in JavaScript (`apps/api/src/modules/pos/pos.service.ts:14-34`, `apps/api/src/modules/reports/reports.service.ts:14-34`). This is an unbounded growth risk, not a measured current bottleneck.
- Order normalization performs catalog lookups per submitted item concurrently (`apps/api/src/modules/pos/orders/orders.service.ts:474-505`). This is not a sequential loop, but database work grows with the number of order lines. Checkout was not measured.
- WebSocket connection work verifies the JWT and joins branch/role rooms (`apps/api/src/modules/websocket/websocket.gateway.ts:86-113`). Broadcast helpers emit to a small set of rooms/roles; the connected-client count scans the in-memory client map (`:190-194,347-352`). No load test or broadcast timing was available, and no unusually heavy connect/broadcast work was observed in the inspected paths.

## 3. Layer B — Database

### Runtime measurements

- MySQL version: 8.4.10. Performance Schema was enabled. The slow-query log was disabled and `long_query_time` was 10 seconds.
- InnoDB buffer pool: 128 MiB. `max_connections`: 151. Observed connected/running threads: 6/2; maximum used connections: 7.
- Row counts at measurement time: `Order` 0, `Payment` 0, `Appointment` 2, `Client` 1, `Product` 0, `Service` 18, `Staff` 3. Current data volume is too small to explain slow list/dashboard queries.
- No `connection_limit` or `pool_timeout` parameters were present in the API container's `DATABASE_URL`; an explicit Prisma pool size was not identified.
- The Prisma client is constructed without query-event logging (`apps/api/src/prisma/prisma.service.ts:18-21`). No temporary query logging was enabled. The authenticated request probes were unavailable, so no endpoint-correlated database query counts or timings could be collected.

### Performance Schema and query plans

The largest recorded Performance Schema digests were generic and could not be tied to a typical authenticated workflow:

| Normalized digest | Count | Average | Maximum |
|---|---:|---:|---:|
| `SELECT @@SOCKET...` | 17 | 345.8 ms | 2,210.2 ms |
| `SELECT ?` | 19 | 227.8 ms | 1,959 ms |
| `COMMIT` | 3 | 390 ms | 575 ms |
| `BEGIN` | 3 | 40 ms | 92.5 ms |

These are aggregate digest measurements, not per-request query times; they should not be attributed to login, POS, or reports.

Representative read-only `EXPLAIN` results:

- Service branch/active filtering used the `[branchId, isActive]` index, but ordering by category/name required `Using filesort`. The schema has separate branch/active and category indexes (`apps/api/prisma/schema.prisma:420-421`).
- Client branch filtering used the `branchId` index, but ordering by `createdAt` required `Using filesort`. The schema has only a single-column client `branchId` index for this path (`apps/api/prisma/schema.prisma:534`); the query sorts by `createdAt` (`apps/api/src/modules/clients/clients.service.ts:26-35`).
- Order branch/date filtering used `[branchId, createdAt]` with a backward index scan (`apps/api/prisma/schema.prisma:690-693`).
- Appointment branch/time filtering used the `[branchId, startTime]` index range (`apps/api/prisma/schema.prisma:600-604`).

The service/client sorts are reasonable candidates for realistic-data benchmarking and possible composite indexes. With the current row counts, they are not demonstrated causes of the reported delays.

## 4. Layer C — Browser load and render

### Browser measurement

Only the unauthenticated `/login` route could be measured; it is not the receptionist POS screen. A development navigation recorded:

- TTFB: **1,287 ms**
- DOMContentLoaded: **3,396 ms**
- Load event: **3,404 ms**
- LCP: **5,012 ms**
- Estimated TBT: **186 ms**
- 51 same-origin resources; approximately **4.12 MB total transfer**, including **3.38 MB JavaScript**

A cached reload recorded TTFB 2,019 ms, DOMContentLoaded 3,422 ms, LCP 3,976 ms, estimated TBT 313 ms, and about 8.4 KB transferred due to browser cache. These are two different navigations, not a controlled before/after comparison. TTI and a Lighthouse report were not obtained.

The LCP observation can only be split into **1.287 s to first byte (25.7% of LCP)** and **3.725 s from first byte to LCP (74.3%)**. That second interval combines resource loading, JavaScript evaluation, app initialization, and rendering. The browser data does not separate network from Vite server time, JavaScript execution from rendering, or assign a meaningful database share. The login page did not perform a successful login; the health endpoint itself returned without querying application data.

One measurement using `127.0.0.1:5173` observed an API CORS rejection because the development API's configured frontend origin is `http://localhost:5173` (`docker-compose.override.yml:6-8`). This is specific to the IP alias and is not evidence of latency for the normal `localhost` origin.

### Production bundle inspection

A fresh `npm exec -- vite build` completed successfully in 1m 29s, transforming 3,001 modules. The build emitted 96 precached assets totaling 2,931.63 KiB. It warned that chunks over 500 KB remain, and that `db.ts` is both dynamically and statically imported, so the dynamic import cannot move it to a separate chunk. Rollup also removed unrecognized pure-annotation comments from Zod dependencies. No changes were made to address these warnings. Sizes below are raw and gzip-compressed bytes for the largest emitted JS/CSS chunks:

| Chunk | Raw bytes | Gzip bytes |
|---|---:|---:|
| `TherapistProfilePage` | 533,720 | 147,660 |
| shared `index` | 501,200 | 163,279 |
| `jspdf` | 386,261 | 126,388 |
| `AttendanceCheckInModal` | 344,257 | 103,310 |
| `html2canvas` | 201,041 | 47,431 |
| `index.es` | 158,969 | 53,059 |
| `POSPage` | 104,107 | 25,993 |
| `schemas` | 91,189 | 26,181 |
| CSS | 50,139 | 9,028 |

Routes are split with `React.lazy` (`apps/web/src/App.tsx:8-22`), so the largest therapist-profile/PDF chunks are not necessarily downloaded for the POS route. The POS route chunk itself is about 104 KB raw / 26 KB gzip. The Workbox glob includes generated JS, CSS, HTML, icons, SVGs, and WOFF2 files (`apps/web/vite.config.ts:74-75`).

In the development browser waterfall, large decoded modules included `lucide-react` (~1.04 MB), a shared dependency module (~928 KB), Dexie (~253 KB), React Router (~209 KB), TanStack Query (~189 KB), and Axios (~145 KB). Dev module delivery is not comparable to optimized production chunks.

### Querying, rendering, and offline work

- TanStack Query defaults to a five-minute `staleTime`, one retry, and no refetch-on-window-focus (`apps/web/src/main.tsx:11-17`). This reduces focus/remount refetching. There is no authenticated browser trace to confirm actual duplicate requests or waterfalls.
- The POS page polls active sessions every 10 seconds (`apps/web/src/features/pos/hooks/useSessions.ts:86-96`) and the current cash session every 30 seconds (`apps/web/src/features/pos/hooks/usePOS.ts:359-365`). The online-status hook checks health every 30 seconds (`apps/web/src/hooks/useOnlineStatus.ts:17-18,63-73`).
- `POSPage` subscribes to the whole cart store (`apps/web/src/features/pos/POSPage.tsx:81`) and checks three IndexedDB tables for unsynced rows every 10 seconds using `toArray()` (`:121-132`). `CartPanel` also reads the full cart store (`apps/web/src/features/pos/components/CartPanel.tsx:35`). These are candidates for excess render/read work as data grows; no React Profiler trace was collected.
- The sync queue schedules processing every 60 seconds and processes pending rows serially with a 100 ms delay between items (`apps/web/src/lib/syncQueue.ts:389-423`). Queue size and startup impact were not measured.
- Development unregisters service workers; production registers the worker (`apps/web/src/main.tsx:21-27`). The inspected Workbox configuration precaches static build assets and caches Google fonts; no API response runtime cache was observed (`apps/web/vite.config.ts:74-106`).
- Public images are modest in size: the logo is 74,673 bytes and the largest icon is 23,436 bytes. No unusually large local image was found. Remote font transfer was not separately measured.

## 5. Nginx and delivery

The Nginx configuration enables gzip (`infra/nginx.conf:19-23`) and one-year immutable caching for static assets (`:30-34`). It listens on 8080 and 8443, with TLS on 8443, and has no HTTP/2 directive (`:1-9`). Production Compose maps host ports 80/443 to those listeners (`docker-compose.prod.yml:6-8`). Nginx was not running during the observed measurements, so compression, caching, proxy buffering, TLS, HTTP/2, and Nginx latency could not be assessed as part of the current dev-page timings.

## Findings

| ID | Layer | Impact | File:line | What's slow and measured evidence | Recommended fix | Effort |
|---|---|---|---|---|---|---|
| PERF-01 | A/C | High | `docker-compose.override.yml:9-16,22-38`; `apps/web/vite.config.ts:134-136` | The runtime is dev mode with Windows source mounts and 1-second polling. The login-page LCP was 5,012 ms; web CPU stayed around 26% in two snapshots 10 seconds apart. This confirms dev overhead, but not that it is the only cause. | Reproduce and benchmark the same authenticated POS workflow against the production build and dev runtime; use the production path for real speed comparisons. | S |
| PERF-02 | A/B | High (measurement gap) | `apps/api/src/modules/auth/auth.controller.ts:58-60`; guarded controllers including `apps/api/src/modules/pos/orders/orders.controller.ts:14-26` | All five list/dashboard probes returned 401 before business handlers; login had no successful result. Therefore the required authenticated response times and per-route DB query counts are unknown. | Repeat with an approved test account and controlled test data; collect request-scoped timings/query counts without logging credentials or customer data. | M |
| PERF-03 | C | High | `apps/web/src/main.tsx:11-17`; `apps/web/src/App.tsx:8-22`; `apps/web/package.json:18-30` | Login/dev navigation transferred ~3.38 MB JS and reached LCP in 5.012 s. A dev waterfall included large icon and common dependency modules. Production does lazy-load routes, and the POS chunk is only 104,107 raw bytes, so this finding is specifically about dev delivery and first-page work. | Compare production browser traces; then reduce dependencies actually on the POS critical path and avoid loading large modules before the route needs them. | M |
| PERF-04 | B | Medium (scale risk) | `apps/api/src/modules/pos/pos.service.ts:14-34`; `apps/api/src/modules/reports/reports.service.ts:14-34` | Both dashboard paths fetch all same-day orders and appointments without a limit and aggregate in JS. Current counts are 0 orders and 2 appointments, so no current latency impact was demonstrated. | Measure with representative branch data; if material, aggregate/select only required fields in SQL while preserving existing totals and semantics. | M |
| PERF-05 | B | Medium (scale risk) | `apps/api/src/modules/services/services.service.ts:24-31`; `apps/api/prisma/schema.prisma:420-421`; `apps/api/src/modules/clients/clients.service.ts:26-35`; `apps/api/prisma/schema.prisma:534` | EXPLAIN showed `Using filesort` for the service category/name ordering and client createdAt ordering. Tables currently contain only 18 services and 1 client. | Benchmark at realistic row counts; consider matching composite indexes only if the sort is material. | S/M |
| PERF-06 | A/B | Medium (checkout risk) | `apps/api/src/modules/pos/orders/orders.service.ts:474-505` | Order creation looks up catalog data per submitted item in parallel. Query count can rise with cart-line count; no authenticated checkout was measured. | Measure checkout with representative carts; if it is costly, batch the lookups without changing server-side price validation. | M |
| PERF-07 | C | Low/Medium | `apps/web/src/features/pos/POSPage.tsx:81,121-132`; `apps/web/src/features/pos/hooks/useSessions.ts:86-108`; `apps/web/src/lib/syncQueue.ts:389-423` | Whole-store subscriptions, three IndexedDB table scans every 10 seconds, and polling/sync intervals can add background work. No authenticated POS profile or data-volume test quantified the impact. | Profile the authenticated POS with React Profiler and populated offline tables; then target unnecessary subscriptions or scans if they appear in the trace. | M |

## Where the time actually goes

The **slowest screen actually measured was `/login` in dev**, not the POS screen. Of its 5.012-second LCP:

| Part | Measured contribution | Interpretation |
|---|---:|---|
| Request start to first byte | 1.287 s (25.7%) | Network and Vite server response are combined; no server timing trace separates them. |
| First byte to LCP | 3.725 s (74.3%) | Includes downloads, JavaScript evaluation, app startup, and rendering; the browser trace did not separate those components. |
| Database | Not applicable to the observed login-page render | No successful login was submitted, and the health endpoint does not access application data. |
| POS API/database/render | Not measured | No authenticated POS browser session was available. |

The measured page transferred approximately 4.12 MB, including 3.38 MB of JavaScript. Those byte counts indicate substantial client-side work but do not justify inventing a percentage split between JS download, evaluation, and render.

## Top 5 fixes to investigate by impact

1. **Benchmark the production path against dev** with the same authenticated POS workflow; this is needed to quantify how much of the observed delay is development-only.
2. **Capture a valid authenticated browser/API trace** for login, opening POS, and loading catalog/dashboard data, including request timings and query counts.
3. **Measure dashboard queries at realistic data volume**; current code reads unbounded daily rows and aggregates them in JavaScript.
4. **Benchmark the service/client sort plans at realistic branch scale** before deciding whether composite indexes are warranted.
5. **Profile POS background work** (store subscriptions, session/cash polling, and IndexedDB scans) with representative cart and offline-queue data.

## Could not verify or measure

- Authenticated API timings for login, orders, appointments, clients, products, services, staff, and both dashboards; the available requests were rejected with 401 and no test credentials were supplied.
- Successful login/bcrypt duration. The synthetic login produced 400 responses/timeouts, not a successful authentication.
- Database query count and duration correlated to a typical user workflow. The slow-query log is off, Prisma query-event logging is not configured, and the captured Performance Schema digests are not attributable to routes.
- Actual POS LCP, TTI, render timings, React re-render counts, or Lighthouse metrics. The browser measurement covered only the unauthenticated login route; TTI and Lighthouse were not obtained.
- The fresh command ran the Vite bundler, not TypeScript type-checking. A prior `npm run build` check in this workspace failed at `apps/web/src/lib/sessionCleanup.ts:13` because of a Dexie transaction overload mismatch; that existing issue was not changed or re-tested here.
- Production-vs-dev latency on the same machine and data, sustained container utilization, and whether Docker Desktop file sharing is independently responsible for the observed CPU usage.
- Performance under production-sized datasets, order checkout with representative cart lines, WebSocket load, or populated IndexedDB sync queues.
- Nginx/TLS/compression/cache effects in the live request path; Nginx was not running during the measurements.
- Exact per-container compute limits outside the observed Docker environment. Compose did not define per-service CPU/memory hard limits.
