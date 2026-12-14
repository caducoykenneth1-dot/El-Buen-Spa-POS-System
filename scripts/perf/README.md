# POS performance benchmark

These scripts run locally against the POS API and browser. They do not print credentials, tokens, customer response bodies, or SQL text. The API benchmark logs out every successful benchmark login in a `finally` cleanup; login calls update the test account's last-login timestamp and create then revoke refresh sessions.

## Required environment

Set these variables in the local shell only; do not commit them:

- `PERF_RECEPTIONIST_EMAIL`
- `PERF_RECEPTIONIST_PASSWORD`
- `PERF_MANAGER_EMAIL`
- `PERF_MANAGER_PASSWORD`
- `PERF_QUERY_METRICS=true` for the API process

`PERF_API_URL` defaults to `http://localhost:3001/api`; `PERF_WEB_URL` defaults to `http://localhost:5173`. Set `PERF_MODE=dev` or `prod` to label the output. `PERF_OUTPUT_FILE` optionally saves metric-only JSON to a new file. `PERF_ALLOW_INSECURE_TLS=true` is only for local testing with a self-signed certificate.

The API emits Prisma query-event metrics only when `PERF_QUERY_METRICS=true` and a request includes `X-Perf-Query-Metrics: 1`. It returns only query count and cumulative query duration headers; query text and parameters are not logged. The default Compose value is false.

## Run API measurements

The benchmark sends five receptionist login requests, then five requests each to the receptionist POS dashboard, services, products, clients, appointments, and orders endpoints. It logs in once as the manager for setup, measures the report dashboard five times, then logs out all successful sessions.

Enable the instrumentation and restart the API before benchmarking:

```powershell
$env:PERF_QUERY_METRICS = "true"
$env:COMPOSE_FILE = "docker-compose.yml;docker-compose.override.yml"
docker compose up -d --force-recreate api
$env:PERF_MODE = "dev"
$env:PERF_API_URL = "http://localhost:3001/api"
node scripts/perf/benchmark.mjs
```

For production, stop the dev stack without removing its data, then start the base and production Compose files using the same project name, database credentials, and named MySQL volume:

```powershell
docker compose down
$env:COMPOSE_FILE = "docker-compose.yml;docker-compose.prod.yml"
$env:PERF_QUERY_METRICS = "true"
docker compose up --build -d
$env:PERF_MODE = "prod"
$env:PERF_API_URL = "https://localhost/api"
node scripts/perf/benchmark.mjs
```

Production Compose requires `TLS_CERTS_DIR` to point to a directory containing `fullchain.pem` and `privkey.pem`. Use a valid local certificate where possible; only set `PERF_ALLOW_INSECURE_TLS=true` to bypass verification for a local self-signed benchmark certificate. Do not use that option for a deployed service. Never use `docker compose down -v` when preserving the benchmark database.

## Browser load measurement

Start a dedicated local Chromium/Chrome/Edge instance with remote debugging enabled on port 9222 and a separate temporary browser profile. Do not use a personal browser profile. For a self-signed local production certificate, the browser may need its local-only ignore-certificate-errors option.

Set `PERF_RECEPTIONIST_EMAIL` and `PERF_RECEPTIONIST_PASSWORD`, then run:

```powershell
$env:PERF_MODE = "dev"
$env:PERF_WEB_URL = "http://localhost:5173"
node scripts/perf/browser-load.mjs
```

For production, use `PERF_WEB_URL=https://localhost`. The script authenticates through the app origin, loads `/pos`, records LCP and transferred JavaScript bytes, logs out, clears the benchmark browser's persisted auth state, and closes its page target. `PERF_CDP_URL` overrides the debugging endpoint; `PERF_POS_PATH` and `PERF_BROWSER_SETTLE_MS` can override the default route and post-load settling interval.
