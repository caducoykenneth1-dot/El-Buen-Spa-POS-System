import { writeFile } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';

const RUNS = 5;
const requiredVariables = [
  'PERF_RECEPTIONIST_EMAIL',
  'PERF_RECEPTIONIST_PASSWORD',
  'PERF_MANAGER_EMAIL',
  'PERF_MANAGER_PASSWORD',
];

const missingVariables = requiredVariables.filter((name) => !process.env[name]);
if (missingVariables.length > 0) {
  throw new Error(`Missing required environment variables: ${missingVariables.join(', ')}`);
}

const apiBaseUrl = new URL(process.env.PERF_API_URL ?? 'http://localhost:3001/api');
if (apiBaseUrl.username || apiBaseUrl.password) {
  throw new Error('PERF_API_URL must not contain credentials');
}
apiBaseUrl.pathname = `${apiBaseUrl.pathname.replace(/\/+$/, '')}/`;

const requestTimeoutMs = Number(process.env.PERF_TIMEOUT_MS ?? 15000);
if (!Number.isSafeInteger(requestTimeoutMs) || requestTimeoutMs <= 0) {
  throw new Error('PERF_TIMEOUT_MS must be a positive integer');
}

function requestApi(endpoint, { method = 'GET', token, body, allowInsecureTls = false } = {}) {
  const url = new URL(endpoint.replace(/^\/+/, ''), apiBaseUrl);
  const transport = url.protocol === 'https:' ? httpsRequest : httpRequest;
  const requestBody = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
  const start = performance.now();

  return new Promise((resolveRequest, rejectRequest) => {
    const request = transport(url, {
      method,
      rejectUnauthorized: url.protocol !== 'https:' || !allowInsecureTls,
      headers: {
        Accept: 'application/json',
        'X-Perf-Query-Metrics': '1',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(requestBody
          ? {
              'Content-Type': 'application/json',
              'Content-Length': requestBody.length,
            }
          : {}),
      },
    }, (response) => {
      const chunks = [];
      const shouldCaptureBody = endpoint === 'auth/login';
      response.on('data', (chunk) => {
        if (shouldCaptureBody) chunks.push(chunk);
      });
      response.on('error', rejectRequest);
      response.on('end', () => {
        const elapsedMs = performance.now() - start;
        const responseBody = shouldCaptureBody
          ? Buffer.concat(chunks).toString('utf8')
          : undefined;
        let json;
        if (responseBody) {
          try {
            json = JSON.parse(responseBody);
          } catch {
            rejectRequest(new Error(`Invalid JSON response from ${endpoint}`));
            return;
          }
        }

        const countHeader = response.headers['x-prisma-query-count'];
        const durationHeader = response.headers['x-prisma-query-duration-ms'];
        resolveRequest({
          status: response.statusCode ?? 0,
          elapsedMs,
          queryCount: countHeader === undefined ? undefined : Number(countHeader),
          queryDurationMs: durationHeader === undefined ? undefined : Number(durationHeader),
          json,
        });
      });
    });

    request.setTimeout(requestTimeoutMs, () => {
      request.destroy(new Error(`Request timed out after ${requestTimeoutMs} ms: ${endpoint}`));
    });
    request.on('error', rejectRequest);
    if (requestBody) request.write(requestBody);
    request.end();
  });
}

function assertSuccessful(response, endpoint) {
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`${endpoint} returned HTTP ${response.status}; response body omitted`);
  }
}

function assertQueryMetrics(response, endpoint) {
  if (!Number.isSafeInteger(response.queryCount) || !Number.isFinite(response.queryDurationMs)) {
    throw new Error(
      `${endpoint} did not return Prisma query metrics. Enable PERF_QUERY_METRICS=true and restart the API.`,
    );
  }
}

function assertRole(loginResponse, acceptedRoles, label) {
  const roles = loginResponse.user?.roles;
  const normalizedRoles = Array.isArray(roles)
    ? roles.map((role) => String(role).toLowerCase())
    : [];
  if (!acceptedRoles.some((role) => normalizedRoles.includes(role))) {
    throw new Error(`The configured ${label} account does not have a required role`);
  }
}

async function login(email, password, label) {
  const response = await requestApi('auth/login', {
    method: 'POST',
    body: { email, password },
    allowInsecureTls: process.env.PERF_ALLOW_INSECURE_TLS === 'true',
  });
  assertSuccessful(response, `${label} login`);

  const accessToken = response.json?.accessToken;
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    throw new Error(`${label} login response did not contain an access token`);
  }

  return { accessToken, response };
}

async function logout(accessToken) {
  const response = await requestApi('auth/logout', {
    method: 'POST',
    token: accessToken,
    allowInsecureTls: process.env.PERF_ALLOW_INSECURE_TLS === 'true',
  });
  assertSuccessful(response, 'Logout');
}

function summarize(endpoint, samples) {
  const times = samples.map((sample) => sample.elapsedMs);
  const queryCounts = samples.map((sample) => sample.queryCount);
  const queryDurations = samples.map((sample) => sample.queryDurationMs);
  const summary = (values) => ({
    min: Math.min(...values),
    avg: values.reduce((total, value) => total + value, 0) / values.length,
    max: Math.max(...values),
  });

  return {
    endpoint,
    runs: samples.length,
    elapsedMs: summary(times),
    prismaQueries: summary(queryCounts),
    prismaQueryDurationMs: summary(queryDurations),
    queryCounts,
  };
}

function printReport(report) {
  const formatRange = ({ min, avg, max }) =>
    `${min.toFixed(2)} / ${avg.toFixed(2)} / ${max.toFixed(2)}`;
  console.log(`Mode: ${report.mode}`);
  console.log('Endpoint | Total ms (min / avg / max) | Prisma queries (min / avg / max)');
  for (const result of report.results) {
    console.log(
      `${result.endpoint} | ${formatRange(result.elapsedMs)} | ${formatRange(result.prismaQueries)}`,
    );
  }
}

const sessions = [];
const samplesByEndpoint = new Map();
let benchmarkError;

async function recordRun(endpoint, token) {
  const response = await requestApi(endpoint, {
    token,
    allowInsecureTls: process.env.PERF_ALLOW_INSECURE_TLS === 'true',
  });
  assertSuccessful(response, endpoint);
  assertQueryMetrics(response, endpoint);
  const samples = samplesByEndpoint.get(endpoint) ?? [];
  samples.push(response);
  samplesByEndpoint.set(endpoint, samples);
}

try {
  for (let run = 0; run < RUNS; run += 1) {
    const session = await login(
      process.env.PERF_RECEPTIONIST_EMAIL,
      process.env.PERF_RECEPTIONIST_PASSWORD,
      'Receptionist',
    );
    sessions.push(session.accessToken);
    assertQueryMetrics(session.response, 'Receptionist login');
    assertRole(session.response.json, ['receptionist', 'front_desk'], 'receptionist');
    const samples = samplesByEndpoint.get('POST /auth/login') ?? [];
    samples.push(session.response);
    samplesByEndpoint.set('POST /auth/login', samples);
  }

  const receptionistToken = sessions[sessions.length - 1];
  const managerSession = await login(
    process.env.PERF_MANAGER_EMAIL,
    process.env.PERF_MANAGER_PASSWORD,
    'Manager',
  );
  sessions.push(managerSession.accessToken);
  assertQueryMetrics(managerSession.response, 'Manager login');
  assertRole(managerSession.response.json, ['manager'], 'manager');

  const receptionistEndpoints = [
    'GET /pos/dashboard',
    'GET /services?active=true&includeVariants=true',
    'GET /products?active=true&includeVariants=true',
    'GET /clients',
    'GET /appointments',
    'GET /orders',
  ];

  for (const endpoint of receptionistEndpoints) {
    const [method, path] = endpoint.split(' ', 2);
    for (let run = 0; run < RUNS; run += 1) {
      const response = await requestApi(path, {
        method,
        token: receptionistToken,
        allowInsecureTls: process.env.PERF_ALLOW_INSECURE_TLS === 'true',
      });
      assertSuccessful(response, endpoint);
      assertQueryMetrics(response, endpoint);
      const samples = samplesByEndpoint.get(endpoint) ?? [];
      samples.push(response);
      samplesByEndpoint.set(endpoint, samples);
    }
  }

  for (let run = 0; run < RUNS; run += 1) {
    await recordRun('GET /reports/dashboard', managerSession.accessToken);
  }
} catch (error) {
  benchmarkError = error;
} finally {
  const cleanupErrors = [];
  for (const accessToken of sessions.reverse()) {
    try {
      await logout(accessToken);
    } catch (error) {
      cleanupErrors.push(error);
    }
  }

  if (cleanupErrors.length > 0) {
    benchmarkError ??= new Error(
      `${cleanupErrors.length} benchmark session(s) could not be logged out`,
    );
  }
}

if (benchmarkError) throw benchmarkError;

const report = {
  mode: process.env.PERF_MODE ?? 'unspecified',
  apiOrigin: apiBaseUrl.origin,
  measuredAt: new Date().toISOString(),
  runsPerEndpoint: RUNS,
  results: [...samplesByEndpoint.entries()].map(([endpoint, samples]) =>
    summarize(endpoint, samples),
  ),
};

printReport(report);
if (process.env.PERF_OUTPUT_FILE) {
  const outputPath = resolve(process.env.PERF_OUTPUT_FILE);
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
  console.log(`Metrics saved to ${outputPath}`);
}
