/**
 * Each person's readings setup (2026-12-21, for testers): which readings and ticks show, and how
 * many pages a day for the steady readings. Defaults are Aminat's wird, so an empty setup changes
 * nothing for her. Stored in user_state with the ticks, so it follows the person across devices.
 * Positions are not here: "Change position" on each card already sets them.
 */

import { AWRAD_DEFS, CURSOR_DEFS, CURSOR_ORDER, QURAN_DEFS, type BinaryDef, type CursorDef, type CursorKey } from './ibadah';

export interface ReadingsSetup {
  /** Keys (reading or tick) the person turned off. */
  off: string[];
  /** Pages a day for a steady reading (Risale, Qur'an); missing = the default. */
  perDay: Partial<Record<CursorKey, number>>;
  /** ISO time of the last edit; the later one wins across devices. '' = never edited. */
  updatedAt: string;
}

export const DEFAULT_SETUP: ReadingsSetup = { off: [], perDay: {}, updatedAt: '' };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Read a saved setup defensively; anything malformed falls back to the default. */
export function parseSetup(raw: unknown): ReadingsSetup | undefined {
  if (!isObj(raw)) return undefined;
  const perDay: ReadingsSetup['perDay'] = {};
  if (isObj(raw.perDay)) {
    for (const [k, v] of Object.entries(raw.perDay)) {
      if (k in CURSOR_DEFS && typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 1000) perDay[k as CursorKey] = v;
    }
  }
  return {
    off: Array.isArray(raw.off) ? raw.off.filter((k): k is string => typeof k === 'string') : [],
    perDay,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

/** The later edit wins. */
export function mergeSetup(a?: ReadingsSetup, b?: ReadingsSetup): ReadingsSetup | undefined {
  if (!a || !b) return a ?? b;
  return b.updatedAt > a.updatedAt ? b : a;
}

export const isOn = (s: ReadingsSetup, key: string): boolean => !s.off.includes(key);

/** A reading's definition with the person's pages a day applied. */
export function defOf(key: CursorKey, s: ReadingsSetup = DEFAULT_SETUP): CursorDef {
  const def = CURSOR_DEFS[key];
  const n = s.perDay[key];
  return n && def.cadence.kind === 'steady' ? { ...def, cadence: { kind: 'steady', perDay: n } } : def;
}

/** What shows on the Ibadah screen for this person, in screen order. */
export function activeReadings(s: ReadingsSetup) {
  const quran: BinaryDef[] = QURAN_DEFS.filter((d) => isOn(s, d.key));
  const awrad: BinaryDef[] = AWRAD_DEFS.filter((d) => isOn(s, d.key));
  const cursors: CursorKey[] = CURSOR_ORDER.filter((k) => isOn(s, k));
  return { cursors, quran, awrad, total: cursors.length + quran.length + awrad.length };
}
