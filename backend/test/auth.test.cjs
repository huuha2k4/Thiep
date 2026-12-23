const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const net = require('node:net');
const { setTimeout: sleep } = require('node:timers/promises');
const { test } = require('node:test');
const { JwtService } = require('@nestjs/jwt');
const { Client } = require('pg');

const databaseUrl = process.env.TEST_DATABASE_URL;
const origin = 'http://localhost:5173';
const [ipPartA, ipPartB] = randomBytes(2);
const testIp = '198.18.' + ipPartA + '.' + ipPartB;
const accessSecret = randomBytes(48).toString('base64url');
const refreshSecret = randomBytes(48).toString('base64url');

async function reservePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function start(port, overrides = {}) {
  const child = spawn(process.execPath, ['dist/main.js'], {
    env: {
      ...process.env, DATABASE_URL: databaseUrl, PORT: String(port), HOST: '127.0.0.1',
      NODE_ENV: 'test', CORS_ORIGINS: origin, JWT_ACCESS_SECRET: accessSecret,
      JWT_REFRESH_SECRET: refreshSecret, JWT_ACCESS_TTL_SECONDS: '30', JWT_REFRESH_TTL_SECONDS: '180',
      SWAGGER_ENABLED: 'true', TRUST_PROXY: 'loopback', COOKIE_SAME_SITE: 'lax', ...overrides,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => { logs += chunk.toString(); });
  }
  for (let attempt = 0; attempt < 300 && child.exitCode === null; attempt++) {
    try {
      if ((await fetch('http://127.0.0.1:' + port + '/api/v1/health', { signal: AbortSignal.timeout(2000) })).ok) {
        return child;
      }
    } catch {
      // The process is still binding the port.
    }
    await sleep(100);
  }
  await stop(child);
  assert.fail('Standalone process did not become ready.\n' + logs);
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

async function call(port, path, { method = 'GET', body, cookie, token, headers = {} } = {}) {
  const requestHeaders = { Origin: origin, 'X-Forwarded-For': testIp, ...headers };
  if (method === 'POST' && !('X-Thiep-Request' in requestHeaders)) requestHeaders['X-Thiep-Request'] = '1';
  if (body) requestHeaders['Content-Type'] = 'application/json';
  if (cookie) requestHeaders.Cookie = cookie;
  if (token) requestHeaders.Authorization = 'Bearer ' + token;
  const response = await fetch('http://127.0.0.1:' + port + '/api/v1' + path, {
    method, headers: requestHeaders, body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: response.status, headers: response.headers,
    json: response.status === 204 ? undefined : await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
}

test('Authentication against migrated PostgreSQL', { skip: !databaseUrl, timeout: 120_000 }, async (t) => {
  const db = new Client({ connectionString: databaseUrl });
  await db.connect();
  let first;
  let second;
  const port = await reservePort();
  const peer = await reservePort();
  const email = 'phase1-' + randomUUID() + '@example.com';
  const password = 'Mật khẩu dài '.repeat(20);
  const login = (instance = port, input = { email, password }) =>
    call(instance, '/auth/login', { method: 'POST', body: input });
  const refresh = (cookie, instance = port) => call(instance, '/auth/refresh', { method: 'POST', cookie });
  const register = (body) => call(port, '/auth/register', { method: 'POST', body });
  const currentUser = (token) => call(port, '/users/me', { token });
  const input = { email: '  ' + email.toUpperCase() + '  ', password, fullName: '  Nguyễn Minh Anh  ' };
  let user;
  let session;
  let rotated;

  try {
    first = await start(port, { JWT_ACCESS_TTL_SECONDS: '2' });
    second = await start(peer, { NODE_ENV: 'production', CORS_ORIGINS: 'https://thiep.example.test' });

    await t.test('Health, OpenAPI, CORS, no-store, CSRF and private guard', async () => {
      const health = await call(port, '/health');
      assert.deepEqual(health.json, { data: { status: 'ok', database: 'up' } });
      assert.equal(health.headers.get('access-control-allow-origin'), origin);
      assert.match(health.headers.get('cache-control'), /no-store/);
      assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
      const docs = await call(port, '/docs-json');
      assert.ok(docs.json.paths['/api/v1/auth/refresh']);
      const preflight = await call(port, '/auth/login', {
        method: 'OPTIONS',
        headers: { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'x-thiep-request' },
      });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
      const wrongOrigin = await call(port, '/auth/login', {
        method: 'POST', headers: { Origin: 'https://example.invalid' }, body: input,
      });
      assert.equal(wrongOrigin.status, 403);
      assert.equal(wrongOrigin.headers.get('access-control-allow-origin'), null);
      const missingHeader = await call(port, '/auth/refresh', { method: 'POST', headers: { 'X-Thiep-Request': '' } });
      assert.equal(missingHeader.status, 403);
      assert.equal((await currentUser()).status, 401);
    });

    await t.test('Registration, validation, duplicate email, and reject role/status input', async () => {
      assert.equal((await register({ ...input, email: 'broken' })).status, 400);
      assert.equal((await register({ ...input, password: 'short' })).status, 400);
      assert.equal((await register({ ...input, role: 'ADMIN', status: 'DISABLED' })).status, 400);
      const result = await register(input);
      assert.equal(result.status, 201);
      user = result.json.data;
      assert.equal(user.email, email);
      assert.equal(user.fullName, 'Nguyễn Minh Anh');
      assert.equal(user.role, 'USER');
      assert.equal(user.status, 'ACTIVE');
      assert.equal(user.passwordHash, undefined);
      assert.equal((await register(input)).status, 409);
      const stored = await db.query('SELECT password_hash FROM users WHERE id = $1', [user.id]);
      assert.match(stored.rows[0].password_hash, /^\$argon2id\$/);
    });

    await t.test('Login, wrong password, disabled account, cookie and token expiry', async () => {
      assert.equal((await login(port, { email, password: 'incorrect-password' })).status, 401);
      await db.query("UPDATE users SET status = 'DISABLED' WHERE id = $1", [user.id]);
      assert.equal((await login()).status, 401);
      await db.query("UPDATE users SET status = 'ACTIVE' WHERE id = $1", [user.id]);
      session = await login();
      assert.equal(session.status, 200);
      assert.equal(session.json.data.refreshToken, undefined);
      assert.match(session.headers.get('set-cookie'), /Path=\/api\/v1\/auth;.*HttpOnly; SameSite=Lax/);
      assert.equal((await currentUser(session.json.data.accessToken)).json.data.id, user.id);
      const production = await call(peer, '/auth/login', {
        method: 'POST', body: { email, password }, headers: { Origin: 'https://thiep.example.test' },
      });
      assert.equal(production.status, 200);
      assert.match(production.headers.get('set-cookie'), /; Secure;/);
      await sleep(2300);
      assert.equal((await currentUser(session.json.data.accessToken)).status, 401);
    });

    await t.test('Refresh is atomic across two processes and rejects rotated and expired tokens', async () => {
      const [a, b] = await Promise.all([
        refresh(session.cookie),
        call(peer, '/auth/refresh', {
          method: 'POST', cookie: session.cookie, headers: { Origin: 'https://thiep.example.test' },
        }),
      ]);
      assert.deepEqual([a.status, b.status].sort(), [200, 401]);
      rotated = [a, b].find((result) => result.status === 200);
      assert.notEqual(rotated.cookie, session.cookie);
      assert.equal([a, b].find((result) => result.status === 401).cookie, undefined);
      assert.equal((await refresh(session.cookie)).status, 401);

      const another = await login();
      const token = another.cookie.slice(another.cookie.indexOf('=') + 1);
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      const { rows } = await db.query('SELECT refresh_token_hash FROM sessions WHERE id = $1', [payload.sid]);
      assert.match(rows[0].refresh_token_hash, /^[0-9a-f]{64}$/);
      const expiredToken = new JwtService().sign({ ...payload, exp: Math.floor(Date.now() / 1000) - 1 }, {
        secret: refreshSecret, algorithm: 'HS256',
      });
      assert.equal((await refresh('thiep_refresh=' + expiredToken)).status, 401);
      const result = await db.query('UPDATE sessions SET created_at = to_timestamp(0), expires_at = to_timestamp(1) WHERE id = $1', [payload.sid]);
      assert.equal(result.rowCount, 1);
      assert.equal((await refresh(another.cookie)).status, 401);
    });

    await t.test('Restore after process restart, disable existing access, logout and revoke', async () => {
      await stop(first);
      first = await start(port);
      const restored = await refresh(rotated.cookie);
      assert.equal(restored.status, 200);
      const access = restored.json.data.accessToken;
      await db.query("UPDATE users SET status = 'DISABLED' WHERE id = $1", [user.id]);
      assert.equal((await currentUser(access)).status, 401);
      assert.equal((await refresh(restored.cookie)).status, 401);
      await db.query("UPDATE users SET status = 'ACTIVE', role = 'ADMIN' WHERE id = $1", [user.id]);
      assert.equal((await currentUser(access)).json.data.role, 'ADMIN');
      const logout = await call(port, '/auth/logout', { method: 'POST', cookie: restored.cookie });
      assert.equal(logout.status, 200);
      assert.match(logout.headers.get('set-cookie'), /^thiep_refresh=;/);
      assert.equal((await refresh(restored.cookie)).status, 401);
      assert.equal((await currentUser(access)).status, 401);
    });

    await t.test('Profile update and password change invalidate all existing sessions', async () => {
      const active = await login();
      const otherLogin = await login();
      const token = active.json.data.accessToken;
      const update = (path, body, bearer = token) => call(port, path, { method: 'PATCH', body, token: bearer });
      const nextEmail = 'changed-' + randomUUID() + '@example.com';
      assert.equal((await update('/users/me', { fullName: 'Mai Anh' }, null)).status, 401);
      assert.equal((await update('/users/me', { status: 'ACTIVE' })).status, 400);
      assert.equal((await update('/users/me', { email: nextEmail })).json.error.code, 'INVALID_CURRENT_PASSWORD');
      const profile = await update('/users/me', { fullName: '  Mai Anh  ', email: nextEmail.toUpperCase(), currentPassword: password });
      assert.equal(profile.status, 200);
      assert.equal(profile.json.data.fullName, 'Mai Anh');
      assert.equal(profile.json.data.email, nextEmail);
      assert.equal((await currentUser(token)).json.data.email, nextEmail);
      const nextPassword = 'A new long test password';
      assert.equal((await update('/users/me/password', { currentPassword: 'wrong', newPassword: nextPassword })).json.error.code, 'INVALID_CURRENT_PASSWORD');
      assert.equal((await update('/users/me/password', { currentPassword: password, newPassword: password })).json.error.code, 'PASSWORD_UNCHANGED');
      const result = await update('/users/me/password', { currentPassword: password, newPassword: nextPassword });
      assert.equal(result.status, 200);
      assert.equal(result.json.data.reauthenticate, true);
      assert.match(result.headers.get('set-cookie'), /^thiep_refresh=;/);
      for (const old of [active, otherLogin]) {
        assert.equal((await currentUser(old.json.data.accessToken)).status, 401);
        assert.equal((await refresh(old.cookie)).status, 401);
      }
      assert.equal((await login(port, { email: nextEmail, password })).status, 401);
      assert.equal((await login(port, { email: nextEmail, password: nextPassword })).status, 200);
    });

    await t.test('Rate limit is shared between instances', async () => {
      const invalid = { fullName: '', email: '', password: '' };
      let response;
      for (let attempt = 0; attempt < 11; attempt++) {
        const onPeer = attempt % 2 === 1;
        response = await call(onPeer ? peer : port, '/auth/register', {
          method: 'POST', body: invalid, headers: { Origin: onPeer ? 'https://thiep.example.test' : origin },
        });
      }
      assert.equal(response.status, 429);
      assert.ok(Number(response.headers.get('retry-after')) > 0);
    });
  } finally {
    await Promise.all([stop(first), stop(second)]);
    if (user) await db.query('DELETE FROM users WHERE id = $1', [user.id]);
    await db.end();
  }
});
