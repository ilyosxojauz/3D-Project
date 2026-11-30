import { mkdir, writeFile } from 'node:fs/promises';
import { Color, Matrix4, Mesh, Scene } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildMall } from '../dist/rendering/mall.js';
import { addCirculation } from '../dist/rendering/circulation.js';
import { createCirculation } from '../dist/navigation/circulation.js';
import { createWalker } from '../dist/navigation/walking.js';
import { floors } from '../dist/layout/building.js';
import { publicPlacements } from '../dist/layout/public-area.js';
import { storeConfigurations } from '../dist/layout/stores.js';

const directory = new URL('../.preview/lighting/', import.meta.url);
await mkdir(directory, { recursive: true });

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const start = performance.now();
const scene = new Scene();
const showNearby = buildMall(scene);
const constructionMs = Math.round(performance.now() - start);
showNearby(2, -6, 34);
const transport = createCirculation();
const update = addCirculation(scene, transport.cars, {});
transport.cars[0].door = 1;
update(createWalker(2), 0);

const instances = [];
let batches = 0;
let triangles = 0;
scene.traverseVisible((mesh) => {
  if (!mesh.isMesh) return;
  if (mesh.material.map?.isDataTexture) mesh.material.map = null;
  const repetitions = mesh.isInstancedMesh ? mesh.count : 1;
  if (mesh.isInstancedMesh) instances.push(mesh);
  batches++;
  triangles += mesh.geometry.index.count / 3 * repetitions;
  for (const key of ['position', 'normal', 'uv']) {
    if (!mesh.geometry.attributes[key].array.every(Number.isFinite)) {
      throw new Error(`Non-finite ${key} on ${mesh.name}`);
    }
  }
});
console.log(JSON.stringify({ constructionMs, batches, triangles }));

for (const instanced of instances) {
  const transform = new Matrix4();
  const color = new Color();
  const tinted = new Map();
  instanced.updateMatrix();
  for (let index = 0; index < instanced.count; index++) {
    instanced.getMatrixAt(index, transform);
    transform.premultiply(instanced.matrix);
    let material = instanced.material;
    if (instanced.instanceColor) {
      instanced.getColorAt(index, color);
      const variant = color.getHexString();
      if (!tinted.has(variant)) {
        const surface = material.clone();
        surface.color.multiply(color);
        tinted.set(variant, surface);
      }
      material = tinted.get(variant);
    }
    const mesh = new Mesh(instanced.geometry, material);
    mesh.applyMatrix4(transform);
    mesh.name = `${instanced.name} ${index + 1}`;
    instanced.parent.add(mesh);
  }
  instanced.removeFromParent();
}

for (const child of [...scene.children]) if (child.isLight) child.removeFromParent();
const glb = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true });
await writeFile(new URL('walking-interior.glb', directory), new Uint8Array(glb));
await writeFile(new URL('wayfinding.json', directory), JSON.stringify({
  floors: floors.map(floor => ({ ...floor, stores: floor.stores.map(store => ({
    ...store, label: storeConfigurations.get(store.id).signage.text,
  })) })),
  publicPlacements,
}));
