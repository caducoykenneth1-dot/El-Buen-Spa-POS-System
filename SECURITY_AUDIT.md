# El Buen Massage Center POS System — Security Audit

**Stage:** 1 — read-only audit  
**Audit date:** 2026-12-12  
**Scope:** Repository source, configuration, selected Git history, and dependency audit results. No application files or infrastructure settings were changed for this audit.

## Findings

| ID | Severity | Area | File:line | Issue | Recommended fix | Effort |
|---|---|---|---|---|---|---|
| SEC-01 | High | Authentication / deployment secrets | `docker-compose.yml:8-9,22-27`; `apps/api/src/modules/auth/strategies/jwt.strategy.ts:13-24`; `apps/api/src/common/guards/roles.guard.ts:20-26` | Development compose supplies a predictable JWT signing fallback, and the JWT strategy has a fallback if configuration is absent. Since authorization trusts role claims in the token, a reachable deployment using these defaults can allow forged privileged tokens. | Fail application startup when strong independent secrets are absent; remove hard-coded fallbacks; do not deploy development compose. Rotate the JWT and refresh secrets anywhere the committed development defaults have been used outside isolated local testing. | S |
| SEC-02 | High | Authorization / branch isolation | `apps/api/src/modules/therapist-profile/therapist-profile.controller.ts:27-29,50-72,87-145`; `apps/api/src/modules/therapist-profile/therapist-profile.service.ts:123-126,153-160,172-180,205-216,231-246,252-278,295-298` | Several manager-protected therapist-profile routes accept a staff ID, but underlying attendance, incident, session, commission, appointment, and performance queries are not consistently constrained to the caller’s branch. A manager may access cross-branch HR and client data by changing an ID. | Verify the staff member belongs to the caller’s branch for every route and include branch predicates in related data queries. | M |
| SEC-03 | High | WebSocket authorization / branch isolation | `apps/api/src/modules/websocket/websocket.gateway.ts:86-108,149-159,177-180,250-264,295-298` | Socket authentication is present, but authenticated clients can join global appointment/POS rooms. Global broadcasts include appointment and order data, allowing cross-branch event access. | Publish only to branch-scoped rooms and authorize every subscription against branch and role. | M |
| SEC-04 | Medium | Sensitive inventory data | `apps/api/src/modules/inventory/products/products.controller.ts:10-12,17-18,33-34`; `apps/api/src/modules/inventory/products/products.service.ts:64,171-188`; `apps/api/prisma/schema.prisma:461,964` | Receptionists can read product routes, but DTO serialization spreads the full product including `costPrice`; product detail also returns stock movements including `unitCost`. Those are manager-sensitive cost values. | Use a cashier-safe product DTO that omits costs and restrict/shape movement details. Preserve only the fields needed by POS. | S |
| SEC-05 | Medium | POS payment integrity | `apps/api/src/modules/pos/payments/payments.controller.ts:10-30`; `apps/api/src/modules/pos/payments/payments.service.ts:38-76`; `apps/api/src/modules/pos/cash-sessions/cash-sessions.service.ts:84-100`; `apps/api/prisma/schema.prisma:719-724` | Receptionist-accessible payment creation does not require a positive amount. A negative completed cash payment can reduce the recorded paid total and cash-session expected cash. | Enforce positive safe-integer amounts, validate allocations and session state, and prevent invalid payment/order state transitions. | S |
| SEC-06 | Medium | POS price / tax integrity | `apps/api/src/modules/pos/orders/orders.controller.ts:58-88,99-119`; `apps/api/src/modules/pos/orders/orders.service.ts:293-330,344-364` | Add/update item paths do not apply the same tax validation as order creation. A negative `taxRate` can reduce totals without triggering the price-override approval check. | Validate every item mutation and derive prices/tax from trusted server-side catalog data; require approval for any permitted total-changing override. | M |
| SEC-07 | Medium | Branch isolation / mass assignment | `apps/api/src/modules/clients/clients.controller.ts:53-56`; `apps/api/src/modules/clients/clients.service.ts:92-109` | Client update accepts an untyped body and passes it to Prisma after a branch check. A caller may overpost `branchId` to reassign a client across branches. | Use a validated DTO and explicit update-field allowlist; never accept server-owned branch identifiers from the request body. | S |
| SEC-08 | Medium | Authentication / session revocation | `apps/api/src/modules/auth/auth.controller.ts:55-76`; `apps/api/src/modules/auth/auth.service.ts:55-58,100-116`; `apps/api/src/modules/auth/strategies/jwt.strategy.ts:13-24` | Refresh uses the ordinary access-token JWT guard, although refresh tokens are signed using a separate secret. Logout does not revoke tokens or server-side sessions. | Use a refresh-token-specific verifier, rotate and persist/revoke refresh tokens, and revoke them on logout. | M |
| SEC-09 | Medium | Offline data confidentiality | `apps/web/vite.config.ts:116-127`; `apps/web/src/stores/authStore.ts:25-40`; `apps/web/src/lib/db.ts:294-314` | The service worker caches authenticated `/api/` responses for up to 24 hours. Auth tokens are persisted in browser storage, while logout does not clear API cache or user/branch IndexedDB data. Shared-browser use can expose stale data after logout/account changes. | Do not cache authenticated API responses, or partition cache by account and clear it on logout/account switch. Clear sensitive local data when the session changes. | M |
| SEC-10 | Medium | Offline transaction integrity | `apps/web/src/lib/syncQueue.ts:9-24,380-414`; `apps/web/src/lib/api.ts:10-19`; `apps/web/src/stores/authStore.ts:36-40` | Queued operations have no account identity and survive logout; retries use whichever account is currently authenticated. On a shared device, work created by one account can be submitted as another. | Bind queued operations to creator and branch; on account change require explicit handling or discard the queue. Enforce server-side idempotency and authorization on every replay. | M |
| SEC-11 | Medium | Authentication / brute-force controls | `apps/api/src/modules/auth/auth.controller.ts:39-43` | Public password login has no application-level throttling or lockout. No throttler package or equivalent control was found in the reviewed API configuration. | Add per-account and per-source rate limits, progressive delay/lockout controls, and monitoring. | S |
| SEC-12 | Medium | Transport security | `infra/nginx.conf:2,31,44`; `docker-compose.yml:22-23` | Supplied Nginx ingress is HTTP-only, and Compose publishes the API port directly. Without an external TLS terminator, credentials and bearer tokens may traverse the network in cleartext. | Require TLS at ingress, redirect HTTP to HTTPS, and expose the API only on a private container network in production. | M |
| SEC-13 | Critical | Dependency vulnerabilities | `apps/api/package-lock.json`; `apps/web/package-lock.json` | Read-only `npm audit --omit=dev` reported API: 20 vulnerabilities (9 high, 1 critical); web: 11 (5 high, 0 critical). Reported families include `tar`, `js-yaml`, and `lodash` in API dependencies, and React Router, `ws`, and `zod` in web dependencies. Audit advisories are not proof that each vulnerable path is exploitable in this application. | Identify the critical advisory and affected dependency path, update to supported patched versions, then run tests/builds and repeat the audit. | M |
| SEC-14 | Medium | Auditability / POS fraud controls | `apps/api/src/modules/pos/orders/orders.service.ts:293-364`; `apps/api/src/modules/pos/payments/payments.service.ts:38-76`; `apps/api/src/modules/audit/audit.controller.ts:10-12` | Sensitive POS mutations are not comprehensively recorded with actor, before/after values, and timestamp. Existing PIN-protected actions have some audit coverage, but other payment/item changes have gaps. | Record immutable audit entries for sensitive sale, payment, discount, override, void, and refund actions with actor and before/after values. | M |
| SEC-15 | Low | Deployment configuration | `docker-compose.yml:6,27,33,52,59-62`; `apps/api/Dockerfile`; `README.md:265` | The checked Compose file is a development configuration, exposes app ports on all host interfaces, uses mutable image tags (not digests), and includes phpMyAdmin in the base configuration (loopback-bound). The API app URL uses a non-root application username, but no least-privilege database grants were verified; the app and root credentials share the configured password variable. There is no separate production Compose file. | Split base/dev/prod Compose configurations; keep phpMyAdmin dev-only; bind MySQL to private networks; use separate least-privilege DB credentials; pin images by digest and run non-root in production. | M |
| SEC-16 | Low | API documentation / information exposure | `apps/api/src/main.ts:53` | Swagger is exposed without an explicit production disable/authentication policy. It is not an `@Controller` route but is reachable through the configured docs path. | Disable Swagger in production or protect it with an explicit access policy. | S |

## Secret and repository exposure review

- `.gitignore:12-15` ignores `.env` variants while allowing `.env.example`; `.dockerignore:15` excludes `.env*`.
- The history review covered 175 commits. The environment-file history contained `.env.example`; common AWS/GitHub token and private-key patterns were not found. This pattern scan cannot rule out every credential format.
- `.env.example`, Compose configuration, README seed instructions, and `apps/api/prisma/seed.ts:127-165` contain development-only defaults and demo account credentials. Values are intentionally not reproduced here.
- **Rotate if used anywhere beyond isolated local development:** the JWT signing secret, refresh-token signing secret, database password (including the MySQL root credential), and seeded owner/receptionist passwords. If only the documented fake development values were used locally, replace them before any shared or production deployment; do not treat them as production credentials.
- No production secret value was confirmed in the inspected history. This does not certify that the public repository has never contained an arbitrary or differently formatted secret.

## Docker and infrastructure observations

- MySQL is not published on host port 3306; it is mapped to loopback host port 3307 (`docker-compose.yml:59-62`). This is still a host-published development DB port, though not remotely exposed by that binding.
- phpMyAdmin is included in the development Compose file and its port is loopback-bound. Monitoring ports are also loopback-bound.
- API database URL uses a non-root app username. The same configured password variable is used for app and root accounts; actual database grants were not independently verified.
- Development Compose uses development Docker targets/commands; development API container user was not confirmed as non-root. Production API Dockerfile switches to a non-root user.
- Image tags are version tags rather than immutable digests. A production Compose file was not found. README warns against production use of development defaults.
- Recommended deployment split: `docker-compose.yml` for shared/private service definitions, `docker-compose.override.yml` for local ports/phpMyAdmin/dev commands, and `docker-compose.prod.yml` for non-root production services, TLS ingress, secrets injection, private DB connectivity, and no phpMyAdmin.

## Authentication and authorization observations

- Passwords use bcrypt (`apps/api/src/modules/auth/auth.service.ts`); the inspected code uses cost factor 12 for registration (`apps/api/src/modules/auth/auth.service.ts:79`).
- Access/refresh tokens are returned to the frontend, which persists them in Zustand browser storage (`apps/web/src/stores/authStore.ts:25-40`); they are not stored in an httpOnly cookie.
- Login lacks rate limiting (SEC-11). Refresh/logout weaknesses are SEC-08. Seeded demo users and passwords are present in `apps/api/prisma/seed.ts:127-165`.
- Authorization is server-side via Nest guards and service methods, not just React route hiding. However, see branch/IDOR findings SEC-02, SEC-03, and SEC-07.
- Endpoint inventory below records route-level guards and roles. A controller's class-level guard/role applies unless a route has a method-level override. The `receptionist` role policy also admits manager/owner; `manager` admits owner; `owner` admits owner/admin (`apps/api/src/common/guards/roles.guard.ts:20-26`).

## Backend endpoint inventory

API global prefix is `/api` (`apps/api/src/main.ts:30`). `JWT` means `JwtAuthGuard`; `Roles` means `RolesGuard` plus the stated `@RequireRoles`. Line references point to route decorator/method locations. Unless specified, the class-level guard/role applies.

| Controller | Route(s) | Guard / role |
|---|---|---|
| Health (`apps/api/src/health.controller.ts:3,5`) | `GET /api/health` | Public; no guard or role check |
| Auth (`apps/api/src/modules/auth/auth.controller.ts:14-76`) | `POST /api/auth/admin-pin` (18); `POST /api/auth/pin-approval` (30); `POST /api/auth/login` (39); `POST /api/auth/register` (46); `POST /api/auth/refresh` (55); `GET /api/auth/me` (63); `POST /api/auth/logout` (71) | No controller-level guard. Admin PIN: JWT plus manual owner/manager check (20-27). PIN approval: JWT + Roles, receptionist. Login: local guard only. Register: JWT + Roles, owner. Refresh/me/logout: JWT only; no role check. |
| Appointments (`apps/api/src/modules/appointments/appointments.controller.ts:10-12`) | `GET /api/appointments` (17); `GET /api/appointments/availability` (41); `GET /api/appointments/:id` (57); `POST /api/appointments` (63); `PATCH /api/appointments/:id` (69); `POST /api/appointments/:id/status` (75); `POST /api/appointments/:id/check-in` (81); `POST /api/appointments/:id/start-service` (87); `POST /api/appointments/:id/complete` (93); `POST /api/appointments/:id/cancel` (99); `POST /api/appointments/:id/no-show` (105) | JWT + Roles, receptionist |
| Audit (`apps/api/src/modules/audit/audit.controller.ts:10-12`) | `GET /api/audit` (17); `GET /api/audit/entity/:entity/:entityId` (32) | JWT + Roles, owner |
| Branches (`apps/api/src/modules/branches/branches.controller.ts:10-12`) | `GET /api/branches` (17); `GET /api/branches/:id` (26); `POST /api/branches` (33); `PATCH /api/branches/:id` (40); `DELETE /api/branches/:id` (47) | JWT + Roles, manager class-level. Read detail additionally restricts non-owner to own branch (27); writes override to owner. |
| Clients (`apps/api/src/modules/clients/clients.controller.ts:10-12`) | `GET /api/clients` (17); `GET /api/clients/:id` (31); `GET /api/clients/:id/notes` (37); `GET /api/clients/:id/consents` (42); `POST /api/clients` (47); `PATCH /api/clients/:id` (53); `DELETE /api/clients/:id` (59); `POST /api/clients/:id/notes` (65); `PATCH /api/clients/:id/notes/:noteId` (71); `DELETE /api/clients/:id/notes/:noteId` (81); `POST /api/clients/:id/consents` (86); `PATCH /api/clients/:id/consents/:consentId` (92); `DELETE /api/clients/:id/consents/:consentId` (102) | JWT + Roles, receptionist |
| Expenses (`apps/api/src/modules/inventory/expenses/expenses.controller.ts:11-13`) | `GET /api/expenses` (18); `GET /api/expenses/summary` (37); `GET /api/expenses/:id` (47); `POST /api/expenses` (53); `PATCH /api/expenses/:id` (59); `DELETE /api/expenses/:id` (65) | JWT + Roles, manager |
| Inventory (`apps/api/src/modules/inventory/inventory.controller.ts:9-11`) | `GET /api/inventory/dashboard` (14) | JWT + Roles, manager |
| Products (`apps/api/src/modules/inventory/products/products.controller.ts:10-12`) | `GET /api/products` (17); `GET /api/products/:id` (33); `POST /api/products` (40); `PATCH /api/products/:id` (46); `DELETE /api/products/:id` (52) | JWT + Roles; class role manager. GET routes override to receptionist; mutations inherit manager. Note SEC-04 cost disclosure. |
| Stock (`apps/api/src/modules/inventory/stock/stock.controller.ts:11-13`) | `GET /api/stock` (18); `GET /api/stock/movements` (27); `POST /api/stock/movements` (50); `POST /api/stock/adjust` (56); `POST /api/stock/receive` (62) | JWT + Roles, manager |
| Packages (`apps/api/src/modules/packages/packages.controller.ts:11-13`) | `GET /api/packages/definitions` (18); `GET /api/packages/definitions/:id` (24); `POST /api/packages/definitions` (30); `PATCH /api/packages/definitions/:id` (38); `GET /api/packages/clients/:clientId` (46); `POST /api/packages/purchase` (52); `POST /api/packages/:id/use-session` (67) | JWT + Roles, receptionist class-level. Definition writes override to manager. Purchase manually validates PIN approval for a non-admin price override (54-63). |
| Cash sessions (`apps/api/src/modules/pos/cash-sessions/cash-sessions.controller.ts:10-12`) | `GET /api/cash-sessions` (17); `GET /api/cash-sessions/current` (27); `POST /api/cash-sessions/open` (33); `POST /api/cash-sessions/:id/close` (39); `POST /api/cash-sessions/:id/movements` (45) | JWT + Roles, receptionist |
| Orders (`apps/api/src/modules/pos/orders/orders.controller.ts:12-14`) | `GET /api/orders` (19); `GET /api/orders/:id` (37); `POST /api/orders` (43); `POST /api/orders/:id/items` (56); `PATCH /api/orders/:id/items/:itemId` (69); `DELETE /api/orders/:id/items/:itemId` (93); `POST /api/orders/:id/void` (127); `GET /api/orders/:id/receipt` (141) | JWT + Roles, receptionist. Create/add/update manually check price overrides and may require PIN approval (45-88); completed-order void requires approval (127 onward). |
| Payments (`apps/api/src/modules/pos/payments/payments.controller.ts:10-12`) | `GET /api/payments` (17); `POST /api/payments` (28); `POST /api/payments/:orderId/refund` (34); `POST /api/payments/refunds/:refundId/approve` (42) | JWT + Roles, receptionist class-level. Refund and refund approval override to owner. |
| POS (`apps/api/src/modules/pos/pos.controller.ts:9-11`) | `GET /api/pos/dashboard` (14) | JWT + Roles, receptionist |
| Reports (`apps/api/src/modules/reports/reports.controller.ts:10-12`) | `GET /api/reports/dashboard` (17); `GET /api/reports/sales` (24); `GET /api/reports/utilization` (32); `GET /api/reports/commissions` (40) | JWT + Roles, manager |
| Roles (`apps/api/src/modules/roles/roles.controller.ts:10-12`) | `GET /api/roles` (17); `GET /api/roles/:id` (23); `POST /api/roles` (29); `PATCH /api/roles/:id` (36); `DELETE /api/roles/:id` (43); `POST /api/roles/seed` (50) | JWT + Roles, owner |
| Rooms (`apps/api/src/modules/rooms/rooms.controller.ts:10-12`) | `GET /api/rooms` (17); `GET /api/rooms/:id` (23); `POST /api/rooms` (29); `PATCH /api/rooms/:id` (35); `DELETE /api/rooms/:id` (41) | JWT + Roles, receptionist |
| Services (`apps/api/src/modules/services/services.controller.ts:16-18`) | `GET /api/services` (23); `GET /api/services/categories` (37); `GET /api/services/:id` (43); `POST /api/services` (49); `PATCH /api/services/:id` (57); `DELETE /api/services/:id` (65); `POST /api/services/:id/variants` (73); `PATCH /api/services/variants/:variantId` (81); `POST /api/services/:id/consumables` (89) | JWT + Roles, receptionist class-level. Mutations override to manager. |
| Sessions (`apps/api/src/modules/sessions/sessions.controller.ts:21-23`) | `POST /api/sessions/start` (27); `PATCH /api/sessions/:id/tick` (36); `POST /api/sessions/:id/complete` (47); `GET /api/sessions/:id` (58); `GET /api/sessions` (68); `GET /api/sessions/staff/:staffId` (74); `POST /api/sessions/walk-in` (87); `POST /api/sessions/appointments/:id/check-in` (96) | JWT + Roles, receptionist |
| Attendance (`apps/api/src/modules/staff/attendance/attendance.controller.ts:11-13`) | `GET /api/attendance` (18); `POST /api/attendance` (29); `PATCH /api/attendance/:id` (35); `DELETE /api/attendance/:id` (41); `POST /api/attendance/clock-in/:staffId` (47); `POST /api/attendance/clock-out/:staffId` (53); `POST /api/attendance/scan` (59); `POST /api/attendance/check-in` (66); `GET /api/attendance/today` (72); `POST /api/attendance/auto-create` (78) | JWT + Roles, receptionist |
| Commissions (`apps/api/src/modules/staff/commissions/commissions.controller.ts:11-13`) | `GET /api/commissions/rules` (18); `POST /api/commissions/rules` (26); `PATCH /api/commissions/rules/:id` (36); `GET /api/commissions/entries` (48); `GET /api/commissions/summary` (73); `POST /api/commissions/calculate` (86); `GET /api/commissions/cutoffs` (92); `POST /api/commissions/cutoffs` (105); `POST /api/commissions/cutoffs/:id/approve` (113); `POST /api/commissions/cutoffs/:id/pay` (121) | JWT + Roles, receptionist class-level. Rules/entries/summary/cutoffs reads override to manager; cutoff writes override to owner. Rule create/update and calculation inherit receptionist, with PIN checks on rule changes (28-45). |
| Staff (`apps/api/src/modules/staff/staff.controller.ts:10-12`) | `GET /api/staff` (17); `GET /api/staff/:id` (32); `GET /api/staff/:id/schedule` (38); `GET /api/staff/:id/assignments` (44); `POST /api/staff` (50); `PATCH /api/staff/:id` (56); `DELETE /api/staff/:id` (62); `POST /api/staff/:id/services` (68); `PATCH /api/staff/rotation-positions` (74); `POST /api/staff/reset-rotation` (85) | JWT + Roles, manager class-level. Rotation routes override to receptionist. |
| Therapist profiles (`apps/api/src/modules/therapist-profile/therapist-profile.controller.ts:27-29`) | `GET /api/therapists/:id/profile` (36); `GET /api/therapists/:id/attendance` (50); `GET /api/therapists/:id/incidents` (65); `POST /api/therapists/:id/incidents` (75); `GET /api/therapists/:id/sessions` (87); `GET /api/therapists/:id/commissions` (102); `GET /api/therapists/:id/appointments` (117); `GET /api/therapists/:id/performance` (132); `GET /api/therapists/:id/ai-summary` (148); `GET /api/therapists/:id/payslip` (237); `POST /api/therapists/:id/payslip` (251); `GET /api/therapists/commission-rates` (269); `POST /api/therapists/commission-overrides` (275) | JWT + Roles, manager. Commission override manually validates PIN (281-299). Several staff-ID data paths have branch isolation risk SEC-02. |
| Users (`apps/api/src/modules/users/users.controller.ts:10-12`) | `GET /api/users` (17); `GET /api/users/:id` (24); `PATCH /api/users/:id` (30); `POST /api/users/:id/roles/:roleId` (36); `DELETE /api/users/:id/roles/:roleId` (42); `DELETE /api/users/:id` (48) | JWT + Roles, owner |
| Swagger | Docs configured in `apps/api/src/main.ts:53` | Public docs configuration; not an `@Controller` route |

No unguarded business controller routes were identified in the inspected controller inventory. `GET /api/health`, Swagger, and password login are intentionally public entry points; see SEC-11 and SEC-16. Method-level role overrides should be reviewed carefully because they replace the class-level role metadata.

## Input validation, injection, and HTTP hardening

- Global `ValidationPipe` enables `whitelist`, `forbidNonWhitelisted`, and `transform` (`apps/api/src/main.ts:18-27`). This does not validate untyped `@Body() data: any`; numerous endpoints use `any`, including the client update implicated in SEC-07.
- The history/source scan found no `$queryRawUnsafe` or string-built raw SQL usage.
- No `dangerouslySetInnerHTML`, `innerHTML`, or file-upload interceptor/route was found in the reviewed web/API source. React text rendering is escaped by default; upload validation/storage controls were not applicable to routes found.
- Helmet is enabled and CORS uses a configured exact origin with credentials (`apps/api/src/main.ts:11-14`); no wildcard origin was found.
- No explicit API body-size override or custom error filter was found; framework defaults apply. No evidence of application stack traces intentionally returned was established.
- Nginx sets `X-Frame-Options`, `X-Content-Type-Options`, and legacy `X-XSS-Protection` (`infra/nginx.conf:14-16`); CSP/HSTS are not configured there.

## POS business-logic observations

- Order creation validates positive quantities, nonnegative prices, and nonnegative tax (`apps/api/src/modules/pos/orders/orders.service.ts:98-108`), but add/update paths have validation gaps (SEC-06).
- Completed-order item edits are blocked; void/refund paths have owner/PIN checks. Negative payment handling remains a separate bypass (SEC-05).
- Server-side total recalculation exists in some paths, but client-supplied values are not consistently replaced by authoritative catalog values. SEC-05 and SEC-06 should be addressed before trusting client-computed totals.
- Audit coverage is incomplete for sensitive POS mutations (SEC-14). PIN-protected actions have some audit records.

## PWA, offline, and data-protection operations

- Zustand persists access and refresh tokens in browser storage (`apps/web/src/stores/authStore.ts:25-40`).
- IndexedDB includes client, consent, note, order, and queue data (`apps/web/src/lib/db.ts:294-314`); logout does not clear these records.
- Service worker caches `/api/` responses (`apps/web/vite.config.ts:116-127`); see SEC-09.
- Offline write queue is not bound to the creating user and survives logout; see SEC-10. Server-side idempotency exists in order handling, but replay identity protection is incomplete.
- No automated MySQL backup configuration/script or restore procedure was found in the inspected repository.
- Docker logs are forwarded to local Loki with authentication disabled and seven-day retention; the Loki port is loopback-bound. WebSocket logs include user email/branch/roles; no token/password logging was found in the reviewed code.
- The supplied Nginx configuration is HTTP-only; see SEC-12. Production TLS depends on external deployment configuration.

## Dependency audit

Read-only `npm audit --omit=dev` results reported:

- **API:** 20 advisories total — 9 high and 1 critical.
- **Web:** 11 advisories total — 5 high and 0 critical.

API advisories include `tar` path traversal/file overwrite, `js-yaml`, and `lodash` families. Web advisories include React Router redirect/SSR, `ws`, and `zod` denial-of-service families. No dependency changes were made. Reachability and exploitability were not fully established; update recommendations should be validated against each advisory and the application’s actual dependency use.

## Top 5 things to fix this week

1. Remove all JWT secret fallbacks; require strong, separate secrets and stop deploying dev Compose configuration.
2. Enforce branch boundaries across therapist-profile queries and WebSocket subscriptions.
3. Validate/recompute all payment, price, discount, and tax values on the server; reject negative payments and tax rates.
4. Prevent authenticated API cache leakage and bind/clear offline queues and IndexedDB data on account changes.
5. Apply patched dependency updates for high/critical advisories, after reviewing reachable paths and running the full test/build suite.

## Could not verify

- Actual production secret values, whether any committed development defaults were ever used in a real deployment, and whether credentials were rotated.
- Effective MySQL grants for `spa_user`, production network/TLS topology, reverse-proxy configuration in deployed environments, and container runtime user in a running production deployment.
- Exploitability of every npm advisory in the precise deployed dependency tree; the audit identifies advisory counts/families, not a confirmed exploitable path for every item.
- All arbitrary secret formats in the complete Git history; pattern searches cannot prove absence of secrets.
- Operational backup retention, restore testing, and production log access controls, since no deployed environment or backup service was available for inspection.

## Stage 1 status

Read-only audit complete. No implementation fixes have been made. Stage 2 must wait for explicit user approval and should be limited to the approved findings/phases.
