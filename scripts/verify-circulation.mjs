import assert from 'node:assert/strict';
import { Scene, Texture } from 'three';
import { floors } from '../dist/layout/building.js';
import { lifts, liftFrame, railingSpans, toLocal, toWorld, tracks, treadHeight } from '../dist/layout/circulation.js';
import { createCirculation } from '../dist/navigation/circulation.js';
import { advanceWalker, canStand, createWalker } from '../dist/navigation/walking.js';
import { addCirculation } from '../dist/rendering/circulation.js';
import { buildMall } from '../dist/rendering/mall.js';

const dt = 1 / 60;
const position = (walker, angle, x, z) => { [walker.x, walker.z] = toWorld(angle, x, z); };
function until(sim, walker, condition, frames = 3000) {
  for (let step = 0; step < frames && !condition(); step++) sim.tick(walker, dt);
  assert.ok(condition(), 'Transport did not reach the expected state');
}
function walk(sim, walker, yaw, frames, autoBoard = false) {
  for (let step = 0; step < frames; step++) {
    sim.tick(walker, dt);
    if (!sim.riding()) {
      const { x, z } = walker;
      advanceWalker(walker, 0, 1, yaw, dt, sim.support);
      if (autoBoard) sim.board(walker, x, z, dt);
    }
  }
}

let elevatorTrips = 0;
for (const lift of lifts) {
  for (const [start] of floors.entries()) {
    for (const [destination, floor] of floors.entries()) {
      if (start === destination) continue;
      const sim = createCirculation();
      const walker = createWalker(start);
      const car = sim.cars[lift.index];
      position(walker, lift.angle, 0, 29.1);
      assert.equal(sim.interaction(walker).index, lift.index);
      assert.equal(sim.support(start, ...toWorld(lift.angle, 0, liftFrame.front - .1)), false);
      assert.ok(sim.call(lift.index, start));
      until(sim, walker, () => car.floor === start && car.mode === 'open');
      walk(sim, walker, lift.angle, 171);
      assert.ok(sim.interaction(walker)?.inside, `Could not enter lift at ${toLocal(lift.angle, walker.x, walker.z)}`);
      assert.ok(sim.select(lift.index, destination, walker));
      until(sim, walker, () => {
        if (car.occupied) {
          assert.equal(walker.y, car.y);
          assert.equal(walker.floor, start);
        }
        if (car.mode === 'travel') assert.equal(car.door, 0);
        return car.floor === destination && car.mode === 'open';
      });
      assert.equal(walker.floor, destination);
      assert.equal(walker.y, floor.elevation);
      walk(sim, walker, lift.angle + Math.PI, 171);
      assert.ok(!sim.interaction(walker)?.inside);
      assert.ok(canStand(destination, walker.x, walker.z));
      elevatorTrips++;
    }
  }
}

{
  const sim = createCirculation();
  const walker = createWalker();
  position(walker, 0, 0, 29);
  assert.ok(sim.call(0, 0));
  until(sim, walker, () => sim.cars[0].mode === 'closing');
  position(walker, 0, 0, liftFrame.front + .39);
  sim.tick(walker, dt);
  assert.equal(sim.cars[0].mode, 'opening');
}

{
  const sim = createCirculation();
  const walker = createWalker();
  assert.ok(sim.call(0, 4));
  assert.ok(sim.call(0, 2));
  until(sim, walker, () => sim.cars[0].floor === 4 && sim.cars[0].mode === 'open');
  until(sim, walker, () => sim.cars[0].floor === 2 && sim.cars[0].mode === 'open');
}

for (const track of tracks) {
  const start = track.direction === 1 ? track.lower : track.lower + 1;
  const destination = track.direction === 1 ? track.lower + 1 : track.lower;
  const sim = createCirculation();
  const walker = createWalker(start);
  position(walker, track.angle, -track.direction * (track.end + .4), track.z);
  walk(sim, walker, track.angle - track.direction * Math.PI / 2, 180, true);
  assert.ok(sim.riding(), `Could not board track ${track.lower}/${track.direction}`);
  let previousY = walker.y;
  until(sim, walker, () => {
    assert.ok(Math.abs(walker.y - previousY) < .07, 'Escalator vertical discontinuity');
    previousY = walker.y;
    const [x] = toLocal(track.angle, walker.x, walker.z);
    if (Math.abs(x) < 5) assert.ok(Math.abs(walker.y - treadHeight(track, x, sim.time())) < 1e-7);
    return !sim.riding();
  });
  assert.equal(walker.floor, destination);
  assert.equal(walker.y, floors[destination].elevation);
  assert.ok(canStand(destination, walker.x, walker.z));
  const guarded = toWorld(track.angle, -track.direction * 3.8, track.z);
  assert.equal(sim.support(start, ...guarded) ?? canStand(start, ...guarded), false);

  const angle = (track.angle + Math.atan2(track.direction * Math.sqrt(27 ** 2 - track.z ** 2), track.z)
    + 2 * Math.PI) % (2 * Math.PI);
  assert.ok(!railingSpans(destination).some(([a, b]) => angle > a && angle < b));
}

for (const [index, floor] of floors.entries()) {
  const sim = createCirculation();
  const walker = createWalker(index);
  for (const store of floor.stores) {
    const [a, b] = store.angleRange;
    const angle = (a + b) / 2;
    position(walker, angle, 0, 40);
    walk(sim, walker, store.inwardYaw, 240);
    assert.ok(Math.hypot(walker.x, walker.z) > 46, `Blocked store ${store.id}`);
    walk(sim, walker, angle, 240);
    assert.ok(Math.abs(Math.hypot(walker.x, walker.z) - 40) < .001);
  }
}

const scene = new Scene();
const atlas = new Texture();
atlas.channel = 1;
const showNearby = buildMall(scene, { lightMap: atlas });
const animate = addCirculation(scene, createCirculation().cars, {});
showNearby(0, -6, 34);
animate(createWalker(), dt);
let batches = 0;
let triangles = 0;
let bakedBatches = 0;
scene.traverseVisible((mesh) => {
  if (!mesh.isMesh) return;
  batches++;
  triangles += (mesh.count ?? 1) * mesh.geometry.index.count / 3;
  if (mesh.material.lightMap) {
    assert.equal(mesh.geometry.attributes.uv1.count, mesh.geometry.attributes.position.count);
    bakedBatches++;
  }
});
assert.equal(bakedBatches, 15);
console.log(JSON.stringify({ elevatorTrips, escalatorTrips: tracks.length, batches, triangles, bakedBatches }));
