<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { christmasNeonDemoData } from './demo-data';
import { AuroraRenderer } from './engine/aurora';
import { drawGiftsCluster } from './engine/gift';
import { drawOrnamentSprite, MountainSceneRenderer, type OrnKind } from './engine/scene';
import { NeonSnowRenderer } from './engine/snow';
import type { ChristmasNeonContent } from './types';

const props = withDefaults(
  defineProps<{
    content?: ChristmasNeonContent;
    variant?: 'pink' | 'ice';
  }>(),
  {
    content: () => christmasNeonDemoData,
    variant: 'pink',
  },
);

const isIce = computed(() => props.variant === 'ice');

const resolvedContent = computed(() => ({
  recipientLine: props.content?.recipientLine?.trim() || christmasNeonDemoData.recipientLine,
  greetingTitle: props.content?.greetingTitle?.trim() || christmasNeonDemoData.greetingTitle,
  messageLines: props.content?.messageLines?.length
    ? props.content.messageLines
    : christmasNeonDemoData.messageLines,
  giftWishes: props.content?.giftWishes?.length
    ? props.content.giftWishes
    : christmasNeonDemoData.giftWishes,
  musicUrl: props.content?.musicUrl,
}));

const canvasRef = ref<HTMLCanvasElement | null>(null);
const showCard = ref(false);
const wishText = ref('');
const wishOpen = ref(false);
const musicOn = ref(false);
const reduced = ref(
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
);
const giftHot = ref(false);
const hasMusic = computed(() => Boolean(resolvedContent.value.musicUrl));

interface Leaf {
  rad: number;
  ang: number;
  y: number;
  c: string;
  s: number;
  big: boolean;
  g: boolean;
  tA: number;
  tw: number;
  ph: number;
  ca?: number;
  sa?: number;
}

interface Dust {
  rad: number;
  ang: number;
  y: number;
  tA: number;
  c: string;
  ph: number;
  ca?: number;
  sa?: number;
}

interface Orn {
  rad: number;
  ang: number;
  y: number;
  c: string;
  tA: number;
  ph: number;
  sz: number;
  X: number;
  Z: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  c: string;
  s: number;
  rise?: boolean;
}

interface Bokeh {
  x: number;
  y: number;
  r: number;
  c: string;
  ph: number;
  sp: number;
}

interface Fly {
  a: number;
  sp: number;
  rx: number;
  y: number;
  ph: number;
  s: number;
  c: string;
}

interface TreeGeom {
  x: number;
  base: number;
  h: number;
  tilt: number;
  top: number;
  trunkH: number;
  fh: number;
  r: number;
  srcTop: number;
  refH: number;
  coneR: (u: number) => number;
}

const T_TRUNK = 1.6;
const L0 = T_TRUNK - 0.05;
const LDUR = 3.8;
const S0 = L0 + LDUR + 0.2;
const SDUR = 3.4;
const STAR = S0 + SDUR;
const TIERS = 9;
const BULB_COLORS_PINK = ['#ffffff', '#ffb3ec', '#c79bff', '#7ae8ff'] as const;
const BULB_COLORS_ICE = ['#ffffff', '#d8ebff', '#b7d4ff', '#7ae8ff'] as const;
const SPRITE_COLORS = [
  '#ff7ad9',
  '#ff5fd2',
  '#c79bff',
  '#a78bff',
  '#ffffff',
  '#ffb3ec',
  '#ffd27a',
  '#ff4d6d',
  '#7ae8ff',
  '#8dffb0',
  '#e7ffff',
  '#f4fbff',
  '#8fb4d9',
  '#6a82a3',
  '#b7d4ff',
  '#9bb2cc',
  '#d8ebff',
] as const;

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

let rafId = 0;
let cardTimer: ReturnType<typeof setTimeout> | undefined;
let wishTimer: ReturnType<typeof setTimeout> | undefined;
let bgm: HTMLAudioElement | null = null;

const aurora = new AuroraRenderer();
const mountainScene = new MountainSceneRenderer();
const snowRenderer = new NeonSnowRenderer();
const sprites: Record<string, [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement]> = {};

let ctx: CanvasRenderingContext2D | null = null;
let bgCv: HTMLCanvasElement | null = null;
let bgCtx: CanvasRenderingContext2D | null = null;
let refCv: HTMLCanvasElement | null = null;
let refCtx: CanvasRenderingContext2D | null = null;

let W = 0;
let H = 0;
let DPR = 1;
let dprMax = 2;
let dprCur = 0;
let dtAvg = 16.7;
let resCool = 0;
let frameNo = 0;
let t0 = 0;
let last = 0;
let hiddenAt: number | null = null;
const isTabHidden = ref(false);
let starBurst = false;
let riseAcc = 0;
let giftHover = 0;
let hoverTarget = false;
let wishIdx = 0;

interface Orn2 {
  kind: OrnKind;
  rad: number;
  ang: number;
  y: number;
  sz: number;
  ph: number;
  dl: number;
  sp: HTMLCanvasElement;
}

let tree: TreeGeom | null = null;
let leaves: Leaf[] = [];
let leavesSorted = false;
let dust: Dust[] = [];
let orns: Orn[] = [];
let orns2: Orn2[] = [];
let bulbs: Array<{ s: number; c: string }> = [];
let bokeh: Bokeh[] = [];
let flies: Fly[] = [];
let sparks: Spark[] = [];
const ribPts: Array<{ x: number; y: number; d: number }> = [];
const _q = { x: 0, y: 0, d: 0 };

const isMobile =
  typeof window !== 'undefined' &&
  (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 900));
const isConstrained = (navigator.hardwareConcurrency || 4) <= 4 ||
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

function makeSprite(color: string, size: number) {
  const s = document.createElement('canvas');
  s.width = s.height = size;
  const g = s.getContext('2d');
  if (!g) return s;
  const h = size / 2;
  const gr = g.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.16, color);
  gr.addColorStop(0.42, `${color}55`);
  gr.addColorStop(1, `${color}00`);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return s;
}

function initSprites() {
  if (Object.keys(sprites).length) return;
  for (const c of SPRITE_COLORS) {
    sprites[c] = [makeSprite(c, 32), makeSprite(c, 64), makeSprite(c, 128)];
  }
}

function glow(x: number, y: number, size: number, color: string, alpha: number) {
  if (!ctx || alpha <= 0.01) return;
  const set = sprites[color];
  if (!set) return;
  ctx.globalAlpha = alpha;
  const px = size * DPR;
  const img = set[px <= 40 ? 0 : px <= 80 ? 1 : 2];
  ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
}

function proj(rad: number, ang: number, y: number, o = { x: 0, y: 0, d: 0 }) {
  if (!tree) return o;
  const s = Math.sin(ang);
  o.x = tree.x + Math.cos(ang) * rad;
  o.y = y + s * rad * tree.tilt;
  o.d = s * 0.5 + 0.5;
  return o;
}

function leafColor(f: number, i: number) {
  const r = Math.random();
  if (isIce.value) {
    if (f > 0.86 && r < 0.55) return r < 0.25 ? '#ffffff' : '#d8ebff';
    if (r < 0.04) return '#7ae8ff';
    const top = i / TIERS;
    if (r < 0.45 - top * 0.15) return '#8fb4d9';
    if (r < 0.7) return top > 0.5 ? '#b7d4ff' : '#6a82a3';
    if (r < 0.88) return '#9bb2cc';
    return '#d8ebff';
  }
  if (f > 0.86 && r < 0.55) return r < 0.25 ? '#ffffff' : '#ffb3ec';
  if (r < 0.04) return '#7ae8ff';
  const top = i / TIERS;
  if (r < 0.45 - top * 0.15) return '#ff7ad9';
  if (r < 0.7) return top > 0.5 ? '#c79bff' : '#ff5fd2';
  if (r < 0.88) return '#a78bff';
  return '#ffb3ec';
}

function build() {
  if (!tree) return;
  const K = clamp(tree.h / 560, 0.55, 1.3) * (isMobile ? (isConstrained ? 0.6 : 0.72) : 1);
  leaves = [];
  leavesSorted = false;

  for (let i = 0; i < TIERS; i++) {
    const a = (i / TIERS) * 0.86;
    const b = Math.min(1, a + 0.2 + i * 0.002);
    const R = tree.coneR(b);
    const nb = Math.round((12 + i * 5) * K);
    const tierStart = L0 + ((TIERS - 1 - i) / (TIERS - 1)) * LDUR * 0.78;

    for (let j = 0; j < nb; j++) {
      const ang0 = (j / nb) * Math.PI * 2 + rnd(-0.1, 0.1);
      const len = R * rnd(0.9, 1);
      const yS = tree.top + a * tree.fh;
      const drop = (b - a) * tree.fh * rnd(0.9, 1);
      const np = Math.round(clamp(len / 6, 5, 30));

      for (let k = 0; k < np; k++) {
        const f = Math.pow(Math.random(), 0.8);
        const nd = 4 * f + 1;
        let rad = len * f + rnd(-nd, nd) * 0.8;
        const y = yS + drop * Math.pow(f, 1.25) + rnd(-nd, nd) * 0.6;
        const lim = tree.coneR((y - tree.top) / tree.fh);
        if (rad > lim) rad = lim * rnd(0.82, 1);
        if (rad < 0) rad = -rad * 0.5;
        const big = f > 0.45 && Math.random() < 0.035;
        leaves.push({
          rad,
          ang: ang0 + rnd(-0.05, 0.05) * (1 + f),
          y,
          c: leafColor(f, i),
          s: big ? rnd(9, 17) : rnd(1.0, 2.0),
          big,
          g: !big && Math.random() < 0.06,
          tA: tierStart + f * 0.6 + rnd(0, 0.15),
          tw: rnd(0.8, 3),
          ph: rnd(0, 6.28),
        });
      }
    }
  }

  dust = [];
  for (let i = 0; i < Math.round(600 * K); i++) {
    const u = Math.sqrt(Math.random());
    dust.push({
      rad: tree.coneR(u) * Math.sqrt(Math.random()) * 0.92,
      ang: rnd(0, 6.28),
      y: tree.top + u * tree.fh,
      tA: L0 + (1 - u) * LDUR * 0.85 + rnd(0, 0.3),
      c: isIce.value
        ? (Math.random() < 0.5 ? '#b7d4ff' : '#8fb4d9')
        : (Math.random() < 0.5 ? '#c79bff' : '#ff7ad9'),
      ph: rnd(0, 6.28),
    });
  }

  orns = [];
  const oc = isIce.value
    ? ['#8fb4d9', '#b7d4ff', '#ffffff', '#7ae8ff']
    : ['#ff7ad9', '#c79bff', '#ffffff', '#7ae8ff'];
  const minD = tree.h * 0.075;
  for (let tries = 0, n = Math.round(8 * K); orns.length < n && tries < 600; tries++) {
    const u = 0.14 + 0.84 * Math.sqrt(Math.random());
    const rad = tree.coneR(u) * rnd(0.5, 0.88);
    const ang = rnd(0, 6.28);
    const y = tree.top + u * tree.fh;
    const X = Math.cos(ang) * rad;
    const Z = Math.sin(ang) * rad;
    const o: Orn = {
      rad,
      ang,
      y,
      c: oc[orns.length % oc.length]!,
      tA: S0 + rnd(0, SDUR + 0.6),
      ph: rnd(0, 6.28),
      sz: rnd(0.8, 1.15),
      X,
      Z,
    };
    if (orns.every((p) => Math.hypot(p.X - o.X, p.Z - o.Z, (p.y - o.y) * 1.4) > minD)) {
      orns.push(o);
    }
  }

  orns2 = [];
  if (isIce.value) {
    const kinds: OrnKind[] = [
      'bell', 'bauble', 'bauble', 'flake', 'bauble', 'flake',
      'bell', 'bauble', 'flake', 'bauble', 'bell', 'flake',
    ];
    const sz = tree.h * 0.055;
    const n2 = Math.round(kinds.length * (isMobile ? 0.75 : 1));
    for (let i = 0; i < n2; i++) {
      const kind = kinds[i % kinds.length]!;
      const u = 0.2 + (0.74 * (i + 0.5)) / n2;
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      const g = c.getContext('2d');
      if (g) {
        g.translate(48, 48);
        drawOrnamentSprite(g, kind, (i % 4) / 7 + 0.01, 0, 60);
      }
      orns2.push({
        kind,
        rad: tree.coneR(u) * (i % 2 ? 0.62 : 0.8),
        ang: i * 2.399,
        y: tree.top + u * tree.fh,
        sz: sz * (kind === 'flake' ? 1.05 : kind === 'bell' ? 0.95 : 0.8),
        ph: i * 1.3,
        dl: i * 0.12,
        sp: c,
      });
    }
  }

  bulbs = [];
  const nB = Math.round(30 * K);
  const bulbPalette = isIce.value ? BULB_COLORS_ICE : BULB_COLORS_PINK;
  for (let i = 0; i < nB; i++) {
    bulbs.push({ s: (i + 0.5) / nB, c: bulbPalette[i % bulbPalette.length]! });
  }

  bokeh = [];
  const bokehColors = isIce.value
    ? ['#8fb4d9', '#b7d4ff', '#d8ebff', '#7ae8ff']
    : ['#ff7ad9', '#c79bff', '#ffb3ec', '#7ae8ff'];
  for (let i = 0; i < 12; i++) {
    bokeh.push({
      x: tree.x + rnd(-1.05, 1.05) * tree.r,
      y: tree.top + rnd(0, 1) * tree.h,
      r: rnd(14, 46),
      c: bokehColors[i % 4]!,
      ph: rnd(0, 6.28),
      sp: rnd(0.1, 0.3),
    });
  }

  flies = [];
  const flyColors = isIce.value
    ? ['#d8ebff', '#b7d4ff', '#ffffff', '#7ae8ff']
    : ['#ffb3ec', '#c79bff', '#ffffff', '#7ae8ff'];
  for (let i = 0, n = Math.round((reduced.value ? 8 : 18) * K); i < n; i++) {
    const fy = tree.top + rnd(0.1, 1.0) * tree.h;
    flies.push({
      a: rnd(0, 6.28),
      sp: rnd(0.15, 0.4) * (Math.random() < 0.5 ? -1 : 1),
      rx: tree.coneR((fy - tree.top) / tree.fh) * rnd(1.0, 1.18) + 5,
      y: fy,
      ph: rnd(0, 6.28),
      s: rnd(5, 9),
      c: flyColors[i % 4]!,
    });
  }
}

function setDpr(v: number) {
  const cv = canvasRef.value;
  if (!cv || !ctx || !tree) return;
  dprCur = clamp(v, 1, dprMax);
  DPR = dprCur;
  cv.width = Math.max(1, Math.floor(W * DPR));
  cv.height = Math.max(1, Math.floor(H * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (refCv) {
    refCv.width = Math.max(1, Math.floor(cv.width / 2));
    refCv.height = Math.max(1, Math.floor((tree.refH * DPR) / 2));
  }
}

function layout() {
  const cv = canvasRef.value;
  if (!cv || !ctx) return;
  dprMax = Math.min(window.devicePixelRatio || 1, isMobile ? (isConstrained ? 1.25 : 1.5) : 2.5);
  dprCur = Math.min(dprCur || dprMax, dprMax);
  DPR = dprCur;
  W = Math.round(window.visualViewport?.width ?? window.innerWidth);
  H = Math.round(window.visualViewport?.height ?? window.innerHeight);
  frameNo = 0;

  cv.width = Math.max(1, Math.floor(W * DPR));
  cv.height = Math.max(1, Math.floor(H * DPR));
  cv.style.width = `${W}px`;
  cv.style.height = `${H}px`;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const portrait = W < H;
  const h = portrait ? Math.min(H * 0.4, W * 1.0) : Math.min(H * 0.68, W * 0.8);
  const base = portrait ? H * 0.5 : H * 0.82;
  const top = base - h;
  const trunkH = h * 0.07;
  const fh = h - trunkH;
  const r = h * 0.37;
  const srcTop = Math.max(0, top - h * 0.14);

  tree = {
    x: portrait ? W / 2 : W * 0.38,
    base,
    h,
    tilt: 0.16,
    top,
    trunkH,
    fh,
    r,
    srcTop,
    refH: base - srcTop,
    coneR: (u: number) => r * (0.03 + 0.97 * Math.pow(clamp(u), 0.92)),
  };

  bgCv = document.createElement('canvas');
  bgCv.width = Math.ceil(W);
  bgCv.height = Math.ceil(H);
  bgCtx = bgCv.getContext('2d', { alpha: false });

  refCv = document.createElement('canvas');
  refCv.width = Math.max(1, Math.floor(cv.width / 2));
  refCv.height = Math.max(1, Math.floor((tree.refH * DPR) / 2));
  refCtx = refCv.getContext('2d');

  if (isIce.value) {
    mountainScene.resize(W, H, tree.base - tree.h * 0.07);
  }
  aurora.resize(W, H);
  snowRenderer.resize(W, H);
  build();
}

function drawBg(t: number) {
  if (!ctx) return;
  if (bgCv && bgCtx) {
    if (frameNo % (reduced.value ? 8 : 4) === 1 || frameNo < 3) {
      bgCtx.globalCompositeOperation = 'source-over';
      bgCtx.globalAlpha = 1;
      aurora.draw(bgCtx, reduced.value ? 0 : t);
    }
    ctx.drawImage(bgCv, 0, 0, W, H);
    if (isIce.value) mountainScene.draw(ctx);
    return;
  }
  ctx.fillStyle = '#05081a';
  ctx.fillRect(0, 0, W, H);
}

function drawTrunk(t: number) {
  if (!ctx || !tree) return;
  const currentTree = tree;
  const { x, base } = currentTree;
  if (isIce.value) {
    const k = clamp(t / 1.3);
    const sx = x - W * 0.32;
    const sy = currentTree.top - currentTree.h * 0.25;
    const cp = (u: number, o: { x: number; y: number }) => {
      const v = 1 - u;
      o.x = v * v * sx + 2 * v * u * (x - W * 0.06) + u * u * x;
      o.y = v * v * sy + 2 * v * u * (sy - currentTree.h * 0.1) + u * u * base;
      return o;
    };
    if (k < 1) {
      const e = k * k * (3 - 2 * k);
      const q = { x: 0, y: 0 };
      for (let i = 0; i < 26; i++) {
        const u = Math.max(0, e - i * 0.011);
        cp(u, q);
        glow(q.x, q.y, 34 * (1 - i / 27), '#e7ffff', 0.5 * (1 - i / 26));
      }
      cp(e, q);
      glow(q.x, q.y, 54, '#ffffff', 0.9);
      glow(q.x, q.y, 110, '#8fb4d9', 0.35);
    }
    const rk = t - 1.2;
    if (rk > 0) {
      ctx.lineWidth = 1.2;
      const grow = rk < 1.5 ? clamp(rk / 1.5) : 1;
      for (let i = 0; i < 3; i++) {
        const ph = (rk * 0.35 + i / 3) % 1;
        const R = tree.r * (0.25 + 1.5 * ph) * (0.4 + 0.6 * grow);
        ctx.globalAlpha = (1 - ph) * 0.55 * grow;
        ctx.strokeStyle = '#cfe8ff';
        ctx.beginPath();
        ctx.ellipse(x, base, R, R * 0.2, 0, 0, 6.2832);
        ctx.stroke();
      }
      glow(x, base, tree.r * 1.4 * clamp(rk), '#8fb4d9', 0.18 * clamp(rk));
    }
    return;
  }
  const p = easeInOut(clamp(t / T_TRUNK));
  if (p <= 0) return;
  const pool = easeOut(clamp(t / 1.2));

  ctx.save();
  ctx.translate(x, base);
  ctx.scale(1, 0.2);
  const rr = tree.r * 1.5 * pool + 1;
  const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
  rg.addColorStop(0, 'rgba(255,120,220,.4)');
  rg.addColorStop(1, 'rgba(255,120,220,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(0, 0, rr, 0, 7);
  ctx.fill();
  ctx.restore();

  const yTip = base - p * tree.h;
  const fade = t > S0 ? 0.3 : 1;
  ctx.lineCap = 'round';
  for (const [w, a] of [
    [16, 0.06],
    [6, 0.2],
    [2, 0.95],
  ] as const) {
    ctx.globalAlpha = a * fade;
    ctx.strokeStyle = '#ffc4f0';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, yTip);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.35 * fade;
  ctx.strokeStyle = '#ff9bd6';
  ctx.lineWidth = tree.h * 0.016;
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.lineTo(x, base - Math.min(tree.trunkH * 1.5, p * tree.h));
  ctx.stroke();

  if (p < 1) {
    glow(x, yTip, 60, '#ffffff', 1);
    glow(x, yTip, 120, '#ff7ad9', 0.6);
  }
}

function drawLeaves(t: number, rot: number) {
  if (!ctx || !tree) return;
  const gk = clamp((t - L0) / LDUR);
  if (gk > 0) {
    const cy = tree.top + tree.fh * 0.62;
    const R = tree.r * 1.6;
    const rg = ctx.createRadialGradient(tree.x, cy, 0, tree.x, cy, R);
    const rgb = isIce.value ? '120,170,255' : '255,90,200';
    rg.addColorStop(0, `rgba(${rgb},${0.1 * gk})`);
    rg.addColorStop(1, `rgba(${rgb},0)`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = rg;
    ctx.fillRect(tree.x - R, cy - R, R * 2, R * 2);
  }

  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const tx = tree.x;
  const tl = tree.tilt;
  let lastC: string | null = null;

  for (const D of dust) {
    const k = (t - D.tA) / 0.8;
    if (k <= 0) continue;
    if (D.ca === undefined || D.sa === undefined) {
      D.ca = Math.cos(D.ang);
      D.sa = Math.sin(D.ang);
    }
    const c = D.ca * cr - D.sa * sr;
    const sn = D.sa * cr + D.ca * sr;
    ctx.globalAlpha = (k >= 1 ? 1 : k) * 0.22 * (0.6 + 0.4 * Math.sin(t * 2 + D.ph));
    if (D.c !== lastC) {
      ctx.fillStyle = D.c;
      lastC = D.c;
    }
    ctx.fillRect(tx + c * D.rad - 0.8, D.y + sn * D.rad * tl - 0.8, 1.6, 1.6);
  }

  if (!leavesSorted) {
    leaves.sort((a, b) => (a.c < b.c ? -1 : a.c > b.c ? 1 : 0));
    leavesSorted = true;
  }
  lastC = null;

  for (const L of leaves) {
    const k = (t - L.tA) / 0.55;
    if (k <= 0) continue;
    if (L.ca === undefined || L.sa === undefined) {
      L.ca = Math.cos(L.ang);
      L.sa = Math.sin(L.ang);
    }
    const ek = k >= 1 ? 1 : 1 - (1 - k) * (1 - k) * (1 - k);
    const rad = L.rad * (0.55 + 0.45 * ek);
    const c = L.ca * cr - L.sa * sr;
    const sn = L.sa * cr + L.ca * sr;
    const px = tx + c * rad;
    const py = L.y + sn * rad * tl;
    const d = sn * 0.5 + 0.5;
    const x = 0.5 + 0.5 * Math.sin(t * L.tw + L.ph);
    let tw = 0.34 + 0.66 * x * x;
    if (L.g) {
      const x3 = x * x * x;
      tw += 1.1 * x3 * x3;
    }
    const a = (k >= 0.5 ? 1 : k * 2) * (0.2 + 0.8 * d) * tw;
    if (L.big) {
      glow(px, py, L.s * (0.7 + 0.5 * d), L.c, a);
    } else {
      const sz = L.s * (0.75 + 0.45 * d) * (L.g ? 1 + 0.9 * x * x * x * x * x * x : 1);
      ctx.globalAlpha = a;
      if (L.c !== lastC) {
        ctx.fillStyle = L.c;
        lastC = L.c;
      }
      ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    }
  }
}

function drawOrnaments(t: number, rot: number) {
  if (!ctx || !tree) return;
  for (const o of orns) {
    const k = clamp((t - o.tA) / 0.5);
    if (k <= 0) continue;
    const q = proj(o.rad, o.ang + rot, o.y);
    if (q.d < 0.25) continue;
    const pulse = 0.8 + 0.2 * Math.sin(t * 2 + o.ph);
    const r = tree.h * 0.017 * o.sz * easeOut(k) * (0.75 + 0.35 * q.d);
    glow(q.x, q.y, r * 5.5, o.c, 0.3 * q.d * pulse);
    glow(q.x, q.y, r * 2.6, o.c, 0.5 * q.d * pulse);
    glow(q.x - r * 0.25, q.y - r * 0.3, r * 1.1, '#ffffff', 0.55 * q.d * pulse);
  }
  if (!isIce.value || !orns2.length) return;
  const sv = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'source-over';
  for (const o of orns2) {
    const k = clamp((t - (S0 + SDUR * 0.9 + o.dl)) / 0.9);
    if (k <= 0) continue;
    const q = proj(o.rad, o.ang + rot, o.y, _q);
    if (q.d < 0.3) continue;
    ctx.globalAlpha = k * (0.35 + 0.65 * q.d);
    const z = o.sz * (0.8 + 0.3 * q.d);
    const sw = Math.sin(t * 1.5 + o.ph) * (o.kind === 'bauble' ? 0 : 0.08);
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(o.kind === 'flake' ? t * 0.3 + o.ph : sw);
    ctx.drawImage(o.sp, -z / 2, -z / 2, z, z);
    ctx.restore();
  }
  ctx.globalCompositeOperation = sv;
}

function spiralPt(s: number, rot: number, phase: number, o = { x: 0, y: 0, d: 0 }) {
  if (!tree) return o;
  const ang = s * 4.4 * Math.PI * 2 + rot + phase;
  const e = clamp(s / 0.14);
  const ramp = e * e * (3 - 2 * e);
  const wob = Math.sin(s * 34 + rot * 3 + phase) * tree.h * 0.003 * ramp;
  const y = tree.base - tree.trunkH * 0.5 - s * (tree.h - tree.trunkH * 0.5) + wob;
  const R =
    tree.r *
    1.07 *
    (1 - s) *
    (0.12 + 0.88 * ramp) *
    (1 + 0.012 * Math.sin(s * 21 + rot * 2) * ramp);
  return proj(R, ang, y, o);
}

function drawRibbon(t: number, rot: number) {
  if (!ctx) return;
  const p = easeInOut(clamp((t - S0) / SDUR));
  if (p <= 0) return;
  const M = isMobile ? 360 : 560;
  const end = Math.floor(M * p);
  const nPts = end + 1;

  for (let i = 0; i <= end; i++) {
    ribPts[i] = spiralPt(i / M, rot, 0, ribPts[i] ?? { x: 0, y: 0, d: 0 });
  }

  const NB = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let b = 0; b < NB; b++) {
    ctx.beginPath();
    let any = false;
    for (let i = 1; i < nPts; i++) {
      const prev = ribPts[i - 1]!;
      const curr = ribPts[i]!;
      const d = (curr.d + prev.d) / 2;
      if (Math.min(NB - 1, Math.floor(d * NB)) !== b) continue;
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      any = true;
    }
    if (!any) continue;
    const a = 0.15 + (0.85 * (b + 0.5)) / NB;
    const strokePalette = isIce.value
      ? ([
          [9, 0.05, '#8fb4d9'],
          [3.2, 0.15, '#e7ffff'],
          [1.25, 0.7, '#f4fbff'],
        ] as const)
      : ([
          [9, 0.05, '#ff7ad9'],
          [3.2, 0.15, '#ffc4f0'],
          [1.25, 0.7, '#fff0fb'],
        ] as const);
    for (const [w, al, col] of strokePalette) {
      ctx.globalAlpha = a * al;
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }

  for (let i = 0; i < bulbs.length; i++) {
    const B = bulbs[i]!;
    if (B.s > p) break;
    const q = spiralPt(B.s, rot, Math.PI, _q);
    const on = p < 1 ? 1 : 0.55 + 0.45 * Math.sin(t * 3 + i * 1.7);
    glow(q.x, q.y, 11 * (0.6 + 0.6 * q.d), B.c, (0.15 + 0.6 * q.d) * on);
  }

  const head = ribPts[end]!;
  if (p < 1) {
    glow(head.x, head.y, 44, '#ffffff', 0.8);
    glow(head.x, head.y, 90, isIce.value ? '#8fb4d9' : '#ff7ad9', 0.35);
    sparks.push({
      x: head.x,
      y: head.y,
      vx: rnd(-35, 35),
      vy: rnd(-15, 30),
      life: rnd(0.6, 1.3),
      max: 1.3,
      c: Math.random() < 0.5 ? '#ffffff' : (isIce.value ? '#8fb4d9' : '#ff7ad9'),
      s: 6,
    });
  } else {
    for (let k = 0; k < 8; k++) {
      const s = (t * 0.1 + k / 8) % 1;
      const q = spiralPt(s, rot, 0, _q);
      glow(q.x, q.y, 20, '#ffffff', (0.35 + 0.65 * q.d) * 0.55);
    }
  }
}

function starPath(cx: number, cy: number, R: number, r: number) {
  if (!ctx) return;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r : R;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
}

function streak(cx: number, cy: number, len: number, thick: number, alpha: number, angle: number) {
  if (!ctx) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const lg = ctx.createLinearGradient(-len, 0, len, 0);
  lg.addColorStop(0, 'rgba(255,200,240,0)');
  lg.addColorStop(0.5, 'rgba(255,255,255,1)');
  lg.addColorStop(1, 'rgba(255,200,240,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = lg;
  ctx.fillRect(-len, -thick / 2, len * 2, thick);
  ctx.restore();
}

function drawStar(t: number) {
  if (!ctx || !tree) return;
  const k = (t - STAR) / 0.7;
  if (k <= 0) return;
  const cx = tree.x;
  const cy = tree.top - tree.h * 0.02;

  if (!starBurst) {
    starBurst = true;
    const starSparkCols = isIce.value
      ? ['#ffffff', '#d8ebff', '#8fb4d9', '#b7d4ff']
      : ['#ffffff', '#ffd27a', '#ff7ad9', '#c79bff'];
    for (let i = 0, n = reduced.value ? 24 : 70; i < n; i++) {
      const a = rnd(0, 6.28);
      const v = rnd(50, 220);
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: rnd(1, 2.2),
        max: 2.2,
        c: starSparkCols[i % 4]!,
        s: 11,
      });
    }
    cardTimer = setTimeout(() => {
      showCard.value = true;
    }, 500);
  }

  const sc = k < 1 ? easeOut(k) * (1 + 0.35 * Math.sin(k * Math.PI)) : 1;
  const R = tree.h * 0.058 * sc;
  const pulse = 0.88 + 0.12 * Math.sin(t * 3);

  glow(cx, cy, R * 6 * pulse, isIce.value ? '#8fb4d9' : '#ff7ad9', 0.12);
  glow(cx, cy, R * 3.6 * pulse, isIce.value ? '#d8ebff' : '#ffd27a', 0.2);

  const flash = k < 1 ? 1 + 0.8 * (1 - k) : 1;
  streak(cx, cy, R * 3.2 * flash * pulse, 1.1, 0.16, 0);
  streak(cx, cy, R * 2.2 * flash, 0.9, 0.11, Math.PI / 2);
  if (isIce.value) {
    streak(cx, cy, R * 2.6 * flash * pulse, 0.9, 0.12, Math.PI / 4);
    streak(cx, cy, R * 2.6 * flash * pulse, 0.9, 0.12, -Math.PI / 4);
    streak(cx, cy, R * 6 * Math.max(0, 1 - k * 0.5), 1.4, 0.22 * Math.max(0, 1 - k * 0.6), 0);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(t * 0.8) * 0.05);
  ctx.globalAlpha = 0.72 * (0.95 + 0.05 * Math.sin(t * 2.4));
  const r2 = R * 0.46;
  ctx.shadowColor = isIce.value ? '#e3efff' : '#ffe9a8';
  ctx.shadowBlur = 10;
  ctx.fillStyle = isIce.value ? '#e3efff' : '#ffe9a8';
  starPath(0, 0, R, r2);
  ctx.fill();
  ctx.shadowBlur = 0;

  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const tipX = Math.cos(a) * R;
    const tipY = Math.sin(a) * R;
    const lx = Math.cos(a - Math.PI / 5) * r2;
    const ly = Math.sin(a - Math.PI / 5) * r2;
    const rx = Math.cos(a + Math.PI / 5) * r2;
    const ry = Math.sin(a + Math.PI / 5) * r2;
    ctx.fillStyle = isIce.value ? '#ffffff' : '#fffdf0';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(lx, ly);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = isIce.value ? '#a9c3e6' : '#ffdc94';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rx, ry);
    ctx.closePath();
    ctx.fill();
  }

  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = isIce.value ? 'rgba(235,245,255,.7)' : 'rgba(255,246,214,.7)';
  starPath(0, 0, R, r2);
  ctx.stroke();

  const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, r2);
  cg.addColorStop(0, 'rgba(255,255,255,1)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, r2, 0, 7);
  ctx.fill();
  ctx.restore();

  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a = t * 0.6 + i * 1.57;
    const rr = R * (1.5 + 0.25 * Math.sin(t * 2 + i));
    glow(
      cx + Math.cos(a) * rr,
      cy + Math.sin(a) * rr,
      7,
      '#ffffff',
      (0.6 + 0.4 * Math.sin(t * 4 + i * 2)) * 0.45,
    );
  }
}

function drawSparks(dt: number) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]!;
    s.life -= dt;
    if (s.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    if (!s.rise) s.vy += 40 * dt;
    const damp = Math.pow(0.985, dt * 60);
    s.vx *= damp;
    s.vy *= damp;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    glow(s.x, s.y, s.s * (s.life / s.max + 0.3), s.c, clamp(s.life / s.max));
  }
}

function spawnRising(t: number, dt: number) {
  if (!tree || t < STAR) return;
  riseAcc += dt * 5;
  while (riseAcc > 1) {
    riseAcc--;
    sparks.push({
      x: tree.x + rnd(-0.85, 0.85) * tree.r,
      y: tree.base - rnd(0, tree.h * 0.2),
      vx: rnd(-6, 6),
      vy: rnd(-40, -18),
      life: rnd(2, 4),
      max: 4,
      rise: true,
      c: isIce.value
        ? ['#d8ebff', '#b7d4ff', '#ffffff'][Math.floor(rnd(0, 3))]!
        : ['#ffb3ec', '#c79bff', '#ffffff'][Math.floor(rnd(0, 3))]!,
      s: rnd(5, 9),
    });
  }
}

function drawBokeh(t: number) {
  const k = clamp((t - L0 - LDUR * 0.6) / 2);
  if (k <= 0) return;
  for (const b of bokeh) {
    const y = b.y + Math.sin(t * b.sp + b.ph) * 18;
    const x = b.x + Math.cos(t * b.sp * 0.7 + b.ph) * 12;
    glow(x, y, b.r * 2, b.c, 0.06 * k * (0.6 + 0.4 * Math.sin(t * 0.8 + b.ph)));
  }
}

function drawGifts(t: number) {
  if (!ctx || !tree) return;
  const k = easeOut(clamp((t - L0 - 0.3) / 1.1));
  if (k <= 0) return;
  ctx.globalCompositeOperation = 'source-over';
  const gs = tree.h * 0.085;
  drawGiftsCluster(ctx, tree.x, tree.base, gs, t, k, isIce.value ? 'ice' : 'pink');
  if (giftHover > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    const pu = 0.85 + 0.15 * Math.sin(t * 6);
    glow(tree.x, tree.base - gs * 0.5, gs * 6 * pu, isIce.value ? '#8fb4d9' : '#ff7ad9', 0.55 * giftHover);
    glow(tree.x, tree.base - gs * 0.5, gs * 3, '#ffffff', 0.3 * giftHover);
    for (let i = 0; i < 5; i++) {
      const a = t * 1.3 + i * 1.256;
      const rr = gs * (1.4 + 0.25 * Math.sin(t * 3 + i));
      glow(
        tree.x + Math.cos(a) * rr,
        tree.base - gs * 0.7 + Math.sin(a) * rr * 0.5,
        12,
        '#ffffff',
        giftHover * (0.5 + 0.5 * Math.sin(t * 5 + i)),
      );
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

function drawFlies(t: number) {
  if (!tree) return;
  const k = clamp((t - (L0 + LDUR * 0.7)) / 2);
  if (k <= 0) return;
  for (const f of flies) {
    const ang = f.a + t * f.sp;
    const x = tree.x + Math.cos(ang) * f.rx;
    const y = f.y + Math.sin(t * 0.7 + f.ph) * 14 + Math.sin(ang) * f.rx * tree.tilt;
    const d = Math.sin(ang) * 0.5 + 0.5;
    glow(x, y, f.s * (0.8 + 0.4 * Math.sin(t * 3 + f.ph)), f.c, 0.45 * k * (0.35 + 0.65 * d));
  }
}

function drawReflection(t: number) {
  const cv = canvasRef.value;
  if (!ctx || !cv || !tree || !refCv || !refCtx) return;
  const { srcTop, refH: hgt } = tree;
  if (frameNo <= 1 || frameNo % (isMobile ? 3 : 2) === 0) {
    refCtx.drawImage(
      cv,
      0,
      Math.floor(srcTop * DPR),
      cv.width,
      Math.floor(hgt * DPR),
      0,
      0,
      refCv.width,
      refCv.height,
    );
  }
  ctx.globalAlpha = 0.3;
  ctx.save();
  ctx.translate(0, tree.base);
  ctx.scale(1, -0.55);
  ctx.drawImage(refCv, 0, -hgt, W, hgt);
  ctx.restore();

  const fg = ctx.createLinearGradient(0, tree.base, 0, H);
  fg.addColorStop(0, 'rgba(3,4,14,.1)');
  fg.addColorStop(0.5, 'rgba(3,4,14,.7)');
  fg.addColorStop(1, 'rgba(2,3,10,.95)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = fg;
  ctx.fillRect(0, tree.base, W, H - tree.base);

  const fk = easeOut(clamp((performance.now() - t0) / 3000));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(tree.x, tree.base + 6);
  ctx.scale(1, 0.16);
  const fR = tree.r * 1.8;
  const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, fR);
  gg.addColorStop(0, `rgba(255,110,215,${0.28 * fk * (0.85 + 0.15 * Math.sin(t * 1.6))})`);
  gg.addColorStop(0.5, `rgba(180,110,255,${0.1 * fk})`);
  gg.addColorStop(1, 'rgba(180,110,255,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.arc(0, 0, fR, 0, 7);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = isIce.value ? '#e7ffff' : '#ffc4f0';
  for (let i = 1; i < 14; i++) {
    const y = tree.base + i * i * 1.6;
    if (y > H) break;
    const w = tree.r * (1.4 - i * 0.06) * (0.7 + 0.3 * Math.sin(t * 1.3 + i));
    ctx.globalAlpha = 0.05 * (1 - i / 14);
    ctx.fillRect(tree.x - w + Math.sin(t + i) * 10, y, w * 2, 1);
  }

  const hl = ctx.createLinearGradient(0, 0, W, 0);
  hl.addColorStop(0, 'rgba(150,140,255,0)');
  hl.addColorStop(0.38, 'rgba(255,170,230,.35)');
  hl.addColorStop(1, 'rgba(150,140,255,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = hl;
  ctx.fillRect(0, tree.base, W, 1);
}

function frame(now: number) {
  if (document.hidden) return;
  if (!W || !H || !ctx) {
    rafId = requestAnimationFrame(frame);
    return;
  }
  const t = (now - t0) / 1000;
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, rawDt);
  last = now;
  frameNo++;

  if (rawDt < 0.5) {
    dtAvg += (rawDt * 1000 - dtAvg) * 0.06;
    resCool -= rawDt;
    if (resCool <= 0 && t > 1.5) {
      if (dtAvg > 24 && dprCur > 1) {
        setDpr(dprCur * 0.9);
        resCool = 1;
      } else if (dtAvg < 15 && dprCur < dprMax) {
        setDpr(dprCur * 1.06);
        resCool = 2.5;
      }
    }
  }

  giftHover += ((hoverTarget ? 1 : 0) - giftHover) * Math.min(1, dt * 8);
  const rot = reduced.value ? 0.6 : t * 0.2;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  drawBg(t);

  ctx.globalCompositeOperation = 'lighter';
  if (!reduced.value) drawBokeh(t);
  drawTrunk(t);
  drawLeaves(t, rot);
  drawOrnaments(t, rot);
  drawRibbon(t, rot);
  drawGifts(t);

  ctx.globalCompositeOperation = 'lighter';
  drawStar(t);
  drawFlies(t);
  if (!reduced.value) spawnRising(t, dt);
  drawSparks(dt);

  ctx.globalCompositeOperation = 'source-over';
  drawReflection(t);
  snowRenderer.draw(ctx, t, dt, reduced.value);

  rafId = requestAnimationFrame(frame);
}

function handleVisibilityChange() {
  isTabHidden.value = document.hidden;
  const now = performance.now();
  if (document.hidden) {
    hiddenAt ??= now;
    cancelAnimationFrame(rafId);
    return;
  }
  if (hiddenAt !== null) {
    t0 += now - hiddenAt;
    hiddenAt = null;
    last = now;
  }
  rafId = requestAnimationFrame(frame);
}

function replay() {
  clearTimeout(cardTimer);
  t0 = last = performance.now();
  starBurst = false;
  sparks = [];
  riseAcc = 0;
  showCard.value = false;
}

function giftHit(px: number, py: number) {
  if (!tree || (performance.now() - t0) / 1000 < L0 + 1.4) return false;
  const s = tree.h * 0.085;
  return Math.abs(px - tree.x) < s * 1.7 && py > tree.base - s * 1.5 && py < tree.base + 8;
}

function openGift() {
  if (!tree) return;
  const gs = tree.h * 0.085;
  const gx = tree.x;
  const gy = tree.base - gs;
  const cols = isIce.value
    ? ['#ffffff', '#ffd27a', '#8fb4d9', '#7ae8ff', '#b7d4ff', '#8dffb0']
    : ['#ffffff', '#ffd27a', '#ff7ad9', '#7ae8ff', '#c79bff', '#8dffb0'];
  for (let i = 0, n = reduced.value ? 30 : 90; i < n; i++) {
    const a = -Math.PI * rnd(0.05, 0.95);
    const v = rnd(130, 380);
    sparks.push({
      x: gx + rnd(-gs, gs) * 0.5,
      y: gy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rnd(1.2, 2.4),
      max: 2.4,
      c: cols[i % cols.length]!,
      s: rnd(8, 15),
    });
  }
  const wishes = resolvedContent.value.giftWishes;
  wishText.value = wishes[wishIdx++ % wishes.length] ?? '';
  wishOpen.value = true;
  clearTimeout(wishTimer);
  wishTimer = setTimeout(() => {
    wishOpen.value = false;
  }, 4200);
}

function handlePointerMove(e: PointerEvent) {
  hoverTarget = giftHit(e.clientX, e.clientY);
  giftHot.value = hoverTarget;
}

function handlePointerLeave() {
  hoverTarget = false;
  giftHot.value = false;
}

function handlePointerDown(e: PointerEvent) {
  if (giftHit(e.clientX, e.clientY)) openGift();
}

async function playMusic() {
  const audio = bgm;
  if (!audio) return;
  try {
    await audio.play();
    if (bgm === audio) musicOn.value = !audio.paused;
  } catch {
    if (bgm === audio) musicOn.value = false;
  }
}

function toggleMusic() {
  if (!bgm) return;
  if (bgm.paused) {
    void playMusic();
  } else {
    bgm.pause();
    musicOn.value = false;
  }
}

function unlockFirstAudio(e: Event) {
  const target = e.target as HTMLElement | null;
  if (target?.closest('#neonMusicBtn')) return;
  if (bgm && bgm.paused && hasMusic.value) {
    void playMusic();
  }
  window.removeEventListener('pointerdown', unlockFirstAudio, true);
  window.removeEventListener('keydown', unlockFirstAudio, true);
  window.removeEventListener('touchstart', unlockFirstAudio, true);
}

watch(
  () => resolvedContent.value.musicUrl,
  (url, _, onCleanup) => {
    musicOn.value = false;
    if (!url) return;
    const audio = new Audio();
    audio.preload = 'none';
    audio.src = url;
    audio.loop = true;
    audio.volume = 0.6;
    bgm = audio;
    window.addEventListener('pointerdown', unlockFirstAudio, true);
    window.addEventListener('keydown', unlockFirstAudio, true);
    window.addEventListener('touchstart', unlockFirstAudio, true);
    void playMusic();
    onCleanup(() => {
      window.removeEventListener('pointerdown', unlockFirstAudio, true);
      window.removeEventListener('keydown', unlockFirstAudio, true);
      window.removeEventListener('touchstart', unlockFirstAudio, true);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      bgm = null;
    });
  },
  { immediate: true },
);

onMounted(() => {
  const cv = canvasRef.value;
  if (!cv) return;
  ctx = cv.getContext('2d', { alpha: false });
  initSprites();

  window.addEventListener('resize', layout);

  t0 = last = performance.now();
  layout();
  document.addEventListener('visibilitychange', handleVisibilityChange);
  handleVisibilityChange();
});

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId);
  clearTimeout(cardTimer);
  clearTimeout(wishTimer);
  window.removeEventListener('resize', layout);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  bgCv = refCv = null;
  bgCtx = refCtx = ctx = null;
});
</script>

<template>
  <div class="neon-stage" :class="{ reduced, 'is-ice': isIce, 'is-tab-hidden': isTabHidden }">
    <canvas
      ref="canvasRef"
      class="neon-canvas"
      :class="{ hot: giftHot }"
      @pointermove="handlePointerMove"
      @pointerleave="handlePointerLeave"
      @pointerdown="handlePointerDown"
    />

    <div class="neon-card" :class="{ show: showCard }">
      <div class="deco deco-top" aria-hidden="true">
        <svg viewBox="0 0 600 140" width="100%" preserveAspectRatio="xMidYMid meet" overflow="visible">
          <defs>
            <radialGradient id="dc-h-pink" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ff7ad9" stop-opacity=".65" />
              <stop offset="45%" stop-color="#ff7ad9" stop-opacity=".2" />
              <stop offset="100%" stop-color="#ff7ad9" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="dc-h-white" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity=".65" />
              <stop offset="45%" stop-color="#ffffff" stop-opacity=".2" />
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="dc-h-violet" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#c79bff" stop-opacity=".65" />
              <stop offset="45%" stop-color="#c79bff" stop-opacity=".2" />
              <stop offset="100%" stop-color="#c79bff" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="dc-h-cyan" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#7ae8ff" stop-opacity=".65" />
              <stop offset="45%" stop-color="#7ae8ff" stop-opacity=".2" />
              <stop offset="100%" stop-color="#7ae8ff" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="dc-h-rose" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ffb3ec" stop-opacity=".65" />
              <stop offset="45%" stop-color="#ffb3ec" stop-opacity=".2" />
              <stop offset="100%" stop-color="#ffb3ec" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="dc-santa" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ff4d8d" stop-opacity=".55" />
              <stop offset="100%" stop-color="#ff7ad9" stop-opacity=".28" />
            </linearGradient>
            <linearGradient id="dc-fur" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity=".48" />
              <stop offset="100%" stop-color="#ffb3ec" stop-opacity=".2" />
            </linearGradient>
            <linearGradient id="dc-elf" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#7ae8ff" stop-opacity=".46" />
              <stop offset="100%" stop-color="#8dffd9" stop-opacity=".22" />
            </linearGradient>
            <linearGradient id="dc-bell-top" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffd98a" stop-opacity=".65" />
              <stop offset="100%" stop-color="#ff7ad9" stop-opacity=".35" />
            </linearGradient>
            <linearGradient id="dc-st1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ff7ad9" stop-opacity=".45" />
              <stop offset="100%" stop-color="#c79bff" stop-opacity=".22" />
            </linearGradient>
            <linearGradient id="dc-st2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#7ae8ff" stop-opacity=".45" />
              <stop offset="100%" stop-color="#c79bff" stop-opacity=".22" />
            </linearGradient>
          </defs>

          <g>
            <path d="M10,18 Q106.5,86 203,18 Q300,86 397,18 Q493.5,86 590,18" fill="none" stroke="rgba(255,200,240,.55)" stroke-width="1.2" stroke-linecap="round" />
            <circle cx="10" cy="18" r="1.8" fill="#ffb3ec" opacity=".7" />
            <circle cx="203" cy="18" r="1.8" fill="#ffb3ec" opacity=".7" />
            <circle cx="397" cy="18" r="1.8" fill="#ffb3ec" opacity=".7" />
            <circle cx="590" cy="18" r="1.8" fill="#ffb3ec" opacity=".7" />
            <g class="bulb" style="--i:0"><circle cx="29.3" cy="39.4" r="13" fill="url(#dc-h-pink)" /><rect x="27.3" y="30.2" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M29.3,32.8 C33.5,35.2 34.4,39.8 32.3,43.0 C30.8,45.0 27.8,45.0 26.3,43.0 C24.2,39.8 25.1,35.2 29.3,32.8Z" fill="#ff7ad9" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:1"><circle cx="48.6" cy="49.0" r="13" fill="url(#dc-h-white)" /><rect x="46.6" y="39.8" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M48.6,42.4 C52.8,44.8 53.7,49.4 51.6,52.6 C50.1,54.6 47.1,54.6 45.6,52.6 C43.5,49.4 44.4,44.8 48.6,42.4Z" fill="#ffffff" fill-opacity=".92" stroke="#ffb3ec" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:2"><circle cx="67.9" cy="55.8" r="13" fill="url(#dc-h-violet)" /><rect x="65.9" y="46.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M67.9,49.2 C72.1,51.6 73.0,56.2 70.9,59.4 C69.4,61.4 66.4,61.4 64.9,59.4 C62.8,56.2 63.7,51.6 67.9,49.2Z" fill="#c79bff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:3"><circle cx="87.2" cy="59.8" r="13" fill="url(#dc-h-cyan)" /><rect x="85.2" y="50.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M87.2,53.2 C91.4,55.6 92.3,60.2 90.2,63.4 C88.7,65.4 85.7,65.4 84.2,63.4 C82.1,60.2 83.0,55.6 87.2,53.2Z" fill="#7ae8ff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:4"><circle cx="106.5" cy="61.2" r="13" fill="url(#dc-h-rose)" /><rect x="104.5" y="52.0" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M106.5,54.6 C110.7,57.0 111.6,61.6 109.5,64.8 C108.0,66.8 105.0,66.8 103.5,64.8 C101.4,61.6 102.3,57.0 106.5,54.6Z" fill="#ffb3ec" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:5"><circle cx="125.8" cy="59.8" r="13" fill="url(#dc-h-pink)" /><rect x="123.8" y="50.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M125.8,53.2 C130.0,55.6 130.9,60.2 128.8,63.4 C127.3,65.4 124.3,65.4 122.8,63.4 C120.7,60.2 121.6,55.6 125.8,53.2Z" fill="#ff7ad9" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:6"><circle cx="145.1" cy="55.8" r="13" fill="url(#dc-h-white)" /><rect x="143.1" y="46.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M145.1,49.2 C149.3,51.6 150.2,56.2 148.1,59.4 C146.6,61.4 143.6,61.4 142.1,59.4 C140.0,56.2 140.9,51.6 145.1,49.2Z" fill="#ffffff" fill-opacity=".92" stroke="#ffb3ec" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:7"><circle cx="164.4" cy="49.0" r="13" fill="url(#dc-h-violet)" /><rect x="162.4" y="39.8" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M164.4,42.4 C168.6,44.8 169.5,49.4 167.4,52.6 C165.9,54.6 162.9,54.6 161.4,52.6 C159.3,49.4 160.2,44.8 164.4,42.4Z" fill="#c79bff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:8"><circle cx="183.7" cy="39.4" r="13" fill="url(#dc-h-cyan)" /><rect x="181.7" y="30.2" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M183.7,32.8 C187.9,35.2 188.8,39.8 186.7,43.0 C185.2,45.0 182.2,45.0 180.7,43.0 C178.6,39.8 179.5,35.2 183.7,32.8Z" fill="#7ae8ff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:9"><circle cx="222.4" cy="39.4" r="13" fill="url(#dc-h-rose)" /><rect x="220.4" y="30.2" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M222.4,32.8 C226.6,35.2 227.5,39.8 225.4,43.0 C223.9,45.0 220.9,45.0 219.4,43.0 C217.3,39.8 218.2,35.2 222.4,32.8Z" fill="#ffb3ec" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:10"><circle cx="241.8" cy="49.0" r="13" fill="url(#dc-h-pink)" /><rect x="239.8" y="39.8" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M241.8,42.4 C246.0,44.8 246.9,49.4 244.8,52.6 C243.3,54.6 240.3,54.6 238.8,52.6 C236.7,49.4 237.6,44.8 241.8,42.4Z" fill="#ff7ad9" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:11"><circle cx="261.2" cy="55.8" r="13" fill="url(#dc-h-white)" /><rect x="259.2" y="46.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M261.2,49.2 C265.4,51.6 266.3,56.2 264.2,59.4 C262.7,61.4 259.7,61.4 258.2,59.4 C256.1,56.2 257.0,51.6 261.2,49.2Z" fill="#ffffff" fill-opacity=".92" stroke="#ffb3ec" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:12"><circle cx="280.6" cy="59.8" r="13" fill="url(#dc-h-violet)" /><rect x="278.6" y="50.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M280.6,53.2 C284.8,55.6 285.7,60.2 283.6,63.4 C282.1,65.4 279.1,65.4 277.6,63.4 C275.5,60.2 276.4,55.6 280.6,53.2Z" fill="#c79bff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:13"><circle cx="300.0" cy="61.2" r="13" fill="url(#dc-h-cyan)" /><rect x="298.0" y="52.0" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M300.0,54.6 C304.2,57.0 305.1,61.6 303.0,64.8 C301.5,66.8 298.5,66.8 297.0,64.8 C294.9,61.6 295.8,57.0 300.0,54.6Z" fill="#7ae8ff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:14"><circle cx="319.4" cy="59.8" r="13" fill="url(#dc-h-rose)" /><rect x="317.4" y="50.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M319.4,53.2 C323.6,55.6 324.5,60.2 322.4,63.4 C320.9,65.4 317.9,65.4 316.4,63.4 C314.3,60.2 315.2,55.6 319.4,53.2Z" fill="#ffb3ec" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:15"><circle cx="338.8" cy="55.8" r="13" fill="url(#dc-h-pink)" /><rect x="336.8" y="46.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M338.8,49.2 C343.0,51.6 343.9,56.2 341.8,59.4 C340.3,61.4 337.3,61.4 335.8,59.4 C333.7,56.2 334.6,51.6 338.8,49.2Z" fill="#ff7ad9" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:16"><circle cx="358.2" cy="49.0" r="13" fill="url(#dc-h-white)" /><rect x="356.2" y="39.8" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M358.2,42.4 C362.4,44.8 363.3,49.4 361.2,52.6 C359.7,54.6 356.7,54.6 355.2,52.6 C353.1,49.4 354.0,44.8 358.2,42.4Z" fill="#ffffff" fill-opacity=".92" stroke="#ffb3ec" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:17"><circle cx="377.6" cy="39.4" r="13" fill="url(#dc-h-violet)" /><rect x="375.6" y="30.2" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M377.6,32.8 C381.8,35.2 382.7,39.8 380.6,43.0 C379.1,45.0 376.1,45.0 374.6,43.0 C372.5,39.8 373.4,35.2 377.6,32.8Z" fill="#c79bff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:18"><circle cx="418.4" cy="40.6" r="13" fill="url(#dc-h-cyan)" /><rect x="416.4" y="31.4" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M418.4,34.0 C422.6,36.4 423.5,41.0 421.4,44.2 C419.9,46.2 416.9,46.2 415.4,44.2 C413.3,41.0 414.2,36.4 418.4,34.0Z" fill="#7ae8ff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:19"><circle cx="439.9" cy="50.7" r="13" fill="url(#dc-h-rose)" /><rect x="437.9" y="41.5" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M439.9,44.1 C444.1,46.5 445.0,51.1 442.9,54.3 C441.4,56.3 438.4,56.3 436.9,54.3 C434.8,51.1 435.7,46.5 439.9,44.1Z" fill="#ffb3ec" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:20"><circle cx="461.3" cy="57.4" r="13" fill="url(#dc-h-pink)" /><rect x="459.3" y="48.2" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M461.3,50.8 C465.5,53.2 466.4,57.8 464.3,61.0 C462.8,63.0 459.8,63.0 458.3,61.0 C456.2,57.8 457.1,53.2 461.3,50.8Z" fill="#ff7ad9" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:21"><circle cx="482.8" cy="60.8" r="13" fill="url(#dc-h-white)" /><rect x="480.8" y="51.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M482.8,54.2 C487.0,56.6 487.9,61.2 485.8,64.4 C484.3,66.4 481.3,66.4 479.8,64.4 C477.7,61.2 478.6,56.6 482.8,54.2Z" fill="#ffffff" fill-opacity=".92" stroke="#ffb3ec" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:22"><circle cx="504.2" cy="60.8" r="13" fill="url(#dc-h-violet)" /><rect x="502.2" y="51.6" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M504.2,54.2 C508.4,56.6 509.3,61.2 507.2,64.4 C505.7,66.4 502.7,66.4 501.2,64.4 C499.1,61.2 500.0,56.6 504.2,54.2Z" fill="#c79bff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:23"><circle cx="525.7" cy="57.4" r="13" fill="url(#dc-h-cyan)" /><rect x="523.7" y="48.2" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M525.7,50.8 C529.9,53.2 530.8,57.8 528.7,61.0 C527.2,63.0 524.2,63.0 522.7,61.0 C520.6,57.8 521.5,53.2 525.7,50.8Z" fill="#7ae8ff" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:24"><circle cx="547.1" cy="50.7" r="13" fill="url(#dc-h-rose)" /><rect x="545.1" y="41.5" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M547.1,44.1 C551.3,46.5 552.2,51.1 550.1,54.3 C548.6,56.3 545.6,56.3 544.1,54.3 C542.0,51.1 542.9,46.5 547.1,44.1Z" fill="#ffb3ec" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
            <g class="bulb" style="--i:25"><circle cx="568.6" cy="40.6" r="13" fill="url(#dc-h-pink)" /><rect x="566.6" y="31.4" width="4" height="2.8" rx=".9" fill="#c79bff" opacity=".85" /><path d="M568.6,34.0 C572.8,36.4 573.7,41.0 571.6,44.2 C570.1,46.2 567.1,46.2 565.6,44.2 C563.5,41.0 564.4,36.4 568.6,34.0Z" fill="#ff7ad9" fill-opacity=".88" stroke="#ffffff" stroke-width=".7" stroke-opacity=".65" /></g>
          </g>

          <g class="dc-glow-pink">
            <g transform="translate(270,48.7)">
              <g class="stock">
                <path d="M0,-2 C3,-2 3,6 0,6 C-3,6 -3,-2 0,-2Z" fill="none" stroke="#ffb3ec" stroke-width="1.4" />
                <path d="M-12,18 L-12,48 C-12,53 -18,57 -24,61 C-28,64 -26,72 -18,73 C-9,74 4,71 11,66 C14,63 14,57 12,51 L12,18 Z" fill="url(#dc-st1)" stroke="#ff7ad9" stroke-width="1.8" stroke-linejoin="round" />
                <path d="M-18,58 C-24,61 -26,69 -18,72 C-13,73 -10,69 -11,64 C-12,60 -15,58 -18,58Z" fill="#c79bff" fill-opacity=".35" stroke="#ffb3ec" stroke-width="1.2" />
                <path d="M12,51 C6,53 4,60 8,66 C12,64 14,58 12,51Z" fill="#c79bff" fill-opacity=".35" stroke="#ffb3ec" stroke-width="1.2" />
                <path d="M-11,30 L11,25 M-11,39 L11,34" stroke="#ffffff" stroke-width="1.2" stroke-opacity=".75" stroke-linecap="round" />
                <path d="M-14,9 C-16,5 -10,4 -6,6 C-2,4 2,4 6,6 C10,4 16,5 14,9 L14,17 C10,20 4,19 0,17 C-4,19 -10,20 -14,17 Z" fill="url(#dc-fur)" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round" />
              </g>
            </g>

            <g transform="translate(400,20.1)">
              <g class="stock stock-2">
                <path d="M0,-2 C3,-2 3,6 0,6 C-3,6 -3,-2 0,-2Z" fill="none" stroke="#7ae8ff" stroke-width="1.4" />
                <path d="M12,18 L12,48 C12,53 18,57 24,61 C28,64 26,72 18,73 C9,74 -4,71 -11,66 C-14,63 -14,57 -12,51 L-12,18 Z" fill="url(#dc-st2)" stroke="#7ae8ff" stroke-width="1.8" stroke-linejoin="round" />
                <path d="M18,58 C24,61 26,69 18,72 C13,73 10,69 11,64 C12,60 15,58 18,58Z" fill="#ff7ad9" fill-opacity=".32" stroke="#ffb3ec" stroke-width="1.2" />
                <path d="M-12,51 C-6,53 -4,60 -8,66 C-12,64 -14,58 -12,51Z" fill="#ff7ad9" fill-opacity=".32" stroke="#ffb3ec" stroke-width="1.2" />
                <path d="M0,29 L1.6,33.4 L6,35 L1.6,36.6 L0,41 L-1.6,36.6 L-6,35 L-1.6,33.4 Z" fill="#ffd98a" fill-opacity=".75" stroke="#ffffff" stroke-width=".9" />
                <path d="M-14,9 C-16,5 -10,4 -6,6 C-2,4 2,4 6,6 C10,4 16,5 14,9 L14,17 C10,20 4,19 0,17 C-4,19 -10,20 -14,17 Z" fill="url(#dc-fur)" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round" />
              </g>
            </g>
          </g>

          <g class="dc-glow-pink">
            <g class="hat-bob">
              <g transform="translate(65,97) rotate(-16)">
                <path d="M31,18 C27,-16 17,-44 2,-46 C-14,-48 -28,-31 -39,-11 C-39,-6 -34,-4 -30,-7 C-22,-14 -17,-18 -13,-16 C-22,-5 -28,6 -31,18 Z" fill="url(#dc-santa)" stroke="#ff7ad9" stroke-width="1.9" stroke-linejoin="round" />
                <path d="M-13,-16 C-6,-21 2,-21 8,-18" fill="none" stroke="#ffb3ec" stroke-width="1.2" stroke-linecap="round" opacity=".75" />
                <path d="M-34,23 C-37,18 -32,14 -26,16 C-21,13 -14,14 -9,16 C-4,13 4,13 9,16 C14,14 21,13 26,16 C32,14 37,18 34,23 C36,28 31,31 25,29 C20,32 13,31 8,29 C3,32 -3,32 -8,29 C-13,31 -20,32 -25,29 C-31,31 -36,28 -34,23 Z" fill="url(#dc-fur)" stroke="#ffffff" stroke-width="1.7" stroke-linejoin="round" />
                <circle cx="-39" cy="-8" r="7.5" fill="url(#dc-fur)" stroke="#ffffff" stroke-width="1.6" />
                <circle cx="-41" cy="-10" r="2" fill="#ffffff" opacity=".7" />
              </g>
            </g>
          </g>

          <g class="dc-glow-cyan">
            <g transform="translate(542,92) rotate(14)">
              <path d="M-29,21 C-20,-10 -6,-36 8,-46 C20,-54 34,-42 36,-24 C36,-18 30,-16 27,-21 C25,-25 22,-31 15,-29 C19,-10 24,6 29,21 Z" fill="url(#dc-elf)" stroke="#7ae8ff" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M-31,18 Q0,14 31,18 L34,28 L22,22 L11,30 L0,22 L-11,30 L-22,22 L-34,28 Z" fill="#ff7ad9" fill-opacity=".3" stroke="#ff7ad9" stroke-width="1.7" stroke-linejoin="round" />
              <g transform="translate(34,-20)">
                <g class="swing">
                  <line x1="0" y1="0" x2="0" y2="3.5" stroke="#ffd98a" stroke-width="1.2" />
                  <circle cx="0" cy="8" r="5" fill="url(#dc-bell-top)" stroke="#ffd98a" stroke-width="1.4" />
                  <path d="M-3,8.5 Q0,11 3,8.5" fill="none" stroke="#ff7ad9" stroke-width="1.1" stroke-linecap="round" />
                  <circle cx="0" cy="10.2" r="1.2" fill="#ffffff" opacity=".85" />
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>

      <div class="ln" style="--i:0"><h1>Merry Christmas</h1></div>
      <div class="ln" style="--i:1"><div class="to">{{ resolvedContent.recipientLine }}</div></div>
      <div class="ln" style="--i:2"><h2>{{ resolvedContent.greetingTitle }}</h2></div>
      <p>
        <span
          v-for="(line, idx) in resolvedContent.messageLines"
          :key="idx"
          class="ln"
          :style="{ '--i': idx + 3, display: 'block' }"
        >
          {{ line }}
        </span>
      </p>

      <div class="deco deco-bottom" aria-hidden="true">
        <svg viewBox="0 0 600 90" width="100%" preserveAspectRatio="xMidYMid meet" overflow="visible">
          <defs>
            <linearGradient id="dc-cane" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity=".42" />
              <stop offset="100%" stop-color="#ffb3ec" stop-opacity=".18" />
            </linearGradient>
            <linearGradient id="dc-holly" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#7ae8c9" stop-opacity=".45" />
              <stop offset="100%" stop-color="#7ae8ff" stop-opacity=".18" />
            </linearGradient>
            <radialGradient id="dc-berry" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity=".9" />
              <stop offset="45%" stop-color="#ff7ad9" stop-opacity=".85" />
              <stop offset="100%" stop-color="#ff4d8d" stop-opacity=".55" />
            </radialGradient>
            <linearGradient id="dc-goldpink" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffd98a" stop-opacity=".58" />
              <stop offset="100%" stop-color="#ff7ad9" stop-opacity=".3" />
            </linearGradient>
            <linearGradient id="dc-tree" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#7ae8ff" stop-opacity=".45" />
              <stop offset="100%" stop-color="#c79bff" stop-opacity=".2" />
            </linearGradient>
            <linearGradient id="dc-gift1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ff7ad9" stop-opacity=".42" />
              <stop offset="100%" stop-color="#c79bff" stop-opacity=".2" />
            </linearGradient>
            <linearGradient id="dc-gift2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#7ae8ff" stop-opacity=".42" />
              <stop offset="100%" stop-color="#ffb3ec" stop-opacity=".2" />
            </linearGradient>
          </defs>

          <g class="dc-glow-pink">
            <g transform="translate(46,47) rotate(6)">
              <path d="M4,29 L4,-14 A11,11 0 0,0 -18,-14 L-18,-8 A4,4 0 0,0 -10,-8 L-10,-14 A3,3 0 0,1 -4,-14 L-4,29 A4,4 0 0,0 4,29 Z" fill="url(#dc-cane)" stroke="#ffffff" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M-3.4,24 L3.4,19 M-3.4,14 L3.4,9 M-3.4,4 L3.4,-1 M-3.4,-6 L3.4,-11 M-5.2,-17 L-2.2,-23.5 M-11.5,-17.5 L-16.5,-20.5 M-17.2,-11.5 L-10.8,-10.5" fill="none" stroke="#ff7ad9" stroke-width="3" stroke-linecap="round" />
            </g>
            <g transform="translate(76,47) rotate(-6) scale(-1,1)">
              <path d="M4,29 L4,-14 A11,11 0 0,0 -18,-14 L-18,-8 A4,4 0 0,0 -10,-8 L-10,-14 A3,3 0 0,1 -4,-14 L-4,29 A4,4 0 0,0 4,29 Z" fill="url(#dc-cane)" stroke="#ffffff" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M-3.4,24 L3.4,19 M-3.4,14 L3.4,9 M-3.4,4 L3.4,-1 M-3.4,-6 L3.4,-11 M-5.2,-17 L-2.2,-23.5 M-11.5,-17.5 L-16.5,-20.5 M-17.2,-11.5 L-10.8,-10.5" fill="none" stroke="#ff7ad9" stroke-width="3" stroke-linecap="round" />
            </g>
            <g transform="translate(396,47)">
              <g transform="translate(-14,6) rotate(16)">
                <path d="M-10,16 C-10,-2 -7,-14 0,-14 C7,-14 10,-2 10,16 L14,21 L-14,21 Z" fill="url(#dc-goldpink)" stroke="#ffd98a" stroke-width="1.9" stroke-linejoin="round" />
                <path d="M-7,15 Q0,18 7,15" fill="none" stroke="#ff7ad9" stroke-width="1.4" stroke-linecap="round" opacity=".8" />
                <circle cx="0" cy="24" r="3.4" fill="#ffb3ec" stroke="#ffd98a" stroke-width="1.3" />
              </g>
              <g transform="translate(14,6) rotate(-16)">
                <path d="M-10,16 C-10,-2 -7,-14 0,-14 C7,-14 10,-2 10,16 L14,21 L-14,21 Z" fill="url(#dc-goldpink)" stroke="#ffd98a" stroke-width="1.9" stroke-linejoin="round" />
                <path d="M-7,15 Q0,18 7,15" fill="none" stroke="#ff7ad9" stroke-width="1.4" stroke-linecap="round" opacity=".8" />
                <circle cx="0" cy="24" r="3.4" fill="#ffb3ec" stroke="#ffd98a" stroke-width="1.3" />
              </g>
              <g transform="translate(0,-15)">
                <path d="M0,0 C-10,-12 -24,-9 -21,2 C-18,9 -6,5 0,0 C6,5 18,9 21,2 C24,-9 10,-12 0,0 Z" fill="#ff7ad9" fill-opacity=".38" stroke="#ff7ad9" stroke-width="1.9" stroke-linejoin="round" />
                <path d="M-2,3 L-11,16 M2,3 L11,16" stroke="#ffb3ec" stroke-width="1.8" stroke-linecap="round" />
                <circle cx="0" cy="0" r="3.6" fill="#ffb3ec" stroke="#ffffff" stroke-width="1.3" />
              </g>
            </g>
            <g transform="translate(543,63)">
              <rect x="-13" y="-12" width="26" height="24" rx="3" fill="url(#dc-gift1)" stroke="#ff7ad9" stroke-width="1.9" />
              <line x1="0" y1="-12" x2="0" y2="12" stroke="#ffffff" stroke-width="1.8" stroke-opacity=".9" />
              <line x1="-13" y1="0" x2="13" y2="0" stroke="#ffffff" stroke-width="1.8" stroke-opacity=".9" />
              <path d="M0,-12 C-5.5,-20 -12,-17 -9,-12 C-6,-9 -2.5,-10.5 0,-12 C2.5,-10.5 6,-9 9,-12 C12,-17 5.5,-20 0,-12 Z" fill="none" stroke="#ffb3ec" stroke-width="1.7" stroke-linejoin="round" />
            </g>
            <g transform="translate(572,67)">
              <rect x="-9" y="-9" width="18" height="18" rx="2.5" fill="url(#dc-gift2)" stroke="#7ae8ff" stroke-width="1.8" />
              <line x1="0" y1="-9" x2="0" y2="9" stroke="#ffd98a" stroke-width="1.6" />
              <line x1="-9" y1="0" x2="9" y2="0" stroke="#ffd98a" stroke-width="1.6" />
              <path d="M0,-9 C-4,-15 -9,-13 -6.5,-9 C-4,-7 -1.5,-8 0,-9 C1.5,-8 4,-7 6.5,-9 C9,-13 4,-15 0,-9 Z" fill="none" stroke="#ffd98a" stroke-width="1.5" stroke-linejoin="round" />
            </g>
          </g>

          <g class="dc-glow-cool">
            <g transform="translate(160,51)">
              <path d="M-3,3 C-12,-3 -19,-1 -25,-10 C-26,-1 -33,3 -39,0 C-33,9 -33,16 -36,22 C-27,20 -22,25 -18,29 C-14,20 -7,16 -3,3 Z" fill="url(#dc-holly)" stroke="#7ae8c9" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M-6,4 Q-20,9 -32,16" fill="none" stroke="#8dffd9" stroke-width="1.2" opacity=".8" />
              <path d="M3,3 C12,-3 19,-1 25,-10 C26,-1 33,3 39,0 C33,9 33,16 36,22 C27,20 22,25 18,29 C14,20 7,16 3,3 Z" fill="url(#dc-holly)" stroke="#7ae8c9" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M6,4 Q20,9 32,16" fill="none" stroke="#8dffd9" stroke-width="1.2" opacity=".8" />
              <path d="M0,0 C-9,-9 -10,-16 -17,-22 C-9,-25 -4,-32 0,-38 C4,-32 9,-25 17,-22 C10,-16 9,-9 0,0 Z" fill="url(#dc-holly)" stroke="#7ae8c9" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M0,-3 L0,-31" fill="none" stroke="#8dffd9" stroke-width="1.2" opacity=".8" />
              <circle cx="-6" cy="6.5" r="5.6" fill="url(#dc-berry)" stroke="#ffb3ec" stroke-width="1.3" />
              <circle cx="6" cy="6.5" r="5.6" fill="url(#dc-berry)" stroke="#ffb3ec" stroke-width="1.3" />
              <circle cx="0" cy="-2.2" r="5.9" fill="url(#dc-berry)" stroke="#ffb3ec" stroke-width="1.3" />
              <circle cx="-7.5" cy="4.6" r="1.4" fill="#ffffff" />
              <circle cx="4.5" cy="4.6" r="1.4" fill="#ffffff" />
              <circle cx="-1.5" cy="-4.0" r="1.5" fill="#ffffff" />
            </g>

            <g transform="translate(222,27)">
              <g class="flake">
                <path d="M0,0 L14.0,0.0 M8.5,0.0 L11.31,-3.12 M8.5,0.0 L11.31,3.12 M0,0 L7.0,12.12 M4.25,7.36 L8.36,8.23 M4.25,7.36 L2.95,11.36 M0,0 L-7.0,12.12 M-4.25,7.36 L-2.95,11.36 M-4.25,7.36 L-8.36,8.23 M0,0 L-14.0,0.0 M-8.5,0.0 L-11.31,3.12 M-8.5,0.0 L-11.31,-3.12 M0,0 L-7.0,-12.12 M-4.25,-7.36 L-8.36,-8.23 M-4.25,-7.36 L-2.95,-11.36 M0,0 L7.0,-12.12 M4.25,-7.36 L2.95,-11.36 M4.25,-7.36 L8.36,-8.23" fill="none" stroke="#7ae8ff" stroke-width="1.6" stroke-linecap="round" />
                <circle cx="0" cy="0" r="2.6" fill="none" stroke="#ffffff" stroke-width="1.3" />
              </g>
            </g>

            <g transform="translate(278,45)">
              <g class="flake flake-2">
                <path d="M0,0 L23.0,0.0 M15.0,0.0 L19.15,-4.61 M15.0,0.0 L19.15,4.61 M8.5,0.0 L11.18,-2.97 M8.5,0.0 L11.18,2.97 M0,0 L11.5,19.92 M7.5,12.99 L13.56,14.28 M7.5,12.99 L5.58,18.89 M4.25,7.36 L8.16,8.19 M4.25,7.36 L3.01,11.17 M0,0 L-11.5,19.92 M-7.5,12.99 L-5.58,18.89 M-7.5,12.99 L-13.56,14.28 M-4.25,7.36 L-3.01,11.17 M-4.25,7.36 L-8.16,8.19 M0,0 L-23.0,0.0 M-15.0,0.0 L-19.15,4.61 M-15.0,0.0 L-19.15,-4.61 M-8.5,0.0 L-11.18,2.97 M-8.5,0.0 L-11.18,-2.97 M0,0 L-11.5,-19.92 M-7.5,-12.99 L-13.56,-14.28 M-7.5,-12.99 L-5.58,-18.89 M-4.25,-7.36 L-8.16,-8.19 M-4.25,-7.36 L-3.01,-11.17 M0,0 L11.5,-19.92 M7.5,-12.99 L5.58,-18.89 M7.5,-12.99 L13.56,-14.28 M4.25,-7.36 L3.01,-11.17 M4.25,-7.36 L8.16,-8.19" fill="none" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round" />
                <polygon points="5.5,0 2.75,4.76 -2.75,4.76 -5.5,0 -2.75,-4.76 2.75,-4.76" fill="#c79bff" fill-opacity=".34" stroke="#c79bff" stroke-width="1.4" />
              </g>
            </g>

            <g transform="translate(334,64)">
              <g class="flake flake-3">
                <path d="M0,0 L13.0,0.0 M7.8,0.0 L10.34,-2.82 M7.8,0.0 L10.34,2.82 M0,0 L6.5,11.26 M3.9,6.75 L7.62,7.55 M3.9,6.75 L2.73,10.37 M0,0 L-6.5,11.26 M-3.9,6.75 L-2.73,10.37 M-3.9,6.75 L-7.62,7.55 M0,0 L-13.0,0.0 M-7.8,0.0 L-10.34,2.82 M-7.8,0.0 L-10.34,-2.82 M0,0 L-6.5,-11.26 M-3.9,-6.75 L-7.62,-7.55 M-3.9,-6.75 L-2.73,-10.37 M0,0 L6.5,-11.26 M3.9,-6.75 L2.73,-10.37 M3.9,-6.75 L7.62,-7.55" fill="none" stroke="#ffb3ec" stroke-width="1.6" stroke-linecap="round" />
                <circle cx="0" cy="0" r="2.1" fill="#ffffff" />
              </g>
            </g>

            <path class="sparkle" style="--d:0" d="M107,13 L108.7,17.3 L113,19 L108.7,20.7 L107,25 L105.3,20.7 L101,19 L105.3,17.3 Z" fill="#ffffff" />
            <path class="sparkle" style="--d:1" d="M219,61 L220.6,65.4 L225,67 L220.6,68.6 L219,73 L217.4,68.6 L213,67 L217.4,65.4 Z" fill="#ffb3ec" />
            <path class="sparkle" style="--d:2" d="M334,14 L335.6,18.4 L340,20 L335.6,21.6 L334,26 L332.4,21.6 L328,20 L332.4,18.4 Z" fill="#ffd98a" />
            <path class="sparkle" style="--d:3" d="M447,16 L448.6,20.4 L453,22 L448.6,23.6 L447,28 L445.4,23.6 L441,22 L445.4,20.4 Z" fill="#7ae8ff" />
            <path class="sparkle" style="--d:4" d="M446,64 L447.5,67.5 L451,69 L447.5,70.5 L446,74 L444.5,70.5 L441,69 L444.5,67.5 Z" fill="#c79bff" />
            <path class="sparkle" style="--d:5" d="M560,15 L561.5,18.5 L565,20 L561.5,21.5 L560,25 L558.5,21.5 L555,20 L558.5,18.5 Z" fill="#ffffff" />

            <g transform="translate(494,49)">
              <rect x="-4.5" y="23" width="9" height="10" rx="1.5" fill="#c79bff" fill-opacity=".38" stroke="#c79bff" stroke-width="1.6" />
              <path d="M0,-2 L26,21 Q27,23 23,23 L-23,23 Q-27,23 -26,21 Z" fill="url(#dc-tree)" stroke="#7ae8ff" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M0,-16 L20,4 Q21,6 18,6 L-18,6 Q-21,6 -20,4 Z" fill="url(#dc-tree)" stroke="#8dffd9" stroke-width="1.9" stroke-linejoin="round" />
              <path d="M0,-29 L14,-12 Q15,-10 12,-10 L-12,-10 Q-15,-10 -14,-12 Z" fill="url(#dc-tree)" stroke="#7ae8ff" stroke-width="1.9" stroke-linejoin="round" />
              <circle cx="-6" cy="14" r="1.9" fill="#ff7ad9" />
              <circle cx="7" cy="1" r="1.9" fill="#ffd98a" />
              <circle cx="-3" cy="-16" r="1.8" fill="#ffffff" />
              <path d="M0,-40 L2.1,-34.5 L7.8,-34.5 L3.2,-31 L5,-25.5 L0,-29 L-5,-25.5 L-3.2,-31 L-7.8,-34.5 L-2.1,-34.5 Z" fill="#ffd98a" fill-opacity=".9" stroke="#ffffff" stroke-width="1" />
            </g>
          </g>
        </svg>
      </div>
    </div>

    <div class="neon-wish" :class="{ on: wishOpen }" role="status" aria-live="polite">
      {{ wishText }}
    </div>

    <div class="neon-bar">
      <button type="button" title="Xem lại từ đầu" @click="replay">
        <span class="ic">↻</span><span class="tx">Xem lại</span>
      </button>
      <button
        v-if="hasMusic"
        id="neonMusicBtn"
        type="button"
        :class="{ on: musicOn }"
        :aria-pressed="musicOn"
        title="Bật/tắt nhạc Giáng Sinh"
        @click="toggleMusic"
      >
        <span class="ic">♪</span><span class="tx">{{ musicOn ? 'Nhạc: bật' : 'Nhạc: tắt' }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.is-tab-hidden :deep(*) {
  animation-play-state: paused;
}
.neon-stage {
  --bg: #03050f;
  --ink: #f4ecff;
  --soft: rgba(244, 236, 255, 0.82);
  position: relative;
  width: 100%;
  height: 100dvh;
  background: var(--bg);
  overflow: hidden;
}

.neon-canvas {
  display: block;
}

.neon-canvas.hot {
  cursor: pointer;
}

.neon-card {
  position: fixed;
  left: 56%;
  top: 20%;
  max-width: 42%;
  color: var(--ink);
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  pointer-events: none;
}

.neon-card .ln {
  opacity: 0;
  filter: blur(8px);
  transform: translateY(16px);
  will-change: opacity, filter, transform;
  transition: opacity 1.5s ease, filter 1.5s ease, transform 1.5s ease;
  transition-delay: calc(var(--i) * 0.7s);
}

.neon-card.show .ln {
  opacity: 1;
  filter: blur(0);
  transform: none;
}

.neon-stage.reduced .neon-card .ln {
  transition-duration: 0.01s;
  transition-delay: 0s;
  filter: none;
  transform: none;
}

.neon-card h1 {
  font-family: 'Dancing Script', cursive;
  font-weight: 700;
  font-size: clamp(46px, 6vw, 92px);
  line-height: 1;
  padding: 0.22em 0.3em 0.3em 0.2em;
  margin: -0.22em -0.3em -0.24em -0.2em;
  box-decoration-break: clone;
  background: linear-gradient(90deg, #fff, #ffd6f3 40%, #fff 70%, #e6d6ff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 10px rgba(255, 143, 224, 0.65));
}

.neon-card .to {
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-style: italic;
  font-weight: 600;
  font-size: clamp(17px, 1.7vw, 26px);
  letter-spacing: 0.06em;
  color: #ffd9f4;
  margin: 12px 0 8px;
  text-shadow: 0 0 10px rgba(255, 150, 225, 0.5);
}

.neon-card h2 {
  font-weight: 600;
  font-size: clamp(26px, 3vw, 46px);
  margin: 0 0 14px;
  letter-spacing: 0.03em;
  text-shadow: 0 0 16px rgba(255, 180, 240, 0.75);
}

.neon-stage.is-ice .neon-card h1 {
  background: linear-gradient(90deg, #fff, #cfe4ff 40%, #fff 70%, #dbe9ff);
  -webkit-background-clip: text;
  background-clip: text;
  filter: drop-shadow(0 0 10px rgba(150, 190, 255, 0.6));
}

.neon-stage.is-ice .neon-card .to {
  color: #d6e8ff;
  text-shadow: 0 0 10px rgba(150, 190, 255, 0.5);
}

.neon-stage.is-ice .neon-card h2 {
  text-shadow: 0 0 16px rgba(170, 205, 255, 0.7);
}

.neon-stage.is-ice .neon-wish {
  border-color: rgba(160, 200, 255, 0.45);
  box-shadow: 0 0 30px rgba(120, 170, 255, 0.35);
  color: #e8f2ff;
}

.neon-stage.is-ice .neon-bar button {
  border-color: rgba(150, 190, 255, 0.45);
  background: rgba(8, 16, 36, 0.5);
}

.neon-stage.is-ice .neon-bar button:hover,
.neon-stage.is-ice .neon-bar button:focus-visible {
  border-color: #cfe8ff;
  background: rgba(20, 40, 80, 0.6);
  box-shadow: 0 0 8px rgba(150, 200, 255, 0.8), 0 0 22px rgba(120, 170, 255, 0.55), inset 0 0 10px rgba(150, 190, 255, 0.3);
}

.neon-card p {
  font-size: clamp(14px, 1.3vw, 20px);
  line-height: 1.9;
  margin: 0;
  color: var(--soft);
}

.neon-wish {
  position: fixed;
  left: 50%;
  bottom: 15%;
  transform: translate(-50%, 14px);
  max-width: 80vw;
  text-align: center;
  padding: 12px 26px;
  border-radius: 30px;
  background: rgba(30, 10, 50, 0.55);
  backdrop-filter: blur(6px);
  border: 1px solid rgba(255, 160, 230, 0.45);
  box-shadow: 0 0 30px rgba(255, 120, 220, 0.35);
  font: italic clamp(17px, 2vw, 28px) 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  color: #ffe6f7;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.6s ease, transform 0.6s ease;
}

@media (max-width: 767px) {
  .neon-wish {
    backdrop-filter: blur(3px);
  }
}

.neon-wish.on {
  opacity: 1;
  transform: translate(-50%, 0);
}

.neon-bar {
  position: fixed;
  left: 18px;
  bottom: 18px;
  display: flex;
  gap: 10px;
  z-index: 5;
}

.neon-bar button {
  padding: 8px 16px;
  border-radius: 20px;
  min-height: 38px;
  border: 1px solid rgba(255, 143, 224, 0.45);
  background: rgba(20, 10, 40, 0.5);
  color: var(--ink);
  font: 14px 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  cursor: pointer;
  opacity: 0.75;
  transition: opacity 0.25s, box-shadow 0.25s, border-color 0.25s, background 0.25s;
}

.neon-bar button:hover,
.neon-bar button:focus-visible {
  opacity: 1;
  border-color: #ffc4f0;
  background: rgba(60, 20, 80, 0.6);
  outline: none;
  box-shadow: 0 0 8px rgba(255, 170, 235, 0.8), 0 0 22px rgba(255, 120, 220, 0.55), inset 0 0 10px rgba(255, 150, 230, 0.3);
}

.neon-bar button.on {
  border-color: #ffd27a;
  box-shadow: 0 0 12px rgba(255, 210, 122, 0.55);
  opacity: 1;
}

.neon-bar .ic {
  margin-right: 6px;
}

.deco {
  position: absolute;
  left: -8%;
  width: 116%;
  pointer-events: none;
  opacity: 0;
  transition: opacity 1.6s ease 3s;
}

.neon-card.show .deco {
  opacity: 1;
}

.deco-top {
  bottom: 100%;
  margin-bottom: -0.3em;
}

.deco-bottom {
  top: 100%;
  margin-top: 0.4em;
}

.deco svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.deco-top .dc-glow-pink {
  filter: drop-shadow(0 0 3px rgba(255, 122, 217, 0.55));
}

.deco-top .dc-glow-cyan {
  filter: drop-shadow(0 0 3px rgba(122, 232, 255, 0.55));
}

.deco-bottom .dc-glow-pink {
  filter: drop-shadow(0 0 3px rgba(255, 122, 217, 0.5));
}

.deco-bottom .dc-glow-cool {
  filter: drop-shadow(0 0 3px rgba(122, 232, 255, 0.5));
}

.deco .bulb {
  animation: dc-twinkle 2.4s ease-in-out infinite;
  animation-delay: calc(var(--i) * -0.37s);
}

.deco .hat-bob {
  animation: dc-bob 4s ease-in-out infinite;
}

.deco .swing {
  transform-box: fill-box;
  transform-origin: 50% 0;
  animation: dc-swing 3.2s ease-in-out infinite alternate;
}

.deco .stock {
  transform-box: fill-box;
  transform-origin: 50% 0;
  animation: dc-sway 4s ease-in-out infinite alternate;
}

.deco .stock-2 {
  animation-delay: -1.7s;
}

.deco .flake {
  transform-box: fill-box;
  transform-origin: center;
  animation: dc-spin 18s linear infinite;
}

.deco .flake-2 {
  animation-duration: 22s;
  animation-direction: reverse;
}

.deco .flake-3 {
  animation-duration: 14s;
}

.deco .sparkle {
  animation: dc-sparkle 2.8s ease-in-out infinite;
  animation-delay: calc(var(--d, 0) * -0.6s);
}

@keyframes dc-twinkle {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 1;
  }
}

@keyframes dc-bob {
  0%,
  100% {
    transform: translateY(-1.5px);
  }
  50% {
    transform: translateY(1.5px);
  }
}

@keyframes dc-swing {
  0% {
    transform: rotate(-8deg);
  }
  100% {
    transform: rotate(8deg);
  }
}

@keyframes dc-sway {
  0% {
    transform: rotate(-4deg);
  }
  100% {
    transform: rotate(4deg);
  }
}

@keyframes dc-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes dc-sparkle {
  0%,
  100% {
    opacity: 0.3;
  }
  50% {
    opacity: 1;
  }
}

.neon-stage.reduced .deco * {
  animation: none !important;
}

@media (max-aspect-ratio: 1 / 1) {
  .neon-card {
    left: 14px;
    right: 14px;
    max-width: none;
    top: 61%;
    bottom: auto;
    text-align: center;
  }

  .neon-card h1 {
    font-size: clamp(40px, 12vw, 70px);
  }

  .neon-card .to {
    font-size: clamp(15px, 4vw, 20px);
    margin: 6px 0 4px;
  }

  .neon-card h2 {
    font-size: clamp(23px, 6.6vw, 36px);
    margin-bottom: 8px;
  }

  .neon-stage.is-ice .neon-card h1 {
  background: linear-gradient(90deg, #fff, #cfe4ff 40%, #fff 70%, #dbe9ff);
  -webkit-background-clip: text;
  background-clip: text;
  filter: drop-shadow(0 0 10px rgba(150, 190, 255, 0.6));
}

.neon-stage.is-ice .neon-card .to {
  color: #d6e8ff;
  text-shadow: 0 0 10px rgba(150, 190, 255, 0.5);
}

.neon-stage.is-ice .neon-card h2 {
  text-shadow: 0 0 16px rgba(170, 205, 255, 0.7);
}

.neon-stage.is-ice .neon-wish {
  border-color: rgba(160, 200, 255, 0.45);
  box-shadow: 0 0 30px rgba(120, 170, 255, 0.35);
  color: #e8f2ff;
}

.neon-stage.is-ice .neon-bar button {
  border-color: rgba(150, 190, 255, 0.45);
  background: rgba(8, 16, 36, 0.5);
}

.neon-stage.is-ice .neon-bar button:hover,
.neon-stage.is-ice .neon-bar button:focus-visible {
  border-color: #cfe8ff;
  background: rgba(20, 40, 80, 0.6);
  box-shadow: 0 0 8px rgba(150, 200, 255, 0.8), 0 0 22px rgba(120, 170, 255, 0.55), inset 0 0 10px rgba(150, 190, 255, 0.3);
}

.neon-card p {
    font-size: clamp(12px, 3.3vw, 17px);
    line-height: 1.55;
  }

  .neon-bar {
    left: 0;
    right: 0;
    bottom: 12px;
    justify-content: center;
    gap: 8px;
  }

  .neon-bar button {
    padding: 8px 12px;
  }

  .neon-bar .tx {
    display: none;
  }

  .neon-bar .ic {
    margin: 0;
    font-size: 17px;
  }

  .neon-wish {
    top: 50%;
    bottom: auto;
    padding: 8px 16px;
    font-size: clamp(14px, 3.7vw, 18px);
    max-width: 92vw;
  }

  .deco {
    left: 0;
    width: 100%;
  }
}
</style>
