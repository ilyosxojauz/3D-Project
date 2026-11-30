import { bayAngle, bayPosition, building, entranceHalfAngle, floors, interiorSpawn } from '../layout/building.js';
import { pocketBounds, publicPockets } from '../layout/public-area.js';
import { storeConfigurations } from '../layout/stores.js';
import { toLocal } from '../layout/circulation.js';

export interface Walker {
  floor: number;
  x: number;
  y: number;
  z: number;
  verticalSpeed: number;
  grounded: boolean;
}

export const bodyRadius = 0.34;
export const stepSeconds = 1 / 120;
const walkSpeed = 1.65;
const gravity = 9.81;

export function createWalker(floor = 0): Walker {
  return {
    floor,
    x: interiorSpawn.x,
    y: floors[floor].elevation,
    z: interiorSpawn.z,
    verticalSpeed: 0,
    grounded: true,
  };
}

export function canStand(floor: number, x: number, z: number): boolean {
  const radius = Math.hypot(x, z);
  if (radius > building.perimeterRadius - bodyRadius - 0.25) return false;
  if (floor > 0 && radius < building.atriumRadius + building.guardOuterOffset + bodyRadius) return false;
  if (radius > 33 && radius < 37 && publicPockets.some(pocket => {
    const [u, v] = toLocal(pocket.angle, x - pocket.x, z - pocket.z);
    return Math.hypot(Math.max(0, Math.abs(u) - pocketBounds.halfWidth),
      Math.max(0, Math.abs(v) - pocketBounds.halfDepth)) < bodyRadius;
  })) return false;
  if (radius < building.storefrontRadius - building.facadeHalfDepth - bodyRadius) return true;

  const { index, offset } = bayPosition(x, z);
  if (radius <= building.storefrontRadius + building.facadeHalfDepth + bodyRadius) {
    return Math.abs(offset) + Math.asin(bodyRadius / radius) < entranceHalfAngle;
  }

  const toPartition = radius * Math.sin(bayAngle / 2 - Math.abs(offset));
  if (toPartition <= bodyRadius + building.partitionHalfWidth) return false;
  const store = floors[floor].stores[index];
  const fixtures = storeConfigurations.get(store.id)?.showroom?.fixtures;
  if (fixtures?.length) {
    const [u, v] = toLocal(store.inwardYaw - Math.PI, x - store.entrance[0], z - store.entrance[2]);
    if (fixtures.some(box => Math.hypot(Math.max(0, Math.abs(u - box.x) - box.halfWidth),
      Math.max(0, Math.abs(v - box.z) - box.halfDepth)) < bodyRadius)) return false;
  }
  return true;
}

export function advanceWalker(
  walker: Walker, sideways: number, forward: number, yaw: number, seconds: number,
  transportSupport?: (floor: number, x: number, z: number) => boolean | undefined,
) {
  if (seconds <= 0) return;
  const duration = Math.min(seconds, 0.1);
  const steps = Math.ceil(duration / stepSeconds);
  const dt = duration / steps;
  const magnitude = Math.max(1, Math.hypot(sideways, forward));
  const speed = walkSpeed * dt / magnitude;
  const dx = (Math.cos(yaw) * sideways - Math.sin(yaw) * forward) * speed;
  const dz = (-Math.sin(yaw) * sideways - Math.cos(yaw) * forward) * speed;
  const ground = floors[walker.floor].elevation;
  const walkable = (x: number, z: number) =>
    transportSupport?.(walker.floor, x, z) ?? canStand(walker.floor, x, z);

  for (let index = 0; index < steps; index++) {
    if (walkable(walker.x + dx, walker.z)) walker.x += dx;
    if (walkable(walker.x, walker.z + dz)) walker.z += dz;
    if (!walker.grounded || walker.y > ground) {
      walker.verticalSpeed -= gravity * dt;
      walker.y += walker.verticalSpeed * dt;
    }
    if (walker.y <= ground) {
      walker.y = ground;
      walker.verticalSpeed = 0;
      walker.grounded = true;
    }
  }
}
