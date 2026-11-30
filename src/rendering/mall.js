import { CircleGeometry, Color, DirectionalLight, Group, HemisphereLight } from 'three';
import { bayPosition, building, floors, fullTurn } from '../layout/building.js';
import { buildBalcony, buildCeiling, buildSkylight } from './atrium.js';
import { batches, curve } from './geometry.js';
import { createMaterials } from './materials.js';
import { floorLightUvs } from './floor-light.js';
import { addPiers, buildFront, buildStoreDetails, buildStoreShell } from './shopfront.js';
import { buildPublicArea } from './public-area.js';
import { addWayfinding } from './wayfinding.js';

const { atriumRadius, storefrontRadius, perimeterRadius, floorHeight } = building;

function buildPavement(add, index, level) {
  const band = (finish, inner, outer) =>
    add(finish, floorLightUvs(curve([[outer, level], [inner, level]], 0, fullTurn, 'ground'), index));
  if (index === 0) {
    const centerRadius = atriumRadius - 0.32;
    const center = new CircleGeometry(centerRadius, 384);
    center.rotateX(-Math.PI / 2).translate(0, level, 0);
    const position = center.attributes.position;
    for (let vertex = 0; vertex < position.count; vertex++) {
      center.attributes.uv.setXY(vertex, position.getX(vertex) / 3.2, position.getZ(vertex) / 3.2);
    }
    add('pavement', floorLightUvs(center, index));
    band('floorBorder', centerRadius, atriumRadius);
  }
  band('floorBorder', atriumRadius, atriumRadius + 0.72);
  band('threshold', atriumRadius + 0.72, atriumRadius + 0.76);
  band('pavement', atriumRadius + 0.76, storefrontRadius - 1.32);
  band('threshold', storefrontRadius - 1.32, storefrontRadius - 1.28);
  band('floorBorder', storefrontRadius - 1.28, storefrontRadius + 0.22);
  band('pavement', storefrontRadius + 0.22, perimeterRadius);
}

export function buildMall(scene, finishes = {}) {
  const materials = createMaterials(finishes);
  for (const [name, material] of Object.entries(materials)) material.name = name;

  const interiors = [];
  scene.background = new Color('#d9e5ea');
  scene.environment = finishes.environment ?? null;
  scene.environmentIntensity = 0.7;
  const daylight = new DirectionalLight('#fff5e8', finishes.lightMap ? 0.3 : 1.25);
  daylight.position.set(-24, 50, 7);
  scene.add(daylight, new HemisphereLight('#e5efff', '#bdab97', finishes.lightMap ? 0.69 : 1.25));

  for (const [index, floor] of floors.entries()) {
    const level = floor.elevation;
    const shell = new Group();
    shell.name = `Floor ${floor.number}`;
    const rooms = new Group();
    rooms.name = `Floor ${floor.number} shop finishes`;
    const floorBatch = batches(shell, materials);
    const { add } = floorBatch;
    scene.add(shell, rooms);

    buildPavement(add, index, level);
    buildCeiling(add, level);
    if (index > 0) buildBalcony(add, level, index);
    add('store', curve([[perimeterRadius, level], [perimeterRadius, level + floorHeight]]));

    interiors.push(floor.stores.map((store) => {
      buildFront(add, store, level);
      buildStoreShell(add, store, level);
      return { store, level, parent: rooms, room: null };
    }));
    floorBatch.finish();
  }
  addPiers(scene, materials);
  buildPublicArea(scene, materials);
  addWayfinding(scene);

  const skylight = new Group();
  skylight.name = 'Atrium skylight';
  const roof = batches(skylight, materials);
  buildSkylight(roof.add);
  roof.finish();
  scene.add(skylight);

  let currentWindow = '';
  const resident = new Map();
  return function showNearby(floor, x, z) {
    const radius = Math.hypot(x, z);
    const { index } = bayPosition(x, z);
    const key = `${floor}:${index}:${Math.round(x * .5)}:${Math.round(z * .5)}`;
    if (key === currentWindow) return;
    currentWindow = key;
    for (const entry of resident.values()) {
      if (entry.store.floor !== floor + 1) entry.room.visible = false;
    }
    for (const [bay, entry] of interiors[floor].entries()) {
      const { store, level, parent } = entry;
      const distance = Math.hypot(x - store.entrance[0], z - store.entrance[2]);
      const visible = (bay === index && radius >= storefrontRadius - 10)
        || distance < (entry.room?.visible ? 31 : 27);
      if (!visible) {
        if (entry.room) entry.room.visible = false;
        continue;
      }
      if (!entry.room) {
        const room = new Group();
        room.name = `Shop ${store.id}`;
        const details = batches(room, materials);
        buildStoreDetails(details.add, store, level);
        details.finish();
        entry.room = room;
        parent.add(room);
      }
      entry.room.visible = true;
      resident.delete(store.id);
      resident.set(store.id, entry);
    }
    while (resident.size > 14) {
      const victim = [...resident.values()].find(entry => !entry.room.visible);
      if (!victim) break;
      victim.room.removeFromParent();
      victim.room.traverse(object => object.geometry?.dispose());
      victim.room = null;
      resident.delete(victim.store.id);
    }
  };
}
