import { floors, type Point } from './building.js';

export interface FixtureBounds {
  readonly x: number;
  readonly z: number;
  readonly halfWidth: number;
  readonly halfDepth: number;
}

export interface StoreConfiguration {
  readonly id: string;
  readonly signage: { readonly text: string };
  readonly showroom: null | {
    readonly file: string;
    /** Offsets in meters relative to the entrance (X across, +Z into the store). */
    readonly offset: Point;
    readonly yaw: number;
    readonly scale: number;
    /** Walk-blocking bounds in store coordinates, after placement. */
    readonly fixtures: readonly FixtureBounds[];
  };
}

// Administration can supply partial records by permanent ID. The physical layout
// remains authoritative and visitor-facing defaults contain only the unit number.
export const storeOverrides: Readonly<Partial<Record<string, Omit<StoreConfiguration, 'id'>>>> = {};
export const storeConfigurations = new Map<string, StoreConfiguration>(
  floors.flatMap(({ stores }) => stores.map(({ id }) => [
    id, { id, signage: { text: id }, showroom: null, ...storeOverrides[id] },
  ])),
);
