import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { readdir, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium, devices } from 'playwright-core';

const [buildDir, output] = process.argv.slice(2);
if (!buildDir || !output) throw new Error('Usage: node test/christmas-rendering.mjs <build-dir> <report.json>');
const root = resolve(buildDir);
const remote = process.env.CHRISTMAS_CDP;
const phoneOrigin = process.env.CHRISTMAS_ORIGIN;
const rate = Number(process.env.CHRISTMAS_CPU_RATE ?? 2);
const refreshHz = Number(process.env.CHRISTMAS_REFRESH_HZ ?? 60);
const cycles = Number(process.env.CHRISTMAS_CYCLES ?? 3);
const noAlbum = process.env.CHRISTMAS_NO_ALBUM === '1';
const port = Number(process.env.CHRISTMAS_PORT ?? 0);
assert.ok(rate >= 1 && refreshHz >= 30 && Number.isInteger(cycles) && cycles >= 1);
if (remote && !phoneOrigin) throw new Error('Set CHRISTMAS_ORIGIN to the origin serving this build on the phone.');

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const assets = await readdir(resolve(root, 'assets'));
const photo = (index, name) => ({ url: '/assets/' + assets.find((file) => file.startsWith(`${name}-${index}-`) && !file.includes('-mobile-') && file.endsWith('.webp')), caption: `Ảnh ${index}` });
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  if (url.pathname === '/api/v1/public/cards/rendering-lab') {
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify({ data: { content: {
      senderName: '', recipientName: '', greetingTitle: 'Giáng sinh an lành', message: 'Chúc bạn một mùa Giáng sinh thật ấm áp.',
      coverPhotos: noAlbum ? [] : [1, 2].map((i) => photo(i, 'cover')), memories: noAlbum ? [] : [1, 2, 3, 4, 5, 6].map((i) => photo(i, 'memory')),
      floatingMessages: Array.from({ length: 15 }, (_, i) => `Lời chúc Giáng sinh ${i + 1}`),
    } } }));
    return;
  }
  const file = resolve(root, extname(url.pathname) ? `.${url.pathname}` : 'index.html');
  if (!file.startsWith(root + sep) || !existsSync(file)) { response.writeHead(404).end(); return; }
  const size = (await stat(file)).size;
  response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': size });
  createReadStream(file).pipe(response);
});
await new Promise((ready) => server.listen(port, process.env.CHRISTMAS_BIND ?? '127.0.0.1', ready));
const origin = phoneOrigin ?? `http://127.0.0.1:${server.address().port}`;
console.log(`Fixture listening on ${server.address().address}:${server.address().port}`);

function instrument() {
  const rootSelector = '[data-christmas-scene]';
  const observations = window.christmasBench = {
    phases: [], frameTimes: new Float64Array(50_000), frameIntervals: new Float64Array(50_000), frameCount: 0,
    long: [], quality: [], draws: 0, contextsCreated: 0, losses: 0,
  };
  const values = new WeakMap();
  const getContext = window.HTMLCanvasElement.prototype.getContext;
  window.HTMLCanvasElement.prototype.getContext = function (name, ...args) {
    const context = getContext.call(this, name, ...args);
    if (context && /^(?:experimental-)?webgl2?$/.test(name) && !values.has(this)) {
      values.set(this, true);
      observations.contextsCreated++;
      this.addEventListener('webglcontextlost', () => { observations.losses++; });
    }
    return context;
  };
  for (const type of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!type) continue;
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      if (!Object.hasOwn(type.prototype, name)) continue;
      const draw = type.prototype[name];
      type.prototype[name] = function (...args) { observations.draws++; return draw.apply(this, args); };
    }
  }
  observations.snapshot = () => {
    const root = document.querySelector(rootSelector);
    const canvases = [...root?.querySelectorAll('canvas') ?? []];
    return { canvases: canvases.length, pixels: canvases.reduce((sum, item) => sum + item.width * item.height, 0),
      webgl: canvases.filter((item) => values.has(item)).length, nodes: root?.querySelectorAll('*').length ?? 0,
      draws: observations.draws, contextsCreated: observations.contextsCreated, losses: observations.losses };
  };
  let label;
  function mark(next) {
    if (!next || next === label) return;
    label = next;
    window.performance.mark(`thiep:${next}:${observations.phases.length}`);
    observations.phases.push({ scene: next, start: window.performance.now(), frameStart: observations.frameCount, ...observations.snapshot() });
  }
  observations.finish = () => mark('finish');
  new window.MutationObserver(() => {
    const dataset = document.querySelector(rootSelector)?.dataset;
    mark(dataset?.christmasScene);
    const level = dataset?.renderQuality;
    if (level && level !== observations.quality.at(-1)?.level) observations.quality.push({ time: window.performance.now(), level, scene: label });
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-christmas-scene', 'data-render-quality'] });
  if (window.PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    new window.PerformanceObserver((list) => {
      observations.long.push(...list.getEntries().map(({ startTime, duration }) => ({ startTime, duration })));
    }).observe({ type: 'longtask', buffered: true });
  }
  let previous;
  function sample(now) {
    // Context and DOM counts are sampled at phase boundaries to keep the frame probe light.
    if (previous !== undefined && observations.frameCount < observations.frameTimes.length) {
      const index = observations.frameCount++;
      observations.frameTimes[index] = now;
      observations.frameIntervals[index] = now - previous;
    }
    previous = now;
    window.requestAnimationFrame(sample);
  }
  window.requestAnimationFrame(sample);
}

const round = (n) => Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
const labels = { 'tree-lighting': 'tree-lighting-and-zoom-in', 'star-glow': 'star-zoom-and-glow', 'full-tree-reveal': 'camera-pullback', 'title-reveal': 'merry-christmas', 'book-ready': 'tree-twinkle', 'book-zoom': 'book-zoom', 'book-opening': 'book-opening', gallery: 'album', 'memory-space': '3d', 'letter-reading': 'letter-reading' };

function summarize(data, trace, rendererThread, gpuSamples) {
  return data.phases.slice(0, -1).filter((phase) => labels[phase.scene]).map((phase) => {
    const index = data.phases.indexOf(phase);
    const next = data.phases[index + 1];
    const duration = next.start - phase.start;
    const frames = data.frames.slice(phase.frameStart, next.frameStart).map(([, dt]) => dt);
    const sorted = [...frames].sort((a, b) => a - b);
    const percentile = (ratio) => round(sorted[Math.ceil(ratio * sorted.length) - 1]);
    const long = data.long.filter((item) => item.startTime >= phase.start && item.startTime < next.start);
    const mark = (i) => trace.find((item) => item.name === `thiep:${data.phases[i].scene}:${i}`)?.ts;
    const startTs = mark(index);
    const endTs = mark(index + 1);
    const traceMs = (include) => round(trace.filter((item) => item.dur && include(item) && item.ts < endTs && item.ts + item.dur > startTs)
      .reduce((sum, item) => sum + Math.min(item.ts + item.dur, endTs) - Math.max(item.ts, startTs), 0) / 1000);
    const gpu = gpuSamples.filter(([time]) => time >= data.timeOrigin + phase.start && time < data.timeOrigin + next.start).map(([, usage]) => usage);
    const phaseLabel = phase.scene === 'book-zoom' && next.scene !== 'book-opening' ? 'book-close-zoom'
      : phase.scene === 'gallery' && data.phases[index - 1]?.scene === 'memory-space' ? 'album-return' : labels[phase.scene];
    return {
      phase: phaseLabel, durationMs: round(duration), frames: frames.length,
      fps: round(frames.length * 1000 / frames.reduce((sum, value) => sum + value, 0)), minInstantaneousFps: round(1000 / sorted.at(-1)),
      estimatedDropped: frames.reduce((sum, value) => sum + Math.max(0, Math.round(value / (1000 / refreshHz)) - 1), 0),
      p50: percentile(.5), p95: percentile(.95), p99: percentile(.99), longTasks: long.length,
      blockingMs: round(long.reduce((sum, item) => sum + Math.max(0, item.duration - 50), 0)),
      mainTaskMs: rendererThread ? traceMs((item) => item.pid === rendererThread.pid && item.tid === rendererThread.tid && item.name === 'RunTask') : null,
      rasterMs: startTs !== undefined && endTs !== undefined ? traceMs((item) => item.name === 'RasterTask') : null,
      compositeMs: startTs !== undefined && endTs !== undefined ? traceMs((item) => /CompositeLayers|DrawAndSwap|DrawFrame|SubmitCompositorFrame/.test(item.name)) : null,
      gpu3dPercent: gpu.length ? round(gpu.reduce((sum, value) => sum + value, 0) / gpu.length) : null, gpuSamples: gpu.length,
      ...Object.fromEntries(['canvases', 'webgl', 'nodes', 'pixels'].map((name) => [name, Math.max(phase[name], next[name])])),
      webglDrawsPerFrame: frames.length ? round((next.draws - phase.draws) / frames.length) : null,
    };
  });
}

async function deadline(operation, message) {
  const timeout = new globalThis.AbortController();
  try {
    return await Promise.race([
      operation,
      wait(30000, undefined, { signal: timeout.signal, ref: false }).then(() => { throw new Error(message); }),
    ]);
  } finally {
    timeout.abort();
  }
}

let browser;
let gpuSampler;
const gpuSamples = [];
if (process.env.CHRISTMAS_SERVE_ONLY === '1') {
  await new Promise((done) => process.once('SIGINT', done));
  server.close();
  process.exit(0);
}
try {
  browser = remote ? await chromium.connectOverCDP(remote) : await chromium.launch({ executablePath: process.env.CHRISTMAS_CHROME, args: ['--enable-unsafe-swiftshader'] });
  const context = remote ? browser.contexts()[0] : await browser.newContext({ ...devices['Pixel 7'] });
  const page = await context.newPage();
  await page.addInitScript(instrument);
  const cdp = await context.newCDPSession(page);
  if (!remote) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await cdp.send('Performance.enable');
  const gpuSession = await browser.newBrowserCDPSession();
  const system = await gpuSession.send('SystemInfo.getInfo').catch(() => null);
  if (process.platform === 'win32' && !remote && process.env.CHRISTMAS_GPU_COUNTER === '1') {
    const processes = await gpuSession.send('SystemInfo.getProcessInfo');
    const pid = processes.processInfo.find((entry) => entry.type.toLowerCase() === 'gpu')?.id;
    if (Number.isInteger(pid)) {
      const command = String.raw`Get-Counter '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -Continuous | ForEach-Object { $top=($_.CounterSamples | Where-Object { $_.InstanceName -like 'pid_${pid}_*engtype_3d' } | Measure-Object CookedValue -Maximum).Maximum; if ($null -ne $top) { '{0};{1}' -f [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(), $top.ToString([Globalization.CultureInfo]::InvariantCulture) } }`;
      gpuSampler = spawn('powershell.exe', ['-NoProfile', '-Command', command], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      let tail = '';
      gpuSampler.stdout.on('data', (chunk) => {
        const lines = (tail + chunk).split(/\r?\n/);
        tail = lines.pop();
        for (const line of lines) {
          if (/^\d+;[\d.]+$/.test(line)) gpuSamples.push(line.split(';').map(Number));
        }
      });
    }
  }
  const traceEnd = new Promise((done) => cdp.once('Tracing.tracingComplete', done));
  await cdp.send('Tracing.start', { categories: 'blink.user_timing,devtools.timeline,disabled-by-default-devtools.timeline,gpu,viz,cc', transferMode: 'ReturnAsStream' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('/c/rendering-lab', origin).href);
  const report = { environment: remote ? 'remote CDP device, verify device model separately' : 'desktop Chromium, Pixel 7 emulation', cpuRate: remote ? 1 : rate, noAlbum,
    refreshHz, browser: browser.version(), gpu: system?.gpu, laps: [], errors };
  const action = (name) => page.getByRole('button', { name, exact: true });
  const introBook = action('Mở thiệp Giáng sinh');
  const replay = action('Tải lại hiệu ứng cây thông');
  async function heap() {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  }
  for (let cycle = 0; cycle < cycles; cycle++) {
    if (cycle) await replay.tap();
    await introBook.waitFor({ timeout: 35000 });
    await page.waitForTimeout(1500);
    await introBook.tap();
    await page.locator('.book-perspective.is-opened').waitFor({ timeout: 12000 });
    if (noAlbum) {
      await action('Xem lời chúc bay 3D').tap();
    } else {
      await action('Mở album kỷ niệm').tap();
      await page.locator('.gallery-overlay').waitFor();
      await page.waitForTimeout(1700);
      await action('Không gian kỷ niệm bay').tap();
    }
    await page.locator('.three-stage canvas').waitFor({ timeout: 20000 });
    await page.waitForTimeout(2100);
    await action(noAlbum ? 'Quay lại thiệp' : 'Quay lại album ảnh').tap();
    await page.locator('.three-stage canvas').waitFor({ state: 'detached' });
    if (!noAlbum) await action('Quay lại thiệp').tap();
    await page.locator('.book-perspective.is-opened').waitFor();
    await page.keyboard.press('Escape');
    await introBook.waitFor({ timeout: 12000 });
    await page.waitForTimeout(450);
    const resources = await page.evaluate(() => window.christmasBench.snapshot());
    report.laps.push({ cycle: cycle + 1, heapAfterGc: await heap(), ...resources });
    console.log(`Cycle ${cycle + 1}: ${resources.webgl} attached WebGL contexts after returning to tree`);
  }
  const data = await page.evaluate(() => {
    const probe = window.christmasBench;
    probe.finish();
    const frames = Array.from(probe.frameTimes.subarray(0, probe.frameCount), (time, index) => [time, probe.frameIntervals[index]]);
    return { frames, phases: probe.phases, long: probe.long, quality: probe.quality, timeOrigin: window.performance.timeOrigin };
  });
  report.rawFrames = data.frames;
  report.phaseBoundaries = data.phases;
  report.qualityChanges = data.quality;
  report.phases = summarize(data, [], null, gpuSamples);
  await writeFile(output, JSON.stringify(report, null, 2));
  console.log('Frame and resource samples saved. Reading Chrome rendering trace.');
  try {
    await deadline(cdp.send('Tracing.end'), 'Chrome did not stop tracing');
    const { stream } = await deadline(traceEnd, 'Chrome did not flush the trace');
    const chunks = [];
    for (;;) {
      const part = await deadline(cdp.send('IO.read', { handle: stream, size: 1024 * 1024 }), 'Chrome trace stream stalled');
      chunks.push(part.base64Encoded ? Buffer.from(part.data, 'base64').toString() : part.data);
      if (part.eof) break;
    }
    await cdp.send('IO.close', { handle: stream });
    const trace = JSON.parse(chunks.join('')).traceEvents;
    const rendererThread = trace.find((entry) => entry.name.startsWith('thiep:tree-lighting:'));
    report.phases = summarize(data, trace, rendererThread, gpuSamples);
  } catch (error) {
    report.traceError = error.message;
    console.error(report.traceError);
  }
  await writeFile(output, JSON.stringify(report, null, 2));
  await page.close();
  assert.deepEqual(errors, []);
  assert.ok(report.laps.every((lap) => lap.webgl === 0));
} finally {
  gpuSampler?.kill();
  await browser?.close();
  server.close();
}
