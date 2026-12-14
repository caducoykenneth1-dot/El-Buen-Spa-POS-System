import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const requiredVariables = ['PERF_RECEPTIONIST_EMAIL', 'PERF_RECEPTIONIST_PASSWORD'];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);
if (missingVariables.length > 0) {
  throw new Error(`Missing required environment variables: ${missingVariables.join(', ')}`);
}
if (typeof WebSocket === 'undefined') {
  throw new Error('This script requires a Node.js runtime with the WebSocket global');
}

const webUrl = new URL(process.env.PERF_WEB_URL ?? 'http://localhost:5173');
if (webUrl.username || webUrl.password) {
  throw new Error('PERF_WEB_URL must not contain credentials');
}
const posPath = process.env.PERF_POS_PATH ?? '/pos';
const posUrl = new URL(posPath, webUrl);
const cdpUrl = new URL(process.env.PERF_CDP_URL ?? 'http://localhost:9222');
const settleMs = Number(process.env.PERF_BROWSER_SETTLE_MS ?? 2000);
if (!Number.isSafeInteger(settleMs) || settleMs < 0) {
  throw new Error('PERF_BROWSER_SETTLE_MS must be a non-negative integer');
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Browser debugging endpoint returned HTTP ${response.status}`);
  }
  return response.json();
}

function connectDebugger(webSocketUrl) {
  return new Promise((resolveConnection, rejectConnection) => {
    const socket = new WebSocket(webSocketUrl);
    const pending = new Map();
    const eventHandlers = new Map();
    let nextId = 0;

    socket.addEventListener('open', () => {
      resolveConnection({
        close: () => socket.close(),
        on(method, handler) {
          const handlers = eventHandlers.get(method) ?? new Set();
          handlers.add(handler);
          eventHandlers.set(method, handlers);
          return () => handlers.delete(handler);
        },
        send(method, params = {}) {
          const id = ++nextId;
          return new Promise((resolveCommand, rejectCommand) => {
            const timeout = setTimeout(() => {
              pending.delete(id);
              rejectCommand(new Error(`Browser command timed out: ${method}`));
            }, 30000);
            pending.set(id, { resolve: resolveCommand, reject: rejectCommand, timeout });
            socket.send(JSON.stringify({ id, method, params }));
          });
        },
      });
    });

    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id !== undefined) {
        const command = pending.get(message.id);
        if (!command) return;
        clearTimeout(command.timeout);
        pending.delete(message.id);
        if (message.error) {
          command.reject(new Error(`Browser command failed: ${message.error.message}`));
        } else {
          command.resolve(message.result ?? {});
        }
        return;
      }

      for (const handler of eventHandlers.get(message.method) ?? []) {
        handler(message.params);
      }
    });

    socket.addEventListener('error', () => rejectConnection(new Error('Browser debugger connection failed')));
    socket.addEventListener('close', () => {
      for (const command of pending.values()) {
        clearTimeout(command.timeout);
        command.reject(new Error('Browser debugger connection closed'));
      }
      pending.clear();
    });
  });
}

async function evaluate(debuggerSession, expression) {
  const result = await debuggerSession.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error('Browser page evaluation failed');
  }
  return result.result?.value;
}

async function navigate(debuggerSession, url) {
  const loaded = new Promise((resolveLoaded, rejectLoaded) => {
    const timeout = setTimeout(() => rejectLoaded(new Error('Browser page load timed out')), 45000);
    const unsubscribe = debuggerSession.on('Page.loadEventFired', () => {
      clearTimeout(timeout);
      unsubscribe();
      resolveLoaded();
    });
  });
  await debuggerSession.send('Page.navigate', { url: url.toString() });
  await loaded;
}

const lcpObserver = `(() => {
  window.__spaPosPerfLcp = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__spaPosPerfLcp = entry.startTime;
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
})();`;

const target = await fetchJson(new URL('/json/new?about:blank', cdpUrl), { method: 'PUT' });
let debuggerSession;
let accessToken;
let result;
let scriptRequests = 0;
let scriptBytesTransferred = 0;
let benchmarkError;

try {
  debuggerSession = await connectDebugger(target.webSocketDebuggerUrl);
  await debuggerSession.send('Page.enable');
  await debuggerSession.send('Runtime.enable');
  await debuggerSession.send('Network.enable');
  await debuggerSession.send('Network.setCacheDisabled', { cacheDisabled: true });
  await debuggerSession.send('Network.setBypassServiceWorker', { bypass: true });
  await debuggerSession.send('Page.addScriptToEvaluateOnNewDocument', { source: lcpObserver });
  await navigate(debuggerSession, new URL('/login', webUrl));

  const credentials = JSON.stringify(JSON.stringify({
    email: process.env.PERF_RECEPTIONIST_EMAIL,
    password: process.env.PERF_RECEPTIONIST_PASSWORD,
  }));
  const loginResult = await evaluate(debuggerSession, `fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: ${credentials}
  }).then(async response => {
    const data = await response.json();
    if (!response.ok) return { ok: false, status: response.status };
    const roles = (data.user?.roles || []).map(role => String(role).toLowerCase());
    if (!roles.some(role => role === 'receptionist' || role === 'front_desk')) {
      return { ok: false, status: 403 };
    }
    const state = {
      user: data.user,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      isAuthenticated: true
    };
    localStorage.setItem('spa-pos-auth', JSON.stringify({ state, version: 0 }));
    return { ok: true, accessToken: data.accessToken };
  })`);

  if (!loginResult?.ok || typeof loginResult.accessToken !== 'string') {
    throw new Error(`Browser receptionist login failed with HTTP ${loginResult?.status ?? 'unknown'}`);
  }
  accessToken = loginResult.accessToken;

  await debuggerSession.send('Network.clearBrowserCache');
  const scriptRequestTypes = new Map();
  const stopResponseListener = debuggerSession.on('Network.responseReceived', (event) => {
    if (event.type === 'Script') scriptRequestTypes.set(event.requestId, true);
  });
  const stopFinishedListener = debuggerSession.on('Network.loadingFinished', (event) => {
    if (!scriptRequestTypes.has(event.requestId)) return;
    scriptRequests += 1;
    scriptBytesTransferred += event.encodedDataLength ?? 0;
  });
  const stopFailedListener = debuggerSession.on('Network.loadingFailed', (event) => {
    scriptRequestTypes.delete(event.requestId);
  });

  await debuggerSession.send('Page.addScriptToEvaluateOnNewDocument', { source: lcpObserver });
  await navigate(debuggerSession, posUrl);
  await new Promise((resolveDelay) => setTimeout(resolveDelay, settleMs));

  const pageMetrics = await evaluate(debuggerSession, `({
    path: location.pathname,
    lcpMs: window.__spaPosPerfLcp,
    title: document.title
  })`);
  if (pageMetrics?.path !== posUrl.pathname) {
    throw new Error('Browser did not remain on the configured POS route');
  }
  if (!Number.isFinite(pageMetrics.lcpMs) || pageMetrics.lcpMs <= 0) {
    throw new Error('Browser did not report a Largest Contentful Paint entry');
  }

  result = {
    mode: process.env.PERF_MODE ?? 'unspecified',
    webOrigin: webUrl.origin,
    posPath: pageMetrics.path,
    lcpMs: pageMetrics.lcpMs,
    jsRequests: scriptRequests,
    jsBytesTransferred: scriptBytesTransferred,
    measuredAt: new Date().toISOString(),
  };

  stopResponseListener();
  stopFinishedListener();
  stopFailedListener();
} catch (error) {
  benchmarkError = error;
} finally {
  if (debuggerSession && accessToken) {
    try {
      await evaluate(debuggerSession, `(async () => {
        let loggedOut = false;
        try {
          const response = await fetch('/api/auth/logout', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + ${JSON.stringify(accessToken)} }
          });
          loggedOut = response.ok;
        } finally {
          localStorage.removeItem('spa-pos-auth');
        }
        if (!loggedOut) throw new Error('Logout request failed');
        return true;
      })()`).then((loggedOut) => {
        if (!loggedOut) throw new Error('Logout request failed');
      });
    } catch {
      benchmarkError ??= new Error('Could not clean up the browser benchmark login session');
    }
  }
  debuggerSession?.close();
  await fetch(new URL(`/json/close/${target.id}`, cdpUrl)).catch(() => undefined);
}

if (benchmarkError) throw benchmarkError;

console.log(`Mode: ${result.mode}`);
console.log(`POS LCP: ${result.lcpMs.toFixed(2)} ms`);
console.log(`POS JavaScript transferred: ${result.jsBytesTransferred} bytes across ${result.jsRequests} script requests`);

if (process.env.PERF_OUTPUT_FILE) {
  const outputPath = resolve(process.env.PERF_OUTPUT_FILE);
  await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' });
  console.log(`Metrics saved to ${outputPath}`);
}
