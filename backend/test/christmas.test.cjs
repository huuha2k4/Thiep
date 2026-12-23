const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { createServer } = require('node:net');
const { setTimeout: sleep } = require('node:timers/promises');
const { test } = require('node:test');
const { Client } = require('pg');
const sharp = require('sharp');
const { DeleteObjectCommand, S3Client } = require('@aws-sdk/client-s3');
const { readFileSync } = require('node:fs');
const { parse } = require('dotenv');

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const tigrisEnabled = process.env.TEST_TIGRIS === '1';
const origin = 'http://localhost:5173';
const password = 'Christmas test credentials';
const [a, b] = randomBytes(2);
const forwardedIp = '198.19.' + a + '.' + b;
const jwtEnvironment = {
  JWT_ACCESS_SECRET: randomBytes(48).toString('base64url'),
  JWT_REFRESH_SECRET: randomBytes(48).toString('base64url'),
};

async function start(overrides = {}) {
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const { port } = reservation.address();
  await new Promise((resolve) => reservation.close(resolve));
  const child = spawn(process.execPath, [process.env.TEST_BACKEND_ENTRYPOINT || 'dist/main.js'], {
    env: {
      ...process.env, ...jwtEnvironment, NODE_ENV: 'test', HOST: '127.0.0.1', PORT: String(port),
      DATABASE_URL: testDatabaseUrl, TRUST_PROXY: 'loopback', CORS_ORIGINS: origin,
      JWT_ACCESS_TTL_SECONDS: '900', JWT_REFRESH_TTL_SECONDS: '7200',
      ...overrides,
    },
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  let logs = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { logs += chunk.toString(); });
  const base = 'http://127.0.0.1:' + port + '/api/v1';
  for (let attempt = 0; attempt < 180 && child.exitCode === null; attempt++) {
    try {
      if ((await fetch(base + '/health', { signal: AbortSignal.timeout(4000) })).ok) return { child, base };
    } catch {
      // Wait for the service to start listening.
    }
    await sleep(150);
  }
  await stop({ child });
  assert.fail('Backend did not become healthy.\n' + logs);
}

async function stop(instance) {
  const child = instance?.child;
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const done = once(child, 'exit');
  child.kill();
  await done;
}

async function call(instance, method, path, token, body) {
  const headers = { Origin: origin, 'X-Thiep-Request': '1', 'X-Forwarded-For': forwardedIp };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const result = await fetch(instance.base + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30_000),
  });
  return { status: result.status, ...await result.json() };
}

async function account(instance, emails) {
  const email = 'christmas-e2e-' + randomUUID() + '@example.com';
  emails.push(email);
  assert.equal((await call(instance, 'POST', '/auth/register', null, {
    email, password, fullName: 'Người dùng kiểm thử',
  })).status, 201);
  const login = await call(instance, 'POST', '/auth/login', null, { email, password });
  assert.equal(login.status, 200);
  return login.data.accessToken;
}

async function upload(url, headers, bytes) {
  const response = await fetch(url, { method: 'PUT', headers, body: bytes, signal: AbortSignal.timeout(20_000) });
  await response.body?.cancel();
  return response.status;
}

async function browserCheck(publicUrl, imageUrl) {
  if (!process.env.TEST_PLAYWRIGHT_MODULE || !process.env.TEST_BROWSER_PATH) return;
  const { chromium } = require(process.env.TEST_PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({
    executablePath: process.env.TEST_BROWSER_PATH,
    headless: true, args: ['--disable-gpu', '--no-first-run'],
  });
  try {
    const page = await browser.newPage();
    const response = await page.goto(publicUrl);
    assert.equal(response.status(), 200);
    assert.equal((await response.json()).data.content.greetingTitle, 'Một lời chúc Giáng sinh');
    assert.deepEqual(await page.context().cookies(), []);
    const image = await page.goto(imageUrl).catch(() => assert.fail('Browser could not load the signed image.'));
    assert.equal(image.status(), 200);
  } finally {
    await browser.close();
  }
}

async function browserUpload(url, headers, bytes) {
  const { chromium } = require(process.env.TEST_PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({
    executablePath: process.env.TEST_BROWSER_PATH, headless: true,
    args: ['--disable-gpu', '--no-first-run'],
  });
  try {
    const page = await browser.newPage();
    const pageUrl = origin + '/thiep-cors-test';
    await page.route(pageUrl, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await page.goto(pageUrl);
    return await page.evaluate(async ({ url, headers, bytes }) => {
      try {
        const response = await fetch(url, {
          method: 'PUT', headers, credentials: 'omit', body: Uint8Array.from(bytes),
        });
        return response.status;
      } catch {
        return 0;
      }
    }, { url, headers, bytes: Array.from(bytes) });
  } finally {
    await browser.close();
  }
}

test('Christmas cards, ownership and direct upload to Tigris', {
  skip: !testDatabaseUrl || !tigrisEnabled, timeout: 180_000,
}, async () => {
  const db = new Client({ connectionString: testDatabaseUrl });
  const emails = [];
  const testCards = [];
  let api;
  let unavailable;
  let owner;
  await db.connect();
  try {
    const catalog = [
      { key: 'winter-piano', label: 'Piano mùa đông', url: 'https://music.example.test/piano.mp3' },
      { key: 'winter-waltz', label: 'Valse mùa đông', objectKey: 'music/winter-waltz.mp3' },
    ];
    api = await start({ MUSIC_CATALOG_JSON: JSON.stringify(catalog), CHRISTMAS_MUSIC_URL: '' });
    unavailable = await start({ AWS_ENDPOINT_URL: 'http://127.0.0.1:1' });
    owner = await account(api, emails);
    const other = await account(api, emails);
    assert.equal((await call(api, 'GET', '/admin/users', owner)).status, 403);
    assert.equal((await call(api, 'GET', '/admin/music', other)).status, 403);
    const create = (token, body = {}) => call(api, 'POST', '/cards', token, { templateKey: 'christmas-01', ...body });
    const templates = await call(api, 'GET', '/templates');
    assert.equal(templates.data[0].key, 'christmas-01');
    const [piano, waltz] = templates.data[0].musicOptions;
    assert.equal(piano.previewUrl, catalog[0].url);
    assert.equal(waltz.key, catalog[1].key);
    assert.ok(new URL(waltz.previewUrl).pathname.endsWith('/music/winter-waltz.mp3'));
    assert.equal((await call(api, 'GET', '/templates/christmas-01')).data.version, 1);
    assert.equal((await call(api, 'GET', '/templates/unknown')).status, 404);
    assert.equal((await call(api, 'GET', '/cards')).status, 401);

    const draft = await create(owner);
    assert.equal(draft.status, 201);
    assert.equal(draft.data.status, 'DRAFT');
    testCards.push([draft.data.id, owner]);
    const ownerPath = '/cards/' + draft.data.id;
    const publicPath = '/public/cards/' + draft.data.slug;
    const otherCard = await create(other, { title: 'Thiệp khác' });
    assert.equal(otherCard.status, 201);
    testCards.push([otherCard.data.id, other]);
    const otherPath = '/cards/' + otherCard.data.id;
    const list = await call(api, 'GET', '/cards?limit=1&offset=0', owner);
    assert.equal(list.data.total, 1);
    assert.equal(list.data.items[0].id, draft.data.id);
    assert.ok(!('content' in list.data.items[0]));
    assert.equal((await call(api, 'GET', publicPath)).status, 404);
    assert.equal((await call(api, 'POST', ownerPath + '/publish', owner)).error.code, 'CARD_INCOMPLETE');

    for (const [method, path] of [
      ['GET', ownerPath], ['PATCH', ownerPath], ['DELETE', ownerPath],
      ['POST', ownerPath + '/publish'], ['POST', ownerPath + '/unpublish'],
    ]) {
      assert.equal((await call(api, method, path, other, method === 'PATCH' ? { title: 'Unauthorized' } : undefined)).status, 404);
    }
    assert.equal((await call(api, 'PATCH', ownerPath, owner, { content: { message: '<script>text</script>' } })).status, 400);
    assert.equal((await call(api, 'PATCH', ownerPath, owner, { content: { arbitrary: 'x' } })).status, 400);
    const validContent = {
      greetingTitle: 'Một lời chúc Giáng sinh',
      message: 'Chúc bạn một đêm Noel bình an.\nGiữ ấm nhé!', floatingMessages: ['Merry Christmas!'],
    };
    assert.equal((await call(api, 'PATCH', ownerPath, owner, { title: 'Noel', content: validContent })).status, 200);

    const png = await sharp({ create: { width: 6, height: 6, channels: 3, background: '#b35162' } }).png().toBuffer();
    async function uploadAvatar(bytes) {
      const form = new globalThis.FormData();
      form.append('file', new globalThis.Blob([bytes], { type: 'image/png' }), 'avatar.png');
      const response = await fetch(api.base + '/users/me/avatar', {
        method: 'POST', body: form, headers: { Origin: origin, Authorization: 'Bearer ' + owner },
        signal: AbortSignal.timeout(30_000),
      });
      return { status: response.status, ...await response.json() };
    }
    try {
      assert.equal((await uploadAvatar(Buffer.from('not an image'))).status, 422);
      const first = await uploadAvatar(png);
      assert.equal(first.status, 201);
      const firstImage = await fetch(first.data.avatarUrl);
      assert.equal(firstImage.status, 200);
      assert.equal((await sharp(Buffer.from(await firstImage.arrayBuffer())).metadata()).format, 'webp');
      const second = await uploadAvatar(png);
      assert.equal(second.status, 201);
      assert.ok(new URL(second.data.avatarUrl).pathname !== new URL(first.data.avatarUrl).pathname);
      const profile = await call(api, 'GET', '/users/me', owner);
      assert.ok(new URL(profile.data.avatarUrl).pathname === new URL(second.data.avatarUrl).pathname);
      const removed = await fetch(first.data.avatarUrl);
      assert.ok([403, 404].includes(removed.status));
      await removed.body?.cancel();
    } finally {
      const result = await db.query('SELECT id, avatar_url FROM users WHERE email=$1', [emails[0]]);
      const avatar = result.rows[0];
      if (avatar?.avatar_url?.startsWith('tigris:avatars/' + avatar.id + '/')) {
        const env = { ...parse(readFileSync('.env')), ...process.env };
        const storage = new S3Client({
          endpoint: env.AWS_ENDPOINT_URL, region: env.AWS_REGION || 'auto',
          credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
        });
        try {
          await storage.send(new DeleteObjectCommand({
            Bucket: env.TIGRIS_BUCKET_NAME || 'thiep-storage', Key: avatar.avatar_url.slice('tigris:'.length),
          }));
        } finally {
          storage.destroy();
        }
      }
    }
    async function uploadViaBackend(token, bytes, instance = api) {
      const form = new globalThis.FormData();
      form.append('file', new globalThis.Blob([bytes], { type: 'image/png' }), 'fixture.png');
      form.append('originalFilename', 'Ảnh Giáng sinh.png');
      return fetch(instance.base + ownerPath + '/media', {
        method: 'POST', body: form,
        headers: { Origin: origin, Authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(30_000),
      });
    }
    const forbiddenProxyUpload = await uploadViaBackend(other, png);
    assert.equal(forbiddenProxyUpload.status, 404);
    await forbiddenProxyUpload.body?.cancel();
    const invalidProxyUpload = await uploadViaBackend(owner, Buffer.from('not an image'));
    assert.equal(invalidProxyUpload.status, 422);
    await invalidProxyUpload.body?.cancel();
    const backendUpload = await uploadViaBackend(owner, png);
    assert.equal(backendUpload.status, 201);
    const serverMedia = (await backendUpload.json()).data;
    assert.equal(serverMedia.status, 'READY');
    assert.equal(serverMedia.originalFilename, 'Ảnh Giáng sinh.png');
    const serverImage = await fetch(serverMedia.url);
    assert.equal(serverImage.status, 200);
    assert.deepEqual(Buffer.from(await serverImage.arrayBuffer()), png);

    const metadata = { uploadId: randomUUID(), originalFilename: 'ảnh-noel.png', mimeType: 'image/png', sizeBytes: png.length };
    const presign = (body, path = ownerPath, token = owner) => call(api, 'POST', path + '/media/presign', token, body);
    assert.equal((await presign(metadata, ownerPath, other)).status, 404);
    assert.equal((await presign({ ...metadata, mimeType: 'image/svg+xml' })).status, 400);
    assert.equal((await presign({ ...metadata, sizeBytes: 8 * 1024 * 1024 + 1 })).status, 400);
    const [signed, repeated] = await Promise.all([presign(metadata), presign(metadata)]);
    assert.equal(signed.status, 200);
    assert.equal(repeated.data.media.id, signed.data.media.id);
    assert.equal((await presign({ ...metadata, sizeBytes: png.length + 1 })).error.code, 'UPLOAD_CONFLICT');
    const { url, headers } = signed.data.upload;
    const signedHeaders = new URL(url).searchParams.get('X-Amz-SignedHeaders')?.split(';');
    const ttl = Date.parse(signed.data.upload.expiresAt) - Date.now();
    assert.ok(ttl > 240_000 && ttl <= 300_000, 'upload TTL uses actual UTC time');
    for (const header of ['content-length', 'content-type', 'if-none-match']) assert.ok(signedHeaders?.includes(header));
    const preflight = await fetch(url, {
      method: 'OPTIONS', headers: {
        Origin: origin, 'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'content-type,if-none-match',
      }, signal: AbortSignal.timeout(20_000),
    });
    const allowedMethods = (preflight.headers.get('access-control-allow-methods') ?? '').toUpperCase().split(/\s*,\s*/);
    const allowedHeaders = (preflight.headers.get('access-control-allow-headers') ?? '').toLowerCase().split(/\s*,\s*/);
    const corsReady = preflight.ok && [origin, '*'].includes(preflight.headers.get('access-control-allow-origin')) &&
      (allowedMethods.includes('PUT') || allowedMethods.includes('*')) &&
      (allowedHeaders.includes('*') || ['content-type', 'if-none-match'].every((header) => allowedHeaders.includes(header)));
    console.log('Tigris browser preflight:', preflight.status, corsReady ? 'allowed' : 'not allowed');
    await preflight.body?.cancel();
    const mediaId = signed.data.media.id;
    const mediaPath = ownerPath + '/media/' + mediaId;
    const completePath = mediaPath + '/complete';
    assert.equal((await call(api, 'POST', completePath, owner)).error.code, 'UPLOAD_MISSING');
    assert.equal((await call(api, 'POST', completePath, other)).status, 404);
    assert.equal((await call(api, 'DELETE', mediaPath, other)).status, 404);
    assert.equal((await call(api, 'PATCH', ownerPath, owner, { content: { coverPhotos: [{ mediaId }] } })).error.code, 'MEDIA_UNAVAILABLE');
    const put = corsReady && process.env.TEST_PLAYWRIGHT_MODULE && process.env.TEST_BROWSER_PATH
      ? await browserUpload(url, headers, png) : await upload(url, headers, png);
    assert.ok([200, 201, 204].includes(put), 'PUT of verified fixture');
    assert.ok([409, 412].includes(await upload(url, headers, png)), 'conditional PUT cannot replace an image');
    assert.equal((await call(unavailable, 'POST', completePath, owner)).error.code, 'STORAGE_UNAVAILABLE');
    const ready = await call(api, 'POST', completePath, owner);
    assert.equal(ready.data.status, 'READY');
    assert.equal((await call(api, 'POST', completePath, owner)).data.status, 'READY');
    assert.equal((await presign(metadata)).data.upload, null);

    const image = await fetch(ready.data.url);
    assert.equal(image.status, 200);
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
    const unsigned = new URL(ready.data.url);
    unsigned.search = '';
    const anonymous = await fetch(unsigned);
    assert.ok([401, 403, 404].includes(anonymous.status), 'the object requires a signature');
    await anonymous.body?.cancel();
    assert.equal((await call(api, 'PATCH', otherPath, other, { content: { coverPhotos: [{ mediaId }] } })).error.code, 'MEDIA_UNAVAILABLE');

    const fakeBytes = Buffer.from('this is not a real PNG image');
    const fake = await presign({ ...metadata, uploadId: randomUUID(), sizeBytes: fakeBytes.length });
    assert.equal(fake.status, 200);
    assert.ok([200, 201, 204].includes(await upload(fake.data.upload.url, fake.data.upload.headers, fakeBytes)));
    const fakePath = ownerPath + '/media/' + fake.data.media.id;
    assert.equal((await call(api, 'POST', fakePath + '/complete', owner)).error.code, 'INVALID_IMAGE');

    const attached = await call(api, 'PATCH', ownerPath, owner, { content: { coverPhotos: [{ mediaId, caption: 'Đêm mùa đông' }] } });
    assert.equal(attached.data.content.message, validContent.message);
    assert.equal(attached.data.renderContent.coverPhotos[0].caption, 'Đêm mùa đông');
    assert.equal((await call(api, 'DELETE', mediaPath, owner)).error.code, 'MEDIA_IN_USE');
    const published = await call(api, 'POST', ownerPath + '/publish', owner);
    assert.equal(published.data.status, 'PUBLISHED');
    assert.ok(Math.abs(Date.parse(published.data.publishedAt) - Date.now()) < 30_000);
    assert.equal((await call(api, 'POST', ownerPath + '/publish', owner)).data.publishedAt, published.data.publishedAt);
    const publiclyVisible = await call(api, 'GET', publicPath);
    assert.equal(publiclyVisible.status, 200);
    assert.equal(publiclyVisible.data.content.senderName, '');
    assert.equal(publiclyVisible.data.content.recipientName, '');
    assert.deepEqual(Object.keys(publiclyVisible.data).sort(), ['content', 'slug', 'templateKey', 'templateVersion']);
    assert.ok(!('musicUrl' in publiclyVisible.data.content));
    assert.ok(Boolean(publiclyVisible.data.content.coverPhotos[0].url));
    assert.equal((await call(api, 'PATCH', ownerPath, owner, { content: { musicKey: 'unknown-track' } })).status, 400);
    const pianoCard = await call(api, 'PATCH', ownerPath, owner, { content: { musicKey: 'winter-piano' } });
    assert.equal(pianoCard.data.content.musicKey, 'winter-piano');
    assert.equal((await call(api, 'GET', publicPath)).data.content.musicUrl, catalog[0].url);
    const waltzCard = await call(api, 'PATCH', ownerPath, owner, { content: { musicKey: 'winter-waltz' } });
    assert.ok(new URL(waltzCard.data.renderContent.musicUrl).pathname.endsWith('/music/winter-waltz.mp3'));
    const clearedMusic = await call(api, 'PATCH', ownerPath, owner, { content: { musicKey: null } });
    assert.ok(!('musicUrl' in clearedMusic.data.renderContent));
    await browserCheck(api.base + publicPath, publiclyVisible.data.content.coverPhotos[0].url);
    assert.equal((await call(api, 'PATCH', ownerPath, owner, { content: { message: '' } })).error.code, 'CARD_INCOMPLETE');
    await call(api, 'PATCH', ownerPath, owner, { content: { message: 'Đã sửa lời chúc.' } });
    assert.equal((await call(api, 'GET', publicPath)).data.content.message, 'Đã sửa lời chúc.');
    assert.equal((await call(api, 'POST', ownerPath + '/unpublish', owner)).data.status, 'DRAFT');
    assert.equal((await call(api, 'GET', publicPath)).status, 404);
    const issuedBeforeUnpublish = await fetch(publiclyVisible.data.content.coverPhotos[0].url);
    assert.equal(issuedBeforeUnpublish.status, 200);
    await issuedBeforeUnpublish.body?.cancel();

    assert.equal((await call(api, 'PATCH', ownerPath, owner, { content: { coverPhotos: [] } })).status, 200);
    const failedCleanup = await call(unavailable, 'DELETE', mediaPath, owner);
    assert.equal(failedCleanup.status, 503);
    assert.equal(failedCleanup.error.code, 'STORAGE_CLEANUP_PENDING');
    assert.ok((await db.query('SELECT last_failure_at FROM media_cleanup_jobs WHERE media_id=$1', [mediaId])).rows[0].last_failure_at);
    assert.equal((await call(api, 'DELETE', mediaPath, owner)).status, 200);
    assert.equal((await call(api, 'DELETE', mediaPath, owner)).status, 200);
    const afterDelete = await fetch(ready.data.url);
    assert.ok([403, 404].includes(afterDelete.status), 'object removed on retry');
    await afterDelete.body?.cancel();
    assert.equal((await call(api, 'DELETE', ownerPath, owner)).status, 200);
    assert.equal((await call(api, 'GET', ownerPath, owner)).status, 404);
    assert.equal((await call(api, 'GET', publicPath)).status, 404);
    if (process.env.TEST_REQUIRE_STORAGE_CORS === '1') assert.ok(corsReady, 'Tigris browser preflight');
  } finally {
    if (api) {
      for (const [id, token] of testCards) {
        await call(api, 'DELETE', '/cards/' + id, token).catch(() => undefined);
      }
    }
    await Promise.all([stop(api), stop(unavailable)]);
    await db.query('DELETE FROM users WHERE email = ANY($1::text[])', [emails]);
    await db.end();
  }
});
