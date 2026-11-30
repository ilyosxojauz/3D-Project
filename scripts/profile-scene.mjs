import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Frustum, Matrix4, PerspectiveCamera, Scene } from 'three';

const source = process.argv[2] ?? 'dist';
const moduleAt = (path) => import(pathToFileURL(resolve(source, path)).href);
const { buildMall } = await moduleAt('rendering/mall.js');
const { addCirculation } = await moduleAt('rendering/circulation.js');
const { createCirculation } = await moduleAt('navigation/circulation.js');
const { createWalker } = await moduleAt('navigation/walking.js');
const { floors, interiorSpawn, polarPoint } = await moduleAt('layout/building.js');
const scene = new Scene();
const start = performance.now();
const show = buildMall(scene);
const transport = createCirculation();
const animate = addCirculation(scene, transport.cars, {});
const instanceCull = existsSync(resolve(source, 'rendering/instance-culling.js'))
  ? (await moduleAt('rendering/instance-culling.js')).staticInstanceCuller(scene)
  : () => {};
const buildMs = performance.now() - start;
const camera = new PerspectiveCamera(62, 1440 / 900, .08, 185);
camera.rotation.order = 'YXZ';
const frustum = new Frustum();
const matrix = new Matrix4();
const samples = [];
let cullTotal = 0;
function sample(walker, yaw, pitch = .09) {
  const { x, y, z, floor } = walker;
  show(floor, x, z);
  animate(walker, 0);
  camera.position.set(x, y + 1.7, z);
  camera.rotation.set(pitch, yaw, 0);
  camera.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  const cullStart = performance.now();
  instanceCull(camera);
  cullTotal += performance.now() - cullStart;
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let batches = 0;
  let triangles = 0;
  scene.traverseVisible(object => {
    if (!object.isMesh || (object.frustumCulled && !frustum.intersectsObject(object))) return;
    batches++;
    triangles += (object.count ?? 1) * (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  return { batches, triangles };
}
const spawn = sample(createWalker(), interiorSpawn.yaw);
for (const [index] of floors.entries()) {
  const walker = createWalker(index);
  for (const radius of [30, 36, 42, 58]) {
    for (let bay = 0; bay < 16; bay += 2) {
      const angle = (bay + .5) * Math.PI / 8;
      [walker.x, walker.z] = polarPoint(radius, angle);
      for (const look of [angle, angle + Math.PI / 2, angle + Math.PI]) {
        samples.push(sample(walker, look));
      }
    }
  }
}
function metric(key, fraction) {
  const values = samples.map(sample => sample[key]).sort((a, b) => a - b);
  return values[Math.min(values.length - 1, Math.floor(values.length * fraction))];
}
let residentMeshes = 0;
const buffers = new Set();
scene.traverse(object => {
  if (!object.isMesh) return;
  residentMeshes++;
  const geometry = object.geometry;
  for (const attribute of [geometry.index, object.instanceMatrix, object.instanceColor, ...Object.values(geometry.attributes)]) {
    if (attribute?.array) buffers.add(attribute.array.buffer);
  }
});
console.log(JSON.stringify({
  source, buildMs: Math.round(buildMs), views: samples.length, spawn, residentMeshes,
  geometryBytes: [...buffers].reduce((sum, buffer) => sum + buffer.byteLength, 0),
  medianBatches: metric('batches', .5), p95Batches: metric('batches', .95),
  medianTriangles: metric('triangles', .5), p95Triangles: metric('triangles', .95),
  meanCullMs: +(cullTotal / (samples.length + 1)).toFixed(3),
}));
