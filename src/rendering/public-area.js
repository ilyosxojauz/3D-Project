import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, Quaternion, Vector2, Vector3,
} from 'three';
import { publicPlacements } from '../layout/public-area.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export function buildPublicArea(scene, materials) {
  const planterX = 1.93;
  const queue = [];
  const box = (material, dimensions, position) =>
    queue.push([new BoxGeometry(...dimensions), material, position]);
  const mesh = (geometry, material, position) => queue.push([geometry, material, position]);

  // Solid stone supports and a slatted, softly profiled walnut seat.
  const seat = new LatheGeometry([
    [0, -.042], [.28, -.042], [.32, -.019], [.322, .019], [.302, .043], [0, .043],
  ].map(([r, y]) => new Vector2(r, y)), 32);
  seat.scale(4.2, 1, 1.65);
  mesh(seat, materials.walnut, [0, .48, 0]);
  for (const x of [-.92, .92]) {
    mesh(new CylinderGeometry(.19, .255, .45, 20).scale(1, 1, 1.29), materials.limestone, [x, .225, 0]);
  }
  for (let row = 0; row < 3; row++) {
    box(materials.walnut, [2.25, .069, .044], [0, .68 + row * .084, .37]);
  }
  for (const x of [-.84, .84]) box(materials.bronze, [.042, .50, .048], [x, .64, .36]);

  const pot = new LatheGeometry([
    [0, 0], [.39, 0], [.43, .075], [.55, .605], [.555, .646], [.52, .675],
    [.477, .675], [.467, .64], [.449, .57], [0, .57],
  ].map(([r, y]) => new Vector2(r, y)), 36);
  mesh(pot, materials.limestone, [planterX, 0, 0]);
  mesh(new CylinderGeometry(.438, .438, .024, 24), materials.shadow, [planterX, .607, 0]);

  box(materials.limestone, [.65, .17, .46], [-1.88, .085, .12]);
  box(materials.bronze, [.105, 1.64, .12], [-1.88, .84, .12]);
  box(materials.bronze, [.76, 1.05, .124], [-1.88, 1.49, .07]);
  box(materials.shadow, [.71, .99, .13], [-1.88, 1.49, .06]);
  box(materials.light, [.67, .023, .015], [-1.88, .982, -.016]);

  const root = new Group();
  root.name = 'Public seating and directories';
  scene.add(root);
  const placement = new Matrix4();
  const offset = new Matrix4();
  const byMaterial = new Map();
  for (const [geometry, material, [x, y, z]] of queue) {
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    byMaterial.get(material).push(geometry.translate(x, y, z));
  }
  for (const [material, parts] of byMaterial) {
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    if (parts.length > 1) for (const part of parts) part.dispose();
    const instances = new InstancedMesh(geometry, material, publicPlacements.length);
    for (const [index, spot] of publicPlacements.entries()) {
      placement.makeRotationY(spot.angle).setPosition(spot.x, spot.elevation, spot.z);
      instances.setMatrixAt(index, placement);
    }
    instances.instanceMatrix.needsUpdate = true;
    instances.userData.staticInstances = true;
    root.add(instances);
  }

  // Folded, tapered leaflets on upright and arching stems. One instanced mesh
  // carries the foliage on all floors.
  const leaf = new BufferGeometry();
  leaf.setAttribute('position', new Float32BufferAttribute([
    0, 0, 0, -.077, -.026, .105, 0, .062, .156, .077, -.026, .105,
    -.052, -.015, .235, .052, -.015, .235, 0, .016, .305,
  ], 3));
  leaf.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 5, 3, 2, 4, 6, 2, 6, 5]);
  leaf.setAttribute('uv', new Float32BufferAttribute([.5, 0, 0, .35, .5, .51, 1, .35, 0, .76, 1, .76, .5, 1], 2));
  leaf.computeVertexNormals();
  const foliage = new MeshStandardMaterial({ color: '#ffffff', side: DoubleSide, roughness: .71 });
  const count = 42;
  const leaves = new InstancedMesh(leaf, foliage, publicPlacements.length * count);
  const stems = new InstancedMesh(new CylinderGeometry(.006, .012, 1, 5),
    new MeshStandardMaterial({ color: '#49533a', roughness: .8 }), publicPlacements.length * 7);
  const color = new Color();
  const plantRoot = new Matrix4();
  const tilt = new Matrix4();
  const foliageColors = ['#456046', '#354f37', '#536c46', '#3e593c'];
  const start = new Vector3();
  const tip = new Vector3();
  const direction = new Vector3();
  const up = new Vector3(0, 1, 0);
  const center = new Vector3();
  const scale = new Vector3();
  const orientation = new Quaternion();
  publicPlacements.forEach((spot, index) => {
    placement.makeRotationY(spot.angle).setPosition(spot.x, spot.elevation, spot.z);
    plantRoot.copy(placement).multiply(offset.makeTranslation(planterX, .62, 0));
    for (let branch = 0; branch < 7; branch++) {
      const angle = branch * Math.PI * 2 / 7;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      start.set(.05 * sin, -.015, .05 * cos);
      tip.set(.32 * sin, .66 + .10 * Math.cos(branch), .32 * cos);
      direction.subVectors(tip, start);
      scale.set(1, direction.length(), 1);
      orientation.setFromUnitVectors(up, direction.normalize());
      center.addVectors(start, tip).multiplyScalar(.5);
      offset.compose(center, orientation, scale);
      stems.setMatrixAt(index * 7 + branch, placement.copy(plantRoot).multiply(offset));
    }
    for (let n = 0; n < count; n++) {
      const branch = Math.floor(n / 6);
      const along = (n % 6) / 5;
      const angle = branch * Math.PI * 2 / 7;
      const radius = .09 + along * .21;
      const heading = angle + (n % 2 ? .71 : -.71);
      offset.makeRotationY(heading).multiply(tilt.makeRotationX(-.84 + along * .58))
        .setPosition(radius * Math.sin(angle), .07 + along * (.55 + .1 * Math.cos(branch)),
          radius * Math.cos(angle));
      leaves.setMatrixAt(index * count + n, placement.copy(plantRoot).multiply(offset));
      leaves.setColorAt(index * count + n, color.set(foliageColors[(n + branch) % 4]));
    }
  });
  leaves.instanceMatrix.needsUpdate = true;
  leaves.instanceColor.needsUpdate = true;
  stems.instanceMatrix.needsUpdate = true;
  stems.userData.staticInstances = leaves.userData.staticInstances = true;
  root.add(stems, leaves);
}
