export function canvasPixelRatio() {
  const mobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  return Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 2);
}
