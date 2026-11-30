import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createCirculation } from '../dist/navigation/circulation.js';
import { canStand, createWalker, advanceWalker } from '../dist/navigation/walking.js';
import { floors, polarPoint } from '../dist/layout/building.js';
import { buildMall } from '../dist/rendering/mall.js';
import { frameTiming } from '../dist/rendering/frame-timing.js';

const adaptive = frameTiming(true);
for (let i = 0; i < 120; i++) adaptive.update(28, true);
assert.ok(adaptive.scale() <= .9 && adaptive.scale() >= .7);
for (let i = 0; i < 1500; i++) adaptive.update(16.67, true);
assert.equal(adaptive.scale(), 1);
assert.equal(adaptive.summary().count, 600);
assert.equal(adaptive.summary().p95, 16.67);
adaptive.reset();
assert.equal(adaptive.summary().count, 0);
for (let i = 0; i < 300; i++) adaptive.update(32, false);
assert.equal(adaptive.scale(), 1);

const scene = new Scene();
const showNearby = buildMall(scene);
const transport = createCirculation();
let measuredSeconds = 0;
let distance = 0;
let samples = 0;
for (const [floor] of floors.entries()) {
  const walker = createWalker(floor);
  [walker.x, walker.z] = polarPoint(39, 0);
  for (let k = 1; k <= 96; k++) {
    const [x, z] = polarPoint(39, k * Math.PI * 2 / 48);
    for (let step = 0; Math.hypot(walker.x - x, walker.z - z) > .09; step++) {
      assert.ok(step < 520, `Corridor obstructed on floor ${floor + 1}`);
      const dt = [1 / 24, 1 / 60, 1 / 144, 1 / 48][samples++ % 4];
      const prevX = walker.x;
      const prevZ = walker.z;
      const yaw = Math.atan2(walker.x - x, walker.z - z);
      advanceWalker(walker, 0, 1, yaw, dt, transport.support);
      assert.ok(canStand(walker.floor, walker.x, walker.z));
      assert.equal(walker.y, floors[floor].elevation);
      distance += Math.hypot(walker.x - prevX, walker.z - prevZ);
      measuredSeconds += dt;
      if (samples % 15 === 0) {
        showNearby(floor, walker.x, walker.z);
        let resident = 0, visible = 0;
        scene.traverse(object => {
          if (/^Shop \d/.test(object.name) && object.isGroup) {
            resident++;
            if (object.visible) visible++;
          }
        });
        assert.ok(resident <= 14 && visible <= 5);
      }
    }
  }
}
console.log(JSON.stringify({ frames: samples, simulatedMinutes: +(measuredSeconds / 60).toFixed(2),
  walkedMeters: Math.round(distance), movementRate: +(distance / measuredSeconds).toFixed(2), floors: floors.length }));
