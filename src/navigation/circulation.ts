import { building, floors } from '../layout/building.js';
import {
  beltSpeed, doorTravel, lifts, liftFrame, slopeHalf, toLocal, toWorld, tracks, trackHalf, trackHeight,
  treadHeight, type Track,
} from '../layout/circulation.js';
import { bodyRadius, type Walker } from './walking.js';

type DoorState = 'closed' | 'opening' | 'open' | 'closing' | 'travel';

export interface LiftState {
  floor: number;
  target: number;
  y: number;
  door: number;
  mode: DoorState;
  timer: number;
  occupied: boolean;
  hold: number;
  pending: number | null;
}

const liftAt = (index: number, walker: Walker) => toLocal(lifts[index].angle, walker.x, walker.z);
const deck = (floor: number) => floors[floor].elevation;
const fullyInside = (x: number, z: number) =>
  Math.abs(x) < liftFrame.cabinHalf - bodyRadius && z >= liftFrame.back + bodyRadius
  && z <= liftFrame.front - bodyRadius - 0.12;
const smoothTravel = (t: number) => t ** 3 * (10 + t * (6 * t - 15));

export function createCirculation() {
  const cars: LiftState[] = lifts.map(() => ({
    floor: 0, target: 0, y: 0, door: 0, mode: 'closed', timer: 0, occupied: false, hold: 0, pending: null,
  }));
  let clock = 0;
  let rider: { track: Track; x: number; offset: number; speed: number } | undefined;

  function interaction(walker: Walker) {
    if (rider) return undefined;
    for (const lift of lifts) {
      const [x, z] = liftAt(lift.index, walker);
      const car = cars[lift.index];
      if (Math.abs(x) > liftFrame.bridgeHalf + 0.4 || z < liftFrame.back || z > liftFrame.landing + 1.35) continue;
      const inside = fullyInside(x, z) && car.floor === walker.floor && car.mode === 'open';
      if (inside || z >= liftFrame.front - bodyRadius) return { index: lift.index, inside };
    }
    return undefined;
  }

  function call(index: number, floor: number) {
    const car = cars[index];
    if (!car || !floors[floor]) return false;
    if (car.mode === 'travel' || car.occupied || (car.mode === 'closing' && car.target !== car.floor)) {
      if (floor !== car.target) car.pending = floor;
      return true;
    }
    car.target = floor;
    if (car.floor === floor) {
      car.mode = 'opening';
      car.hold = 10;
    } else if (car.door > 0) car.mode = 'closing';
    else {
      car.mode = 'travel';
      car.timer = 0;
    }
    return true;
  }

  function select(index: number, floor: number, walker: Walker) {
    const point = interaction(walker);
    if (!point?.inside || point.index !== index || !floors[floor] || floor === walker.floor) return false;
    const car = cars[index];
    car.occupied = true;
    car.target = floor;
    car.mode = 'closing';
    return true;
  }

  function support(floor: number, x: number, z: number): boolean | undefined {
    const radiusSquared = x * x + z * z;
    if (radiusSquared < 20 ** 2 || radiusSquared > 30 ** 2) return undefined;
    for (const lift of lifts) {
      const [u, v] = toLocal(lift.angle, x, z);
      if (Math.abs(u) >= liftFrame.exteriorHalf + bodyRadius || v < liftFrame.back - bodyRadius || v > liftFrame.landing + bodyRadius) continue;
      if (v >= liftFrame.front + bodyRadius) {
        if (v <= liftFrame.landing + bodyRadius && Math.abs(Math.abs(u) - liftFrame.bridgeHalf) < bodyRadius) return false;
        if (Math.hypot(x, z) >= building.atriumRadius + building.guardOuterOffset + bodyRadius) return undefined;
        return Math.abs(u) <= liftFrame.bridgeHalf - bodyRadius;
      }
      const car = cars[lift.index];
      if (car.floor !== floor || car.mode === 'travel' || car.mode === 'closed') return false;
      const opening = 0.005 + doorTravel(car.door) * 0.9;
      const width = v > liftFrame.front - bodyRadius
        ? Math.min(opening, liftFrame.doorHalf) : liftFrame.cabinHalf;
      return Math.abs(u) <= width - bodyRadius && v >= liftFrame.back + bodyRadius;
    }
    for (const track of tracks) {
      const [u, v] = toLocal(track.angle, x, z);
      const offset = Math.abs(v - track.z);
      if (Math.abs(u) > track.end || offset > trackHalf + bodyRadius) continue;
      const lowerLanding = floor === track.lower && u <= -slopeHalf - 0.35;
      const upperLanding = floor === track.lower + 1 && u >= slopeHalf + 0.35;
      if (lowerLanding || upperLanding) return offset <= trackHalf - bodyRadius;
      if (deck(floor) + 2.4 < trackHeight(track, u) || deck(floor) > trackHeight(track, u) + 1.2) continue;
      return false;
    }
    return undefined;
  }

  function board(walker: Walker, previousX: number, previousZ: number, dt: number) {
    if (rider) return;
    for (const track of tracks) {
      const entry = track.direction === 1 ? track.lower : track.lower + 1;
      if (walker.floor !== entry) continue;
      const [x, z] = toLocal(track.angle, walker.x, walker.z);
      const [previous] = toLocal(track.angle, previousX, previousZ);
      if (Math.abs(z - track.z) > trackHalf - bodyRadius) continue;
      const approach = (x - previous) * track.direction;
      if (approach > 0.0001 && x * track.direction > -track.end + 2.2 && x * track.direction < -slopeHalf - 0.4) {
        rider = { track, x, offset: z - track.z, speed: Math.min(1.65, approach / dt) };
        return;
      }
    }
  }

  function tick(walker: Walker, dt: number) {
    if (dt <= 0) return;
    clock += dt;
    cars.forEach((car, index) => {
      const [x, z] = liftAt(index, walker);
      const sameFloor = walker.floor === car.floor;
      const obstructed = sameFloor && Math.abs(x) < liftFrame.doorHalf + bodyRadius &&
        Math.abs(z - liftFrame.front) < bodyRadius + 0.1;
      switch (car.mode) {
        case 'opening':
          car.door = Math.min(1, car.door + dt / 0.95);
          if (car.door === 1) car.mode = 'open';
          break;
        case 'open':
          if (obstructed || (sameFloor && fullyInside(x, z))) car.hold = 3;
          else if ((car.hold -= dt) <= 0) car.mode = 'closing';
          break;
        case 'closing':
          if (obstructed || (!car.occupied && sameFloor && fullyInside(x, z))) {
            car.target = car.floor;
            car.occupied = false;
            car.mode = 'opening';
            car.hold = 3;
            break;
          }
          car.door = Math.max(0, car.door - dt / 0.90);
          if (car.door === 0) {
            if (car.target === car.floor && car.pending !== null) {
              car.target = car.pending;
              car.pending = null;
            }
            car.mode = car.target === car.floor ? 'closed' : 'travel';
            car.timer = 0;
          }
          break;
        case 'travel': {
          const distance = Math.abs(deck(car.target) - deck(car.floor));
          const time = Math.max(distance * 1.875 / 2.9, Math.sqrt(distance * 5.78 / 1.7), 3.2);
          car.timer = Math.min(1, car.timer + dt / time);
          car.y = deck(car.floor) + (deck(car.target) - deck(car.floor)) * smoothTravel(car.timer);
          if (car.occupied) walker.y = car.y;
          if (car.timer === 1) {
            car.floor = car.target;
            car.y = deck(car.floor);
            if (car.occupied) {
              walker.floor = car.floor;
              walker.y = car.y;
            }
            car.occupied = false;
            car.mode = 'opening';
            car.hold = 7;
          }
        }
      }
    });
    if (rider) {
      const { track, offset } = rider;
      const remaining = track.end + 0.45 - rider.x * track.direction;
      const speed = remaining < 0.9 ? 0.48 + 0.52 * doorTravel(remaining / 0.9) : beltSpeed;
      rider.speed += Math.max(-1.65 * dt, Math.min(1.65 * dt, speed - rider.speed));
      rider.x += track.direction * rider.speed * dt;
      const arrived = rider.x * track.direction >= track.end + 0.45;
      const x = arrived ? (track.end + 0.45) * track.direction : rider.x;
      [walker.x, walker.z] = toWorld(track.angle, x, track.z + offset);
      const landingBlend = doorTravel(Math.min(1, Math.max(0, (track.end - Math.abs(x)) / 0.65)));
      const deckHeight = trackHeight(track, x);
      walker.y = deckHeight + (treadHeight(track, x, clock) - deckHeight) * landingBlend;
      if (arrived) {
        walker.floor = track.direction === 1 ? track.lower + 1 : track.lower;
        walker.y = deck(walker.floor);
        rider = undefined;
      }
    }
  }

  return {
    cars, call, select, interaction, support, tick, board, time: () => clock,
    riding: () => rider !== undefined || cars.some(car => car.occupied),
    active: (walker: Walker) => rider !== undefined || cars.some((car, index) => {
      if (car.mode === 'closed') return false;
      if (car.mode !== 'open' || car.floor !== walker.floor) return true;
      return !fullyInside(...liftAt(index, walker));
    }),
  };
}
