import {
  BoxGeometry, BufferGeometry, DataTexture, Float32BufferAttribute, Group, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PointLight, RepeatWrapping, Sphere, SRGBColorSpace, Vector3,
} from 'three';
import { building, floors } from '../layout/building.js';
import { beltSpeed, doorTravel, liftFrame, lifts, slopeHalf, slopeTransition, stepTopOffset, toLocal, toWorld, tracks, trackHalf, trackHeight, treadLayout } from '../layout/circulation.js';
import { batches, chamferBox } from './geometry.js';
import { createMaterials } from './materials.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const digits = [[0, 1, 2, 3, 4, 5], [1, 2], [0, 1, 6, 4, 3], [0, 1, 6, 2, 3], [5, 6, 1, 2], [0, 5, 6, 2, 3]];
const segments = [[0, 0.10], [0.057, 0.052], [0.057, -0.052], [0, -0.10], [-0.057, -0.052],
  [-0.057, 0.052], [0, 0]];
const indicatorMaterial = new MeshBasicMaterial({ color: '#ffdfb4', toneMapped: false });

const solidBox = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z);
const frameBox = (w, h, d, x, y, z) => chamferBox(w, h, d, .009).translate(x, y, z);

function rubber() {
  const data = new Uint8Array(128 * 4);
  for (let x = 0; x < 128; x++) {
    const shade = x < 2 ? 201 : 226 + Math.round(4 * Math.sin(x * Math.PI / 64));
    data.set([shade, shade, shade, 255], x * 4);
  }
  const map = new DataTexture(data, 128, 1);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return new MeshStandardMaterial({ color: '#51473e', roughness: 0.76, map });
}

function createDisplays(scene) {
  const records = [];
  const display = new InstancedMesh(new BoxGeometry(), indicatorMaterial, (lifts.length * (floors.length + 1) + tracks.length) * 9);
  display.name = 'Transport indicators';
  display.count = 0;
  display.frustumCulled = false;
  scene.add(display);
  const local = new Matrix4();
  const projected = new Matrix4();
  const world = new Vector3();
  let last = '';
  return {
    add(parent, x, y, z, width = 1) {
      const marker = new Group();
      marker.position.set(x, y, z);
      marker.scale.setScalar(width);
      parent.add(marker);
      const record = { marker, digits: [], key: '', visible: false };
      records.push(record);
      return (floor, direction) => {
        const key = `${floor}:${direction}`;
        if (key === record.key) return;
        record.key = key;
        record.digits = digits[floor + 1].map(part => {
          const [x, y] = segments[part];
          const flat = part === 0 || part === 3 || part === 6;
          return new Matrix4().makeScale(flat ? .095 : .022, flat ? .022 : .075, .015).setPosition(x, y, 0);
        });
        if (direction) {
          for (const sign of [-1, 1]) {
            local.makeRotationZ(sign * direction * .63).scale({ x: .021, y: .085, z: .015 });
            record.digits.push(local.clone().setPosition(.23 + sign * .023, .01, 0));
          }
        }
      };
    },
    update(walker) {
      let signature = '';
      records.forEach((record, index) => {
        record.marker.updateWorldMatrix(true, false);
        world.setFromMatrixPosition(record.marker.matrixWorld);
        record.visible = (world.x - walker.x) ** 2 + (world.y - walker.y - 1.7) ** 2 + (world.z - walker.z) ** 2 < 28 ** 2;
        if (record.visible) signature += `${index}:${record.key}:${world.y};`;
      });
      if (signature === last) return;
      last = signature;
      let index = 0;
      for (const record of records) {
        if (!record.visible) continue;
        for (const matrix of record.digits) {
          display.setMatrixAt(index++, projected.multiplyMatrices(record.marker.matrixWorld, matrix));
        }
      }
      display.count = index;
      display.visible = index > 0;
      display.instanceMatrix.needsUpdate = true;
    },
  };
}

function createDoorBank(scene, materials) {
  const count = lifts.length * (floors.length + 1) * 2;
  const frames = [
    solidBox(0.91, 0.31, 0.085, 0, 0.16, 0),
    solidBox(0.91, 0.21, 0.085, 0, 2.69, 0),
    ...[-1, 1].map(side => solidBox(0.056, 2.75, 0.084, side * 0.43, 1.39, 0)),
  ];
  const leaves = [
    new InstancedMesh(mergeGeometries(frames), materials.brass, count),
    new InstancedMesh(solidBox(0.82, 2.25, 0.045, 0, 1.48, 0), materials.glass, count),
  ];
  for (const frame of frames) frame.dispose();
  for (const mesh of leaves) {
    mesh.name = 'Sliding lift doors';
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  let index = 0;
  let invalid = false;
  const matrix = new Matrix4();
  return {
    door(angle, z, initialY) {
      const first = index;
      index += 2;
      let previousAmount = -1;
      let previousY = Number.NaN;
      return (amount, y = initialY) => {
        if (previousAmount === amount && previousY === y) return;
        previousAmount = amount;
        previousY = y;
        for (let side = 0; side < 2; side++) {
          const localX = (side * 2 - 1) * (0.46 + amount * 0.90);
          const [x, worldZ] = toWorld(angle, localX, z);
          matrix.makeRotationY(angle).setPosition(x, y, worldZ);
          for (const leaf of leaves) leaf.setMatrixAt(first + side, matrix);
        }
        invalid = true;
      };
    },
    flush() {
      if (!invalid) return;
      for (const leaf of leaves) leaf.instanceMatrix.needsUpdate = true;
      invalid = false;
    },
  };
}

function buildLift(scene, lift, materials, doors, displays) {
  const { front, back, cabinHalf, bridgeHalf, landing } = liftFrame;
  const root = new Group();
  root.rotation.y = lift.angle;
  root.name = `Lift ${lift.index + 1}`;
  scene.add(root);
  const shell = batches(root, materials);
  const { add } = shell;
  const depth = front - back;
  const centerZ = (front + back) / 2;
  const top = floors.at(-1).elevation + 3.7;
  for (const sign of [-1, 1]) {
    for (const z of [back, front]) add('bronze', solidBox(0.16, top, 0.16, sign * 1.82, top / 2, z));
    add('railGlass', solidBox(0.024, top, depth, sign * 1.82, top / 2, centerZ));
  }
  add('railGlass', solidBox(3.68, top, 0.025, 0, top / 2, back));

  const landings = floors.map(({ elevation }) => {
    add('limestone', solidBox(bridgeHalf * 2, 0.24, landing - front, 0, elevation - 0.103, (front + landing) / 2));
    for (const side of [-1, 1]) {
      const x = side * bridgeHalf;
      add('railGlass', solidBox(0.026, 1.04, landing - front, x, elevation + 0.58, (front + landing) / 2));
      add('brass', solidBox(0.065, 0.062, landing - front, x, elevation + 1.1, (front + landing) / 2));
      add('bronze', frameBox(0.16, 2.8, 0.20, side * 1.76, elevation + 1.4, front + 0.1));
      add('bronze', frameBox(0.055, 2.8, 0.13, side * 0.95, elevation + 1.4, front + 0.125));
      add('railGlass', solidBox(0.79, 2.63, 0.025, side * 1.35, elevation + 1.39, front + 0.18));
    }
    add('bronze', frameBox(3.61, 0.41, 0.21, 0, elevation + 2.95, front + 0.1));
    add('shadow', solidBox(0.66, 0.26, 0.06, 0.07, elevation + 2.97, front + 0.223));
    add('brass', solidBox(0.11, 0.18, 0.07, 1.40, elevation + 1.20, front + 0.22));
    return {
      doors: doors.door(lift.angle, front + 0.065, elevation),
      indicator: displays.add(root, 0.071, elevation + 2.97, front + 0.26),
    };
  });
  shell.finish();

  const cabin = new Group();
  cabin.name = `Moving cabin ${lift.index + 1}`;
  root.add(cabin);
  const parts = batches(cabin, materials);
  const part = parts.add;
  part('threshold', solidBox(cabinHalf * 2, 0.17, depth, 0, -0.068, centerZ));
  part('bronze', solidBox(cabinHalf * 2, 0.16, depth, 0, 2.79, centerZ));
  part('ceiling', solidBox(cabinHalf * 2 - 0.16, 0.10, depth - 0.22, 0, 2.70, centerZ));
  part('walnut', solidBox(cabinHalf * 2, 0.68, 0.075, 0, 0.36, back + 0.07));
  part('railGlass', solidBox(cabinHalf * 2, 1.92, 0.024, 0, 1.66, back + 0.05));
  part('shadow', solidBox(0.23, 0.54, 0.05, cabinHalf - 0.22, 1.2, front - 0.55));
  for (let row = 0; row < 5; row++) {
    const y = 1.365 - row * 0.083;
    part('brass', solidBox(0.108, 0.063, 0.025, cabinHalf - 0.22, y, front - 0.58));
    for (const segment of digits[row + 1]) {
      const [u, v] = segments[segment];
      const flat = segment === 0 || segment === 3 || segment === 6;
      part('light', solidBox(flat ? 0.022 : 0.004, flat ? 0.004 : 0.016, 0.004,
        cabinHalf - 0.22 - u * 0.22, y + v * 0.22, front - 0.595));
    }
  }
  for (const sign of [-1, 1]) {
    part('railGlass', solidBox(0.035, 2.50, depth, sign * cabinHalf, 1.34, centerZ));
    part('brass', solidBox(0.055, 0.065, depth - 0.20, sign * (cabinHalf - 0.07), 1.05, centerZ));
    part('light', solidBox(0.065, 0.018, depth - 0.42, sign * 1.07, 2.64, centerZ));
    for (const z of [back + 0.03, front - 0.06]) {
      part('brass', solidBox(0.09, 2.7, 0.10, sign * cabinHalf, 1.35, z));
    }
  }
  parts.finish();
  const cabinDoor = doors.door(lift.angle, front - 0.035, 0);
  const inside = displays.add(cabin, 0.1, 2.43, back + 0.11, 0.70);
  return (car) => {
    cabin.position.y = car.y;
    cabinDoor(doorTravel(car.door), car.y);
    const direction = Math.sign(car.target - car.floor);
    const shownFloor = Math.round(car.y / building.floorHeight);
    inside(shownFloor, direction);
    for (const [index, landing] of landings.entries()) {
      landing.doors(car.floor === index ? doorTravel(car.door) : 0);
      landing.indicator(shownFloor, direction);
    }
  };
}

function escalatorSweep(track, height, depth, offset, z, uvLength = 3.2) {
  const starts = Array.from({ length: 5 }, (_, i) => -slopeHalf + i * slopeTransition / 4);
  const ends = starts.map(x => -x).reverse();
  const stations = [-track.end, ...starts, ...ends, track.end];
  const section = [[-height / 2, -depth / 2], [height / 2, -depth / 2],
    [height / 2, depth / 2], [-height / 2, depth / 2]];
  const positions = [], uvs = [], indices = [];
  const put = (x, [y, side], v) => {
    positions.push(x, trackHeight(track, x) + offset + y, z + side);
    uvs.push(x / uvLength, v);
  };
  for (let face = 0; face < 4; face++) {
    const base = positions.length / 3;
    stations.forEach(x => {
      put(x, section[face], 0);
      put(x, section[(face + 1) % 4], 1);
    });
    for (let i = 0; i + 1 < stations.length; i++) {
      const a = base + 2 * i;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  for (const x of [-track.end, track.end]) {
    const base = positions.length / 3;
    section.forEach((point, index) => put(x, point, index / 3));
    if (x < 0) indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    else indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildEscalator(scene, track, materials, handrail, displays) {
  const root = new Group();
  root.name = `Escalator ${track.lower + 1} ${track.direction === 1 ? 'up' : 'down'}`;
  root.rotation.y = track.angle;
  scene.add(root);
  const rail = batches(root, { ...materials, handrail });
  rail.add('bronze', escalatorSweep(track, .30, trackHalf * 2, -.37, track.z));
  for (const side of [-1, 1]) {
    const z = track.z + side * trackHalf;
    rail.add('railGlass', escalatorSweep(track, .83, .034, .49, z));
    rail.add('brass', escalatorSweep(track, .058, .072, .98, z));
    rail.add('handrail', escalatorSweep(track, .072, .094, 1.04, z, 2.5));
    rail.add('light', escalatorSweep(track, .023, .027, .06, z - side * .023));
  }
  for (const x of [-track.end, track.end]) {
    rail.add('threshold', solidBox(0.48, 0.11, trackHalf * 2, x, trackHeight(track, x) - 0.033, track.z));
  }
  const entrance = -track.direction * (track.end - 0.20);
  const atEntrance = trackHeight(track, entrance);
  const sign = new Group();
  sign.rotation.y = -track.direction * Math.PI / 2;
  sign.position.set(entrance, atEntrance + 1.02, track.z + trackHalf - .015);
  root.add(sign);
  const signFace = displays.add(sign, 0, 0.16, 0.065, 0.67);
  signFace(track.direction === 1 ? track.lower + 1 : track.lower, track.direction);
  sign.add(new Mesh(solidBox(0.35, 0.32, 0.12, 0.05, 0.16, 0), materials.shadow));
  rail.finish();
  const { count, spacing } = treadLayout(track, 0);
  const step = new BoxGeometry(spacing + 0.018, 0.21, trackHalf * 2 - 0.12);
  const belt = new InstancedMesh(step, materials.tread, count);
  belt.name = 'Moving escalator steps';
  belt.boundingSphere = new Sphere(new Vector3(0, trackHeight(track, 0), track.z),
    Math.hypot(track.end, building.floorHeight / 2, trackHalf) + 0.25);
  root.add(belt);
  const matrix = new Matrix4();
  function move(time) {
    const { first } = treadLayout(track, time);
    for (let index = 0; index < count; index++) {
      const x = first + index * spacing;
      belt.setMatrixAt(index, matrix.makeTranslation(x, trackHeight(track, x) + stepTopOffset - .105, track.z));
    }
    belt.instanceMatrix.needsUpdate = true;
    handrail.map.offset.x = -time * beltSpeed * track.direction / 2.5;
  }
  move(0);
  return move;
}

export function addCirculation(scene, cars, finishes) {
  const materials = createMaterials({ maps: finishes.maps });
  materials.tread = new MeshStandardMaterial({ color: '#565758', roughness: .43, metalness: .74 });
  const doors = createDoorBank(scene, materials);
  const displays = createDisplays(scene);
  const elevators = lifts.map(lift => buildLift(scene, lift, materials, doors, displays));
  const handrails = [rubber(), rubber()];
  const escalators = tracks.map(track => buildEscalator(scene, track, materials,
    handrails[track.direction === 1 ? 0 : 1], displays));
  const cabinLight = new PointLight('#ffdfb6', 0, 4, 2);
  scene.add(cabinLight);
  return function update(walker, time) {
    elevators.forEach((updateLift, index) => updateLift(cars[index]));
    doors.flush();
    displays.update(walker);
    let animate = false;
    tracks.forEach((track, index) => {
      if (Math.abs(track.lower - walker.floor) > 1) return;
      const [x, z] = toLocal(track.angle, walker.x, walker.z);
      if (Math.abs(x) < track.end + 5 && Math.abs(z - track.z) < 10) {
        escalators[index](time);
        animate = true;
      }
    });
    const nearby = lifts.find(lift => {
      const [x, z] = toLocal(lift.angle, walker.x, walker.z);
      return Math.abs(x) < 4 && z > 20 && z < 30 && Math.abs(cars[lift.index].y - walker.y) < 3;
    });
    cabinLight.intensity = nearby ? 26 : 0;
    if (nearby) {
      const [x, z] = toWorld(nearby.angle, 0, (liftFrame.front + liftFrame.back) / 2);
      cabinLight.position.set(x, cars[nearby.index].y + 2.55, z);
    }
    return animate;
  };
}
