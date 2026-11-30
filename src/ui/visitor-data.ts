import { floors } from '../layout/building.js';

export const qualityModes = {
  auto: { label: 'Avtomatik', scale: 1, note: 'Tasvir aniqligi qurilma ishlashiga qarab moslashadi.' },
  low: { label: 'Past', scale: .68, note: 'Yengilroq tasvir, pastroq chizish aniqligi.' },
  medium: { label: 'O‘rtacha', scale: .84, note: 'Aniqlik va ishlash orasidagi muvozanat.' },
  high: { label: 'Yuqori', scale: 1, note: 'Yuqori chizish aniqligi.' },
  ultra: { label: 'Ultra', scale: 1.2, note: 'Kuchli qurilmalar uchun eng yuqori aniqlik.' },
} as const;
export type Quality = keyof typeof qualityModes;

export function validQuality(value: string): value is Quality {
  return Object.hasOwn(qualityModes, value);
}

export function findStores(query: string, floor: number) {
  const trimmed = query.trim().toLocaleLowerCase('uz');
  if (!trimmed) return floors[floor]?.stores ?? [];
  const normalized = trimmed.replace(/[‐‑–—]/g, '-');
  const numeric = normalized.replace(/\D/g, '');
  if (!numeric) return [];
  return floors.flatMap(plan => plan.stores).filter(store => {
    if (normalized.includes('-')) return store.id.includes(normalized.replace(/[^0-9-]/g, ''));
    return store.id.replace('-', '').includes(numeric);
  });
}

export function mapPoint(x: number, z: number): [number, number] {
  return [80 + .94 * x, 80 + .94 * z];
}
