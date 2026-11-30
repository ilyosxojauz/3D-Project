import { Float32BufferAttribute } from 'three';
import { building } from '../layout/building.js';

export function floorLightUvs(geometry, floor) {
  const { perimeterRadius } = building;
  const positions = geometry.attributes.position;
  const uv = new Float32Array(positions.count * 2);
  const column = floor % 3;
  const row = Math.floor(floor / 3);
  const inset = 4 / 256;
  for (let index = 0; index < positions.count; index++) {
    const u = positions.getX(index) / (2 * perimeterRadius) + 0.5;
    const v = positions.getZ(index) / (2 * perimeterRadius) + 0.5;
    uv[index * 2] = (column + inset + u * (1 - 2 * inset)) / 3;
    uv[index * 2 + 1] = (row + inset + v * (1 - 2 * inset)) / 2;
  }
  geometry.setAttribute('uv1', new Float32BufferAttribute(uv, 2));
  return geometry;
}
