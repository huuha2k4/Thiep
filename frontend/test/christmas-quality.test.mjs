import assert from 'node:assert/strict';
import test from 'node:test';
import { createQualityController, pixelRatio, renderProfiles } from '../src/templates/christmas/christmas-01/composables/quality-controller.ts';

function run(controller, frames, interval) {
  let quality;
  for (let index = 0; index < frames; index++) quality = controller.sample(interval);
  return quality;
}

test('quality lowers on sustained jank and recovers gradually at 60 Hz', () => {
  const quality = createQualityController();
  assert.equal(run(quality, 10, 33.3), 'MEDIUM');
  assert.equal(run(quality, 20, 33.3), 'LOW');
  assert.equal(run(quality, 100, 16.67), 'LOW');
  assert.equal(run(quality, 150, 16.67), 'MEDIUM');
  assert.equal(run(quality, 250, 16.67), 'HIGH');
});

test('a single long pause does not lower quality and hidden time does not enter the next sample window', () => {
  const quality = createQualityController();
  assert.equal(run(quality, 20, 33.3), 'MEDIUM');
  quality.reset();
  assert.equal(quality.sample(10_000), 'MEDIUM');
  assert.equal(run(quality, 60, 16.67), 'MEDIUM');
});

test('DPR respects both device resolution and backing-store budget at every tier', () => {
  for (const tier of ['LOW', 'MEDIUM', 'HIGH']) {
    const actual = pixelRatio(3, 1440, 3200, true, tier);
    assert.ok(actual <= renderProfiles[tier].mobileDpr);
    assert.ok(Math.floor(1440 * actual) * Math.floor(3200 * actual) <= renderProfiles[tier].maxCanvasPixels);
    assert.ok(pixelRatio(0.8, 400, 800, true, tier) <= 0.8);
  }
});
