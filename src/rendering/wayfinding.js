import { CanvasTexture, Group, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { floors, polarPoint } from '../layout/building.js';
import { publicPlacements } from '../layout/public-area.js';
import { storeConfigurations } from '../layout/stores.js';
import { toWorld } from '../layout/circulation.js';
import { batches } from './geometry.js';

function atlas(columns, rows, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = columns * width;
  canvas.height = rows * height;
  const context = canvas.getContext('2d');
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return {
    context,
    map,
    tile(index, w, h) {
      const geometry = new PlaneGeometry(w, h);
      const uv = geometry.attributes.uv;
      const x = index % columns;
      const y = rows - 1 - Math.floor(index / columns);
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (x + .01 + uv.getX(i) * .98) / columns, (y + .02 + uv.getY(i) * .96) / rows);
      }
      return geometry;
    },
  };
}

export function addWayfinding(scene) {
  if (typeof document === 'undefined') return;
  const units = atlas(8, 10, 176, 52);
  const directories = atlas(3, 2, 300, 416);
  const root = new Group();
  root.name = 'Store numbers and floor directories';
  scene.add(root);
  const signage = batches(root, {
    units: new MeshBasicMaterial({ map: units.map }),
    directories: new MeshBasicMaterial({ map: directories.map }),
  });
  const shops = floors.flatMap(floor => floor.stores);
  shops.forEach((store, index) => {
    const x = index % 8 * 176;
    const y = Math.floor(index / 8) * 52;
    const { context } = units;
    context.fillStyle = '#342a23';
    context.fillRect(x, y, 176, 52);
    context.strokeStyle = '#98816b';
    context.strokeRect(x + 3, y + 3, 170, 46);
    context.font = '24px Georgia';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#f2e0c9';
    context.fillText(storeConfigurations.get(store.id).signage.text, x + 88, y + 26, 153);
    const angle = store.inwardYaw - Math.PI;
    const [worldX, worldZ] = polarPoint(42.852, angle);
    signage.add('units', units.tile(index, 1.42, .42).rotateY(angle + Math.PI)
      .translate(worldX, store.entrance[1] + 4.58, worldZ));
  });

  floors.forEach(({ number, stores }, index) => {
    const x = index % 3 * 300;
    const y = Math.floor(index / 3) * 416;
    const { context } = directories;
    context.fillStyle = '#2b241f';
    context.fillRect(x, y, 300, 416);
    context.fillStyle = '#ead7bd';
    context.font = '25px Georgia';
    context.fillText(`${number}-QAVAT`, x + 25, y + 56);
    context.fillStyle = '#ad9882';
    context.fillRect(x + 25, y + 78, 250, 1);
    context.font = '17px system-ui';
    context.fillText('DO‘KONLAR', x + 25, y + 110);
    context.fillStyle = '#f3e7d7';
    for (const [bay, store] of stores.entries()) {
      context.fillText(store.id, x + 25 + (bay % 4) * 65, y + 155 + Math.floor(bay / 4) * 42);
    }
    context.fillStyle = '#ad9882';
    context.fillRect(x + 25, y + 306, 250, 1);
    context.fillText('Liftlar va eskalatorlar', x + 25, y + 352);
    context.fillText('Atrium bo‘ylab', x + 25, y + 378);
  });
  for (const spot of publicPlacements) {
    const [x, z] = toWorld(spot.angle, -1.88, -.022);
    signage.add('directories', directories.tile(spot.floor - 1, .665, .915)
      .rotateY(spot.angle + Math.PI).translate(spot.x + x, spot.elevation + 1.49, spot.z + z));
  }
  units.map.needsUpdate = directories.map.needsUpdate = true;
  signage.finish();
}
