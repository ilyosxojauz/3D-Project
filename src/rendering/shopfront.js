import { InstancedMesh, Matrix4 } from 'three';
import { bayAngle, building, entranceHalfAngle, floors, polarPoint } from '../layout/building.js';
import { storefrontPier } from './assets/storefront-pier.js';
import { authoredGeometry, curve, radialBox } from './geometry.js';

const { storefrontRadius: front, perimeterRadius: wall } = building;
export const pierAxis = front + 0.19;

export function addPiers(scene, materials) {
  const count = building.floorCount * building.storesPerFloor;
  const transform = new Matrix4();
  for (const part of storefrontPier) {
    const mesh = new InstancedMesh(authoredGeometry(part), materials[part.finish], count);
    mesh.name = `Storefront piers/${part.finish}`;
    for (const [floorIndex, floor] of floors.entries()) {
      for (let bay = 0; bay < building.storesPerFloor; bay++) {
        const angle = bay * bayAngle;
        const [x, z] = polarPoint(pierAxis, angle);
        transform.makeRotationY(angle).setPosition(x, floor.elevation, z);
        mesh.setMatrixAt(floorIndex * building.storesPerFloor + bay, transform);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.userData.staticInstances = true;
    scene.add(mesh);
  }
}

export function buildFront(add, store, level) {
  const [start, end] = store.angleRange;
  const center = (start + end) / 2;
  const left = center - entranceHalfAngle;
  const right = center + entranceHalfAngle;
  const strip = (finish, profile, a = start, b = end) => (
    add(finish, curve(profile.map(([offset, y]) => [front + offset, level + y]), a, b, 'surface', 320))
  );

  for (const [a, b] of [[start, left], [right, end]]) {
    strip('glass', [[0.025, 0.15], [0.025, 4.17]], a, b);
    strip('bronze', [[-0.045, 0], [-0.045, 0.12], [-0.015, 0.15], [0.15, 0.15]], a, b);
    for (let mullion = 1; mullion < 3; mullion++) {
      add('bronze', radialBox(a + (b - a) * mullion / 3, front + 0.025, level + 2.15, 0.065, 4.05, 0.13));
    }
  }
  for (const edge of [left, right]) {
    const frame = edge + Math.sign(edge - center) * 0.0026;
    add('brass', radialBox(frame, front, level + 2.09, 0.18, 4.18, 0.28, .008));
    add('shadow', radialBox(frame, front + 0.145, level + 2.09, 0.13, 4.17, 0.012));
  }

  strip('brass', [[-0.155, 4.05], [-0.155, 4.12], [-0.117, 4.165], [0.14, 4.165]], left, right);
  strip('shadow', [[-0.035, 4.17], [-0.035, 4.265]]);
  strip('light', [[-0.06, 4.20], [-0.06, 4.228]]);
  strip('walnut', [[-0.105, 4.255], [-0.122, 4.30], [-0.122, 4.91], [-0.07, 4.965]]);
  strip('shadow', [[0.015, 4.965], [0.015, 5.025]]);
  strip('limestone', [[-0.02, 5.025], [-0.085, 5.085], [-0.085, 5.58], [-0.045, 5.66], [0, 5.72]]);

  // Recessed panel joints follow the wall curvature. The pier conceals the
  // construction joint between adjacent bays.
  for (const division of [0.23, 0.77]) {
    const axis = start + (end - start) * division;
    strip('shadow', [[-0.09, 5.081], [-0.09, 5.58]], axis - 0.00029, axis + 0.00029);
  }
}

export function buildStoreShell(add, store, level) {
  const [start, end] = store.angleRange;
  const length = wall - front - 0.25;
  add('store', radialBox(start, front + length / 2, level + 2.86, building.partitionHalfWidth * 2, 5.72, length));
  add('shadow', radialBox(start, front + length / 2 + .11, level + .077,
    building.partitionHalfWidth * 2 + .019, .154, length - .24));
  add('back', curve([[wall - 0.25, level], [wall - 0.25, level + 5.74]], start, end));
}

export function buildStoreDetails(add, store, level) {
  const [start, end] = store.angleRange;
  const center = (start + end) / 2;
  add('walnut', curve([[wall - 0.33, level + 0.08], [wall - 0.33, level + 1.06]], start, end));
  add('bronze', curve([[wall - 0.35, level + 1.06], [wall - 0.35, level + 1.1]], start, end));
  for (const angle of [center - 0.078, center + 0.078]) {
    add('light', radialBox(angle, (front + wall) / 2, level + 5.684, 0.085, 0.045, wall - front - 4));
  }
}
