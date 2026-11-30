import { floors, polarPoint } from './building.js';

export const pocketBounds = { halfWidth: 2.55, halfDepth: 0.8 };
export const publicPockets = Array.from({ length: 4 }, (_, index) => {
  const angle = Math.PI / 8 + index * Math.PI / 2;
  const [x, z] = polarPoint(35.4, angle);
  return { angle, x, z };
});
export const publicPlacements = floors.flatMap(({ elevation, number }) =>
  publicPockets.map(pocket => ({ ...pocket, elevation, floor: number })),
);
