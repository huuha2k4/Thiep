export const renderProfiles = {
  LOW: { mobileDpr: 0.9, desktopDpr: 1, maxCanvasPixels: 480_000, ornamentDensity: 0.5, lightStep: 2, ribbonBands: 4, decorationInterval: 48, scene3dInterval: 30 },
  MEDIUM: { mobileDpr: 1.05, desktopDpr: 1.45, maxCanvasPixels: 770_000, ornamentDensity: 0.76, lightStep: 1, ribbonBands: 6, decorationInterval: 33, scene3dInterval: 0 },
  HIGH: { mobileDpr: 1.25, desktopDpr: 2, maxCanvasPixels: 1_600_000, ornamentDensity: 1, lightStep: 1, ribbonBands: 9, decorationInterval: 24, scene3dInterval: 0 },
} as const;

export type RenderQuality = keyof typeof renderProfiles;
const levels: RenderQuality[] = ['LOW', 'MEDIUM', 'HIGH'];

export function createQualityController() {
  let level = 1;
  let elapsed = 0;
  let frames = 0;
  let slow = 0;
  let goodWindows = 0;
  let cooldown = 0;

  function resetWindow() {
    elapsed = frames = slow = 0;
  }

  return {
    reset() {
      resetWindow();
      goodWindows = 0;
    },
    sample(ms: number): RenderQuality {
      if (!(ms > 0) || !Number.isFinite(ms)) return levels[level];
      const interval = Math.min(ms, 100);
      cooldown = Math.max(0, cooldown - interval);
      elapsed += interval;
      frames++;
      if (ms > 25) slow++;
      if (elapsed < 950) return levels[level];

      const mean = elapsed / frames;
      const slowShare = slow / frames;
      const good = mean <= 18.5 && slowShare <= 0.08;
      const slowWindow = mean >= 23.5 || slowShare >= 0.25;
      goodWindows = good ? goodWindows + 1 : 0;
      if (!cooldown && slowWindow && level > 0) {
        level--;
        cooldown = 1800;
      } else if (!cooldown && goodWindows >= 4 && level < levels.length - 1) {
        level++;
        goodWindows = 0;
        cooldown = 3200;
      }
      resetWindow();
      return levels[level];
    },
  };
}

export function pixelRatio(deviceDpr: number, width: number, height: number, mobile: boolean, quality: RenderQuality) {
  const profile = renderProfiles[quality];
  const deviceLimit = mobile ? profile.mobileDpr : profile.desktopDpr;
  const areaLimit = Math.sqrt(profile.maxCanvasPixels / Math.max(1, width * height));
  return Math.min(deviceDpr || 1, deviceLimit, areaLimit);
}
