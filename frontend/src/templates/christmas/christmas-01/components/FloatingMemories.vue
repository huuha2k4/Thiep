<script setup lang="ts">
import { ArrowLeft, RotateCcw } from '@lucide/vue';
import * as THREE from 'three';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { canvasPixelRatio } from '../composables/canvas-budget';
import { useRenderQuality } from '../composables/useRenderQuality';
import type { ChristmasPhotoItem } from '../types';

const props = withDefaults(
  defineProps<{
    memories?: ChristmasPhotoItem[];
    floatingMessages: string[];
    backLabel: string;
    reducedMotion?: boolean;
  }>(),
  {
    memories: () => [],
    reducedMotion: false,
  },
);

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'replay'): void;
}>();

const containerRef = ref<HTMLElement | null>(null);
const { quality, profile } = useRenderQuality();
const rendererStatus = ref('Đang chuẩn bị hiệu ứng 3D…');
let initFrame: number | null = null;

interface RainTextItem {
  sprite: THREE.Sprite;
  speedY: number;
  swayPhase: number;
  swayAmp: number;
  baseX: number;
}

interface RainOrnamentItem {
  sprite: THREE.Sprite;
  speedY: number;
  swayPhase: number;
  swayAmp: number;
  baseX: number;
}

const TEXT_COLORS = ['#FFF5E4', '#F7B2C4', '#FFE08A'];

const Y_BOUND = 15.5;
const X_BOUND = 21;
const Z_MIN = -24;
const Z_MAX = 8;

function createTextTexture(text: string, scale: number): { texture: THREE.CanvasTexture; aspect: number } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = 36 * scale;
  const font = `600 ${fontSize}px "Playfair Display Variable", "Be Vietnam Pro", Georgia, serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const padX = 28 * scale;
  const padY = 20 * scale;
  const w = Math.min(1024 * scale, Math.ceil(metrics.width + padX * 2));
  const h = Math.ceil(fontSize * 1.45 + padY * 2);

  canvas.width = w;
  canvas.height = h;

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.74)';
  ctx.shadowBlur = 14 * scale;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, w / 2, h / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, aspect: w / h };
}

function createPolaroidTexture(url: string, isMobile: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isMobile ? 256 : 512;
  canvas.height = isMobile ? 292 : 584;
  const ctx = canvas.getContext('2d')!;
  const textureScale = canvas.width / 512;
  ctx.scale(textureScale, textureScale);

  // Draw crisp cream Polaroid card frame immediately
  ctx.fillStyle = '#FFF4E0';
  ctx.fillRect(0, 0, 512, 584);
  ctx.fillStyle = '#3B1420';
  ctx.fillRect(28, 28, 456, 436);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  pendingImages.add(img);
  img.onload = () => {
    releaseImage(img);
    const targetW = 456;
    const targetH = 436;
    const scale = Math.max(targetW / img.width, targetH / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = 28 + (targetW - drawW) / 2;
    const dy = 28 + (targetH - drawH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(28, 28, targetW, targetH);
    ctx.clip();
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();

    texture.needsUpdate = true;
  };
  img.onerror = () => releaseImage(img);
  img.src = url;
  return texture;
}

function createSparkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 232, 160, 0.85)');
  grad.addColorStop(0.65, 'rgba(255, 198, 92, 0.24)');
  grad.addColorStop(1, 'rgba(255, 198, 92, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createHeartTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.translate(32, 34);
  ctx.shadowColor = 'rgba(247, 150, 178, 0.85)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#F7B2C4';
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-18, 2, -22, -14, -10, -18);
  ctx.bezierCurveTo(-3, -20, 0, -12, 0, -10);
  ctx.bezierCurveTo(0, -12, 3, -20, 10, -18);
  ctx.bezierCurveTo(22, -14, 18, 2, 0, 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.translate(32, 32);
  ctx.strokeStyle = 'rgba(255, 248, 240, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 245, 230, 0.7)';
  ctx.shadowBlur = 6;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -18);
    ctx.moveTo(0, -10);
    ctx.lineTo(-5, -14);
    ctx.moveTo(0, -10);
    ctx.lineTo(5, -14);
    ctx.stroke();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

let renderer: THREE.WebGLRenderer | null = null;
let sceneObj: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let rafId: number | null = null;

const disposableTextures: THREE.Texture[] = [];
const disposableMaterials: THREE.Material[] = [];
const pendingImages = new Set<HTMLImageElement>();

function releaseImage(image: HTMLImageElement) {
  pendingImages.delete(image);
  image.onload = null;
  image.onerror = null;
}

function initThree() {
  const container = containerRef.value;
  if (!container) return;

  const width = window.innerWidth;
  const height = Math.max(1, window.innerHeight);
  const aspect = width / height;
  const isMobile = width < 768;
  const textCount = isMobile ? 58 : 132;
  const ornamentCount = isMobile ? 54 : 160;
  const webglRatio = (w: number, h: number) => Math.min(
    canvasPixelRatio(w, h, quality.value),
    isMobile ? (quality.value === 'HIGH' ? 1.25 : 1.05) : 2,
  );

  sceneObj = new THREE.Scene();
  sceneObj.fog = new THREE.FogExp2(0x160309, 0.036);

  const baseFov = aspect < 0.75 ? 66 : aspect < 1.1 ? 60 : 56;
  camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.1, 100);
  camera.position.set(0, 0, 16);

  renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(webglRatio(width, height));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  // Reuse one glyph texture per phrase across the three material colors.
  const phrases =
    props.floatingMessages.length > 0
      ? [...new Set(props.floatingMessages)]
      : ['Merry Christmas', 'Giáng sinh an lành'];

  const textPool: Array<{
    material: THREE.SpriteMaterial;
    aspect: number;
  }> = [];

  const glyphs = phrases.map((phrase) => {
    const { texture, aspect } = createTextTexture(phrase, isMobile ? 0.75 : 1);
    disposableTextures.push(texture);
    return { texture, aspect };
  });
  // Cycle through every phrase at each density before repeating a color set.
  for (const color of TEXT_COLORS) {
    for (const { texture, aspect } of glyphs) {
      const mat = new THREE.SpriteMaterial({
        map: texture,
        color,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      disposableMaterials.push(mat);
      textPool.push({ material: mat, aspect });
    }
  }

  // Spawn 3D Text Rain Sprites scaled to actual viewport aspect
  const rainTexts: RainTextItem[] = [];
  const photoSprites: RainTextItem[] = [];
  let xSpread = Math.min(X_BOUND, Math.max(9, X_BOUND * (aspect / 1.45)));

  for (let i = 0; i < textCount; i++) {
    const entry = textPool[i % textPool.length];
    // Clone material per depth brightness variance? Reuse shared materials or lightweight clone
    const sprite = new THREE.Sprite(entry.material);
    const z = Z_MIN + Math.random() * (Z_MAX - Z_MIN);
    const depthNorm = (z - Z_MIN) / (Z_MAX - Z_MIN); // 0 (far) .. 1 (near)
    const sizeScale = (isMobile ? 0.52 : 0.64) + depthNorm * 0.52;

    sprite.scale.set(entry.aspect * sizeScale, sizeScale, 1);
    const bx = (Math.random() - 0.5) * 2 * xSpread;
    const by = (Math.random() - 0.5) * 2 * Y_BOUND;
    sprite.position.set(bx, by, z);

    sceneObj.add(sprite);
    rainTexts.push({
      sprite,
      speedY: 1.55 + depthNorm * 1.85 + Math.random() * 0.65,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 0.16 + Math.random() * 0.24,
      baseX: bx,
    });
  }

  // Spawn Polaroid memory photos falling in 3D rain alongside the wishes
  const photoItems = props.memories.slice(0, 10);
  if (photoItems.length > 0) {
    const photoMats: THREE.SpriteMaterial[] = photoItems.map((m) => {
      const tex = createPolaroidTexture(isMobile ? m.mobileUrl ?? m.url : m.url, isMobile);
      disposableTextures.push(tex);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      });
      disposableMaterials.push(mat);
      return mat;
    });

    const photoSpriteCount = isMobile ? 12 : 20;

    for (let i = 0; i < photoSpriteCount; i++) {
      const mat = photoMats[i % photoMats.length];
      const sprite = new THREE.Sprite(mat);
      // Keep photos in mid-to-near depth so they appear large, crisp, and vivid
      const z = -12 + Math.random() * (Z_MAX + 12);
      const depthNorm = (z - Z_MIN) / (Z_MAX - Z_MIN);
      const s = (isMobile ? 1.75 : 2.25) + depthNorm * 1.55;
      sprite.scale.set(s * (512 / 584), s, 1);

      const bx = (Math.random() - 0.5) * 2 * xSpread;
      const by = (Math.random() - 0.5) * 2 * Y_BOUND;
      sprite.position.set(bx, by, z);
      sceneObj.add(sprite);

      photoSprites.push({
        sprite,
        speedY: 1.2 + depthNorm * 1.4 + Math.random() * 0.45,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 0.2 + Math.random() * 0.25,
        baseX: bx,
      });
    }
  }

  // Shared textures for sparks, hearts, and snowflakes
  const sparkTex = createSparkTexture();
  const heartTex = createHeartTexture();
  const flakeTex = createSnowflakeTexture();
  disposableTextures.push(sparkTex, heartTex, flakeTex);

  const sparkMat = new THREE.SpriteMaterial({
    map: sparkTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heartMat = new THREE.SpriteMaterial({
    map: heartTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const flakeMat = new THREE.SpriteMaterial({
    map: flakeTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  disposableMaterials.push(sparkMat, heartMat, flakeMat);

  const ornaments: RainOrnamentItem[] = [];
  for (let i = 0; i < ornamentCount; i++) {
    const pick = i % 10;
    const mat = pick < 5 ? sparkMat : pick < 8 ? flakeMat : heartMat;
    const sprite = new THREE.Sprite(mat);
    const z = Z_MIN + Math.random() * (Z_MAX - Z_MIN);
    const depthNorm = (z - Z_MIN) / (Z_MAX - Z_MIN);
    const s =
      pick < 5
        ? 0.22 + depthNorm * 0.32
        : 0.28 + depthNorm * 0.38;
    sprite.scale.set(s, s, 1);

    const bx = (Math.random() - 0.5) * 2 * xSpread;
    const by = (Math.random() - 0.5) * 2 * Y_BOUND;
    sprite.position.set(bx, by, z);

    sceneObj.add(sprite);
    ornaments.push({
      sprite,
      speedY: 1.3 + depthNorm * 1.6 + Math.random() * 0.8,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 0.25 + Math.random() * 0.35,
      baseX: bx,
    });
  }

  // Interactive camera drag / touch swipe
  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let currentYaw = 0;
  let currentPitch = 0;

  const dom = renderer.domElement;

  function onPointerDown(e: PointerEvent) {
    isDragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dom.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent) {
    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    targetYaw = Math.max(-0.85, Math.min(0.85, targetYaw - dx * 0.0032));
    targetPitch = Math.max(-0.42, Math.min(0.42, targetPitch + dy * 0.0028));
  }

  function onPointerUp(e: PointerEvent) {
    isDragging = false;
    if (dom.hasPointerCapture(e.pointerId)) {
      dom.releasePointerCapture(e.pointerId);
    }
  }

  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointercancel', onPointerUp);

  function onResize() {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const nextAspect = w / h;
    xSpread = Math.min(X_BOUND, Math.max(9, X_BOUND * (nextAspect / 1.45)));
    camera.fov = nextAspect < 0.75 ? 66 : nextAspect < 1.1 ? 60 : 56;
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(webglRatio(w, h));
    renderer.setSize(w, h);
    requestFrame();
  }

  function updateDensity() {
    const density = profile.value.ornamentDensity;
    const textLimit = Math.max(phrases.length, Math.round(rainTexts.length * density));
    const photoLimit = Math.max(photoItems.length, Math.round(photoSprites.length * density));
    for (const [index, item] of rainTexts.entries()) item.sprite.visible = index < textLimit;
    for (const [index, item] of photoSprites.entries()) item.sprite.visible = index < photoLimit;
    for (const [index, item] of ornaments.entries()) item.sprite.visible = index < Math.round(ornaments.length * density);
  }

  updateDensity();
  const fallingTextAndPhotos = [...rainTexts, ...photoSprites];

  window.addEventListener('resize', onResize, { passive: true });

  let lastTime = 0;
  let nextRenderAt = 0;
  let elapsed = 0;
  const radius = 16;

  function animate(now: number) {
    rafId = null;
    if (document.hidden) return;
    if (!renderer || !sceneObj || !camera) return;
    if (lastTime === 0) lastTime = now;
    const delta = now - lastTime;
    const interval = profile.value.scene3dInterval;
    if (interval && now + 1 < nextRenderAt && !props.reducedMotion) {
      requestFrame();
      return;
    }
    nextRenderAt = interval ? Math.max(now, nextRenderAt ? nextRenderAt + interval : now + interval) : 0;
    const dt = Math.min(delta / 1000, 0.08);
    lastTime = now;

    if (!document.hidden && !props.reducedMotion) {
      elapsed += dt;

      // Update falling 3D text lines & recycle at bottom
      for (const item of fallingTextAndPhotos) {
        if (!item.sprite.visible) continue;
        item.sprite.position.y -= item.speedY * dt;
        item.sprite.position.x =
          item.baseX + Math.sin(elapsed * 0.9 + item.swayPhase) * item.swayAmp;

        if (item.sprite.position.y < -Y_BOUND) {
          item.sprite.position.y = Y_BOUND + Math.random() * 2;
          item.baseX = (Math.random() - 0.5) * 2 * xSpread;
          item.sprite.position.z = Z_MIN + Math.random() * (Z_MAX - Z_MIN);
        }
      }

      // Update sparks, hearts, and snowflakes
      for (let i = 0; i < ornaments.length; i++) {
        const o = ornaments[i];
        if (!o.sprite.visible) continue;
        o.sprite.position.y -= o.speedY * dt;
        o.sprite.position.x =
          o.baseX + Math.sin(elapsed * 1.2 + o.swayPhase) * o.swayAmp;

        if (o.sprite.position.y < -Y_BOUND) {
          o.sprite.position.y = Y_BOUND + Math.random() * 2;
          o.baseX = (Math.random() - 0.5) * 2 * xSpread;
          o.sprite.position.z = Z_MIN + Math.random() * (Z_MAX - Z_MIN);
        }
      }
    }

    // Smooth camera orbit damping + subtle idle drift
    const idleYaw = isDragging ? 0 : Math.sin(elapsed * 0.25) * 0.08;
    currentYaw += (targetYaw + idleYaw - currentYaw) * 0.06;
    currentPitch += (targetPitch - currentPitch) * 0.06;

    camera.position.x = radius * Math.sin(currentYaw) * Math.cos(currentPitch);
    camera.position.y = radius * Math.sin(currentPitch);
    camera.position.z = radius * Math.cos(currentYaw) * Math.cos(currentPitch);
    camera.lookAt(0, 0, 0);

    renderer.render(sceneObj, camera);
    if (!props.reducedMotion) requestFrame();
  }

  function requestFrame() {
    if (!document.hidden && rafId === null) rafId = requestAnimationFrame(animate);
  }

  function updateVisibility() {
    lastTime = 0;
    nextRenderAt = 0;
    if (document.hidden && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else {
      requestFrame();
    }
  }
  document.addEventListener('visibilitychange', updateVisibility);
  const stopWatching = watch(() => props.reducedMotion, requestFrame);
  const stopQuality = watch(quality, () => {
    updateDensity();
    lastTime = 0;
    nextRenderAt = 0;
    onResize();
  });
  requestFrame();

  return () => {
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('pointermove', onPointerMove);
    dom.removeEventListener('pointerup', onPointerUp);
    dom.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', updateVisibility);
    stopWatching();
    stopQuality();
  };
}

let cleanupListeners: (() => void) | undefined;

onMounted(() => {
  // Let the transition and its status paint before allocating WebGL resources.
  initFrame = requestAnimationFrame(() => {
    initFrame = requestAnimationFrame(() => {
      initFrame = null;
      try {
        cleanupListeners = initThree();
        rendererStatus.value = '';
      } catch (error) {
        releaseResources();
        rendererStatus.value = 'Thiết bị hiện không mở được hiệu ứng 3D.';
        console.warn('Unable to start the Christmas 3D renderer.', error);
      }
    });
  });
});

function releaseResources() {
  for (const image of pendingImages) {
    releaseImage(image);
    image.removeAttribute('src');
  }
  for (const mat of disposableMaterials) mat.dispose();
  for (const tex of disposableTextures) tex.dispose();
  disposableMaterials.length = 0;
  disposableTextures.length = 0;
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer?.domElement.remove();
  sceneObj?.clear();
  renderer = null;
  sceneObj = null;
  camera = null;
}

onBeforeUnmount(() => {
  if (initFrame !== null) cancelAnimationFrame(initFrame);
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  cleanupListeners?.();
  releaseResources();
});
</script>

<template>
  <section
    class="memory-space"
    aria-label="Không gian mưa chữ Giáng sinh 3D"
  >
    <div ref="containerRef" class="three-stage" />
    <div class="space-vignette" aria-hidden="true" />
    <p v-if="rendererStatus" class="renderer-status" role="status">{{ rendererStatus }}</p>

    <!-- Compact circular icon-only controls -->
    <div class="space-controls">
      <button
        type="button"
        class="space-btn space-btn--ghost"
        :aria-label="backLabel"
        :title="backLabel"
        @click="emit('back')"
      >
        <ArrowLeft :size="18" :stroke-width="2" />
      </button>
      <button
        type="button"
        class="space-btn space-btn--primary"
        aria-label="Phát lại từ đầu"
        title="Phát lại từ đầu"
        @click="emit('replay')"
      >
        <RotateCcw :size="18" :stroke-width="2" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.memory-space {
  position: fixed;
  inset: 0;
  z-index: 27;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 50% 45%, #2d0611 0%, #160208 55%, #090104 100%);
}

.three-stage {
  position: absolute;
  inset: 0;
  touch-action: none;
  cursor: grab;
}

.renderer-status {
  position: absolute;
  inset: 45% 16px auto;
  z-index: 2;
  text-align: center;
  color: #fff4e0;
}

.three-stage:active {
  cursor: grabbing;
}

.space-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: inset 0 0 140px rgba(4, 0, 2, 0.85);
}

.space-controls {
  position: fixed;
  bottom: max(18px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.space-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 50%;
  backdrop-filter: blur(10px);
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.space-btn:hover {
  transform: translateY(-1px);
}

.space-btn--ghost {
  border: 1px solid rgba(255, 244, 224, 0.32);
  background: rgba(34, 8, 18, 0.65);
  color: #fff4e0;
}

.space-btn--primary {
  border: 1px solid rgba(255, 240, 188, 0.6);
  background: linear-gradient(135deg, rgba(169, 29, 58, 0.92), rgba(114, 18, 42, 0.95));
  color: #fff4e0;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
}
</style>
