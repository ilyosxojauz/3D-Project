import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Scene } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { floors, polarPoint } from '../dist/layout/building.js';
import { publicPlacements } from '../dist/layout/public-area.js';
import { storeConfigurations } from '../dist/layout/stores.js';
import { canStand } from '../dist/navigation/walking.js';
import { addWayfinding } from '../dist/rendering/wayfinding.js';
import { createShowrooms } from '../dist/rendering/showrooms.js';

assert.equal(storeConfigurations.size, 80);
assert.ok([...storeConfigurations.values()].every(store => store.id === store.signage.text && store.showroom === null));
assert.equal(publicPlacements.length, 20);
for (const point of publicPlacements) {
  assert.equal(canStand(point.floor - 1, point.x, point.z), false);
  for (const radius of [33, 38]) assert.ok(canStand(point.floor - 1, ...polarPoint(radius, point.angle)));
}

const text = [];
globalThis.document = {
  createElement: () => ({
    getContext: () => ({ fillRect() {}, strokeRect() {}, fillText: value => text.push(value) }),
  }),
};
const scene = new Scene();
addWayfinding(scene);
delete globalThis.document;
assert.ok([...storeConfigurations.keys()].every(id => text.includes(id)));
assert.equal(text.filter(line => line.endsWith('-QAVAT')).length, 5);
assert.equal(scene.children[0].children.length, 2);

// Reuse a real local GLB as a test fixture without configuring any production shop.
const source = await readFile(new URL('../assets/source/storefront_pier.glb', import.meta.url));
const buffer = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
let loads = 0;
const manager = createShowrooms(scene, () => {}, async () => {
  loads++;
  const model = await new GLTFLoader().parseAsync(buffer, '');
  return model.scene;
});
manager.update(0, 0, 0);
assert.equal(loads, 0);
for (const store of floors[0].stores.slice(0, 4)) {
  const current = storeConfigurations.get(store.id);
  storeConfigurations.set(store.id, {
    ...current,
    showroom: { file: 'fixture.glb', offset: [0, 0, 6], yaw: 0, scale: 1,
      fixtures: [{ x: 0, z: 6, halfWidth: .5, halfDepth: .5 }] },
  });
  const angle = store.inwardYaw - Math.PI;
  assert.equal(canStand(0, ...polarPoint(49, angle)), false);
  manager.update(0, ...polarPoint(20, angle));
  assert.equal(loads, floors[0].stores.indexOf(store));
  manager.update(0, ...polarPoint(39, angle));
  manager.update(0, ...polarPoint(39, angle));
  for (let i = 0; i < 100 && !scene.getObjectByName(`Showroom ${store.id}`); i++) {
    await new Promise(resolve => setTimeout(resolve, 1));
  }
  const room = scene.getObjectByName(`Showroom ${store.id}`);
  assert.ok(room?.visible);
  assert.deepEqual(room.position.toArray(), store.entrance);
  assert.deepEqual(room.children[0].position.toArray(), [0, 0, 6]);
  assert.ok(scene.children.filter(root => root.name.startsWith('Showroom ')).length <= 3);
  assert.equal(scene.children.filter(root => root.name.startsWith('Showroom ') && root.visible).length, 1);
}
assert.equal(loads, 4);
assert.equal(scene.getObjectByName('Showroom 1-01'), undefined);
manager.dispose();
assert.equal(scene.children.filter(root => root.name.startsWith('Showroom ')).length, 0);
console.log('80 numbered empty stores, 20 public pocket collisions, two signage batches, and real GLB loading/placement/eviction passed.');
