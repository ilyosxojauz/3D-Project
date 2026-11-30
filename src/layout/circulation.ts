import { building, floors, fullTurn } from './building.js';

export const liftFrame = {
  front: 25.92, back: 22.6, cabinHalf: 1.65, bridgeHalf: 1.64,
  exteriorHalf: 1.85, doorHalf: 0.92, landing: 28.1,
};
export const lifts = Array.from({ length: 4 }, (_, index) => ({
  index, angle: index * Math.PI / 2,
}));

export const trackHalf = 0.87;
export const slopeHalf = 6.1;
export const slopeTransition = .95;
export const beltSpeed = 1.0;
export const stepTopOffset = 0.021;
export const tracks = floors.slice(1).flatMap((_, lower) => [1, -1].map((sign) => {
  const direction = sign as 1 | -1;
  const z = direction === 1 ? 22.65 : 24.75;
  return {
    angle: (lower + 0.5) * Math.PI / 2, lower, direction, z,
    end: Math.sqrt(28.65 ** 2 - z ** 2),
  };
}));
export type Track = typeof tracks[number];

export function toLocal(angle: number, x: number, z: number) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return [x * cos - z * sin, x * sin + z * cos] as const;
}

export function toWorld(angle: number, x: number, z: number) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return [x * cos + z * sin, z * cos - x * sin] as const;
}

export function trackHeight(track: Track, x: number) {
  const run = 2 * slopeHalf;
  const position = Math.max(0, Math.min(run, x + slopeHalf));
  const turn = slopeTransition;
  const ease = (length: number) => length * length / (2 * turn);
  const effective = position < turn ? ease(position)
    : position > run - turn ? run - turn - ease(run - position)
      : position - turn / 2;
  const progress = effective / (run - turn);
  return floors[track.lower].elevation + progress * building.floorHeight;
}

export function treadLayout(track: Track, time: number) {
  const count = Math.ceil(track.end * 2 / 0.35);
  const spacing = 2 * track.end / count;
  const distance = time * beltSpeed * track.direction;
  const phase = ((distance % spacing) + spacing) % spacing;
  return { count, spacing, first: -track.end + phase };
}

export function treadHeight(track: Track, x: number, time: number) {
  const { first, spacing, count } = treadLayout(track, time);
  const index = Math.max(0, Math.min(count - 1, Math.round((x - first) / spacing)));
  return trackHeight(track, first + index * spacing) + stepTopOffset;
}

export function doorTravel(progress: number) {
  return progress * progress * (3 - 2 * progress);
}

export function railingSpans(floor: number): [number, number][] {
  const openings: [number, number][] = [];
  const add = (start: number, end: number) => {
    if (start < 0) openings.push([start + fullTurn, fullTurn], [0, end]);
    else if (end > fullTurn) openings.push([start, fullTurn], [0, end - fullTurn]);
    else openings.push([start, end]);
  };
  const liftArc = Math.asin(liftFrame.bridgeHalf / building.atriumRadius);
  lifts.forEach(lift => add(lift.angle - liftArc, lift.angle + liftArc));
  tracks.forEach(track => {
    if (floor !== track.lower && floor !== track.lower + 1) return;
    const a = Math.acos((track.z + trackHalf) / building.atriumRadius);
    const b = Math.acos((track.z - trackHalf) / building.atriumRadius);
    const direction = floor === track.lower ? -1 : 1;
    add(track.angle + (direction === 1 ? a : -b), track.angle + (direction === 1 ? b : -a));
  });
  openings.sort((a, b) => a[0] - b[0]);
  const spans: [number, number][] = [];
  let last = 0;
  for (const [start, end] of openings) {
    if (start > last) spans.push([last, start]);
    last = Math.max(last, end);
  }
  if (last < fullTurn) spans.push([last, fullTurn]);
  return spans;
}
