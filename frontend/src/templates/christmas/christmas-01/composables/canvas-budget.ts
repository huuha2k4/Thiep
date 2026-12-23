import { pixelRatio, type RenderQuality } from './quality-controller';

export function canvasPixelRatio(width: number, height: number, quality: RenderQuality) {
  const mobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  return pixelRatio(window.devicePixelRatio, width, height, mobile, quality);
}
