export type Point = readonly [x: number, y: number, z: number];

export interface StoreSpace {
  readonly id: string;
  readonly floor: number;
  readonly entrance: Point;
  readonly inwardYaw: number;
  readonly angleRange: readonly [start: number, end: number];
}

export interface FloorPlan {
  readonly number: number;
  readonly elevation: number;
  readonly stores: readonly StoreSpace[];
}

export const building = {
  atriumRadius: 27,
  storefrontRadius: 43,
  perimeterRadius: 75,
  floorHeight: 6.4,
  floorCount: 5,
  storesPerFloor: 16,
  eyeHeight: 1.7,
  doorHalfWidth: 1.85,
  facadeHalfDepth: 0.24,
  partitionHalfWidth: 0.12,
  guardOuterOffset: 0.17,
} as const;

export const fullTurn = 2 * Math.PI;
export const bayAngle = fullTurn / building.storesPerFloor;
export const entranceHalfAngle = Math.asin(building.doorHalfWidth / building.storefrontRadius);

export function polarPoint(radius: number, angle: number): [x: number, z: number] {
  return [radius * Math.sin(angle), radius * Math.cos(angle)];
}

export function bayPosition(x: number, z: number) {
  const angle = (Math.atan2(x, z) + fullTurn) % fullTurn;
  const index = Math.floor(angle / bayAngle);
  return { index, offset: angle - (index + 0.5) * bayAngle };
}

export const interiorSpawn = {
  x: -6,
  z: 34,
  yaw: -0.49,
  pitch: 0.09,
} as const;

export const floors: readonly FloorPlan[] = Array.from(
  { length: building.floorCount },
  (_, floorIndex): FloorPlan => {
    const number = floorIndex + 1;
    const elevation = floorIndex * building.floorHeight;
    const stores = Array.from({ length: building.storesPerFloor }, (_, bay): StoreSpace => {
      const start = bay * bayAngle;
      const end = start + bayAngle;
      const center = (start + end) / 2;
      return {
        id: `${number}-${String(bay + 1).padStart(2, '0')}`,
        floor: number,
        entrance: [
          building.storefrontRadius * Math.sin(center),
          elevation,
          building.storefrontRadius * Math.cos(center),
        ],
        inwardYaw: center + Math.PI,
        angleRange: [start, end],
      };
    });
    return { number, elevation, stores };
  },
);
