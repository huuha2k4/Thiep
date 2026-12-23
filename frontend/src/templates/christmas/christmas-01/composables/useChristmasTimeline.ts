import gsap from 'gsap';
import { computed, onBeforeUnmount, ref } from 'vue';
import type { ChristmasSceneState, TimelineMetrics } from '../types';

export interface ChristmasTimelineOptions {
  reducedMotion?: () => boolean;
  decorationInterval?: () => number;
}

function getTreeScreenFraction(): number {
  if (typeof window === 'undefined') return 0.8;
  const vw = window.visualViewport?.width ?? window.innerWidth;
  const vh = (window.visualViewport?.height ?? window.innerHeight) || 1;
  const isNarrow = vw <= 640;
  const maxW = isNarrow ? Math.min(vw * 0.94, 470) : Math.min(vw * 0.94, 660);
  const maxH = isNarrow ? vh * 0.78 : vh * 0.84;
  const actualH = Math.min(maxH, maxW / 0.75);
  return actualH / vh;
}

function getInitialCamera(): { xPercent: number; yPercent: number; scale: number } {
  const frac = getTreeScreenFraction();
  // Base of tree is ~0.31 * frac below viewport center
  const scale = 1.85;
  const yPercent = -Math.round(frac * 32 * 10) / 10;
  return { xPercent: 0, yPercent, scale };
}

export function useChristmasTimeline(options: ChristmasTimelineOptions = {}) {
  const scene = ref<ChristmasSceneState>('tree-base');

  const metrics = ref<TimelineMetrics>({
    spiralProgress: 0,
    treeRevealProgress: 0,
    baseGlowIntensity: 0.15,
    starBurstProgress: 0,
    giftsReveal: 0,
    worldDimProgress: 0,
    camera: getInitialCamera(),
    elapsedSeconds: 0,
  });

  const isTreeLit = computed(
    () =>
      scene.value !== 'tree-base' &&
      scene.value !== 'tree-lighting',
  );

  let introTl: gsap.core.Timeline | null = null;
  let bookTl: gsap.core.Timeline | null = null;
  let clockRaf: number | null = null;
  let lastTick = 0;
  let lastDecorationTick = 0;
  let paused = false;

  function killTimelines() {
    introTl?.kill();
    introTl = null;
    bookTl?.kill();
    bookTl = null;
  }

  function startClockLoop() {
    if (clockRaf !== null || paused || scene.value === 'gallery' || scene.value === 'memory-space' || options.reducedMotion?.()) return;
    lastTick = performance.now();
    lastDecorationTick = lastTick;
    const tick = (now: number) => {
      const seconds = Math.max(0, now - lastTick) / 1000;
      lastTick = now;
      if (now - lastDecorationTick >= (options.decorationInterval?.() ?? 24)) {
        metrics.value.elapsedSeconds += Math.min((now - lastDecorationTick) / 1000, 0.08);
        lastDecorationTick = now;
      }
      if (seconds) {
        // Camera and reveal use visible wall time independently of the decorative update rate.
        advance(introTl, seconds);
        advance(bookTl, seconds);
      }
      clockRaf = scene.value === 'letter-reading' ? null : requestAnimationFrame(tick);
    };
    clockRaf = requestAnimationFrame(tick);
  }

  function advance(timeline: gsap.core.Timeline | null, seconds: number) {
    if (timeline && timeline.time() < timeline.duration()) timeline.time(Math.min(timeline.time() + seconds, timeline.duration()));
  }

  function stopClockLoop() {
    if (clockRaf !== null) {
      cancelAnimationFrame(clockRaf);
      clockRaf = null;
    }
  }

  function resetToTreeBase() {
    killTimelines();
    scene.value = 'tree-base';
    metrics.value = {
      spiralProgress: 0,
      treeRevealProgress: 0,
      baseGlowIntensity: 0.15,
      starBurstProgress: 0,
      giftsReveal: 0,
      worldDimProgress: 0,
      camera: getInitialCamera(),
      elapsedSeconds: metrics.value.elapsedSeconds,
    };
    startClockLoop();
  }

  function startLightingSequence() {
    resetToTreeBase();

    if (options.reducedMotion?.()) {
      metrics.value.spiralProgress = 1;
      metrics.value.treeRevealProgress = 1;
      metrics.value.baseGlowIntensity = 1;
      metrics.value.starBurstProgress = 1;
      metrics.value.giftsReveal = 1;
      metrics.value.camera = { xPercent: 0, yPercent: 0, scale: 1 };
      scene.value = 'book-ready';
      return;
    }

    const m = metrics.value;
    const cam = metrics.value.camera;

    introTl = gsap.timeline({ paused: true });

    // 1. tree-lighting: base glow gathers, then spiral ascends & camera tracks upward
    introTl.call(() => {
      scene.value = 'tree-lighting';
    });

    introTl.to(m, {
      baseGlowIntensity: 1,
      duration: 0.75,
      ease: 'power2.out',
    });

    introTl.to(
      m,
      {
        spiralProgress: 1,
        treeRevealProgress: 1,
        duration: 5.0,
        ease: 'power1.inOut',
      },
      'lighting',
    );

    const frac = getTreeScreenFraction();
    // Star is at 6.2% of tree height => 0.438 * frac above viewport center
    const topScale = 1.78;
    const starOffsetPct = 43.8 * frac * topScale;
    // Place star comfortably at ~24% from top (-26% from center)
    const starTargetY = Math.round((starOffsetPct - 26) * 10) / 10;

    introTl.to(
      cam,
      {
        yPercent: starTargetY - 2,
        scale: 1.75,
        duration: 5.0,
        ease: 'power1.inOut',
      },
      'lighting',
    );

    // 2. star-glow: camera stops with star comfortably framed in upper third
    introTl.call(() => {
      scene.value = 'star-glow';
    });

    introTl.to(
      cam,
      {
        yPercent: starTargetY,
        scale: topScale,
        duration: 0.55,
        ease: 'power2.out',
      },
      'star',
    );

    introTl.to(
      m,
      {
        starBurstProgress: 1,
        duration: 1.15,
        ease: 'power2.out',
      },
      'star',
    );

    // Hold briefly on glowing star before pulling back
    introTl.to({}, { duration: 0.35 });

    // 3. full-tree-reveal: camera pulls back smoothly to full tree + gift boxes appear
    introTl.call(() => {
      scene.value = 'full-tree-reveal';
    });

    introTl.to(
      cam,
      {
        xPercent: 0,
        yPercent: 0,
        scale: 1,
        duration: 1.65,
        ease: 'power3.inOut',
      },
      'pullback',
    );

    introTl.to(
      m,
      {
        giftsReveal: 1,
        duration: 1.25,
        ease: 'power2.out',
      },
      'pullback+=0.45',
    );

    // 4. title-reveal: Merry Christmas appears softly
    introTl.call(() => {
      scene.value = 'title-reveal';
    });

    introTl.to({}, { duration: 1.05 });

    // 5. book-ready: closed book appears at base of tree among gifts & waits for user tap
    introTl.call(() => {
      scene.value = 'book-ready';
    });
  }

  function openBookWithCamera() {
    if (scene.value !== 'book-ready') return;
    bookTl?.kill();

    const m = metrics.value;
    const cam = metrics.value.camera;

    if (options.reducedMotion?.()) {
      m.worldDimProgress = 1;
      cam.scale = 1;
      cam.yPercent = 0;
      scene.value = 'letter-reading';
      return;
    }

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const frac = getTreeScreenFraction();
    const targetScale = isMobile ? 2.2 : 2.65;
    // Closed book sits at bottom: 17% of tree => ~0.25 * frac below viewport center
    const targetY = -Math.round(25 * frac * targetScale * 10) / 10;

    bookTl = gsap.timeline({ paused: true });

    // 6. book-zoom: camera flies into the closed book at the foot of the tree
    bookTl.call(() => {
      scene.value = 'book-zoom';
    });

    bookTl.to(
      cam,
      {
        xPercent: 0,
        yPercent: targetY,
        scale: targetScale,
        duration: 1.15,
        ease: 'power3.inOut',
      },
      'zoom',
    );

    bookTl.to(
      m,
      {
        worldDimProgress: 1,
        duration: 0.95,
        ease: 'power2.out',
      },
      'zoom+=0.15',
    );

    // 7. book-opening: once camera settles, open the very same book
    bookTl.call(() => {
      scene.value = 'book-opening';
    });

    bookTl.to({}, { duration: 1.05 });

    // 8. letter-reading: stable state for reading
    bookTl.call(() => {
      scene.value = 'letter-reading';
    });
  }

  function closeBookWithCamera() {
    if (scene.value !== 'book-opening' && scene.value !== 'letter-reading') {
      return;
    }
    bookTl?.kill();

    const m = metrics.value;
    const cam = metrics.value.camera;

    if (options.reducedMotion?.()) {
      m.worldDimProgress = 0;
      cam.xPercent = 0;
      cam.yPercent = 0;
      cam.scale = 1;
      scene.value = 'book-ready';
      return;
    }

    bookTl = gsap.timeline({ paused: true });
    scene.value = 'book-zoom';

    bookTl.to(
      cam,
      {
        xPercent: 0,
        yPercent: 0,
        scale: 1,
        duration: 0.9,
        ease: 'power3.inOut',
      },
      'unzoom',
    );

    bookTl.to(
      m,
      {
        worldDimProgress: 0,
        duration: 0.75,
        ease: 'power2.out',
      },
      'unzoom',
    );

    bookTl.call(() => {
      scene.value = 'book-ready';
    });
    startClockLoop();
  }

  function goToScene(next: ChristmasSceneState) {
    if (next === 'tree-base') {
      resetToTreeBase();
      return;
    }
    if (next === 'tree-lighting') {
      startLightingSequence();
      return;
    }
    if (next === 'book-ready') {
      killTimelines();
      metrics.value.spiralProgress = 1;
      metrics.value.treeRevealProgress = 1;
      metrics.value.baseGlowIntensity = 1;
      metrics.value.starBurstProgress = 1;
      metrics.value.giftsReveal = 1;
      metrics.value.worldDimProgress = 0;
      metrics.value.camera = { xPercent: 0, yPercent: 0, scale: 1 };
      scene.value = 'book-ready';
      startClockLoop();
      return;
    }
    if (next === 'letter-reading') {
      killTimelines();
      metrics.value.spiralProgress = 1;
      metrics.value.treeRevealProgress = 1;
      metrics.value.baseGlowIntensity = 1;
      metrics.value.starBurstProgress = 1;
      metrics.value.giftsReveal = 1;
      metrics.value.worldDimProgress = 1;
      scene.value = 'letter-reading';
      stopClockLoop();
      return;
    }
    scene.value = next;
    if (next === 'gallery' || next === 'memory-space') stopClockLoop();
    else startClockLoop();
  }

  function replay() {
    startLightingSequence();
  }

  function setPaused(value: boolean) {
    paused = value;
    if (value) {
      stopClockLoop();
    } else {
      if (scene.value !== 'letter-reading' && (introTl || bookTl || scene.value !== 'tree-base')) startClockLoop();
    }
  }

  function dispose() {
    killTimelines();
    stopClockLoop();
  }

  onBeforeUnmount(() => {
    dispose();
  });

  return {
    scene,
    metrics,
    isTreeLit,
    resetToTreeBase,
    startLightingSequence,
    openBookWithCamera,
    closeBookWithCamera,
    goToScene,
    replay,
    setPaused,
    dispose,
  };
}
