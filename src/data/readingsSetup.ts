/**
 * Each person's readings setup (2026-12-21, for testers): which readings and ticks show, and how
 * many pages a day for the steady readings. Defaults are Aminat's wird, so an empty setup changes
 * nothing for her. Stored in user_state with the ticks, so it follows the person across devices.
 * Positions are not here: "Change position" on each card already sets them.
 */

import { AWRAD_DEFS, CURSOR_DEFS, CURSOR_ORDER, DEFAULT_RISALE_ORDER, QURAN_DEFS, RISALE_BOOKS, isRisaleOrder, type BinaryDef, type CursorDef, type CursorKey } from './ibadah';

export interface ReadingsSetup {
  /** Keys (reading or tick) the person turned off. */
  off: string[];
  /** Pages a day for a steady reading (Risale, Qur'an); missing = the default. */
  perDay: Partial<Record<CursorKey, number>>;
  /** Their Risale-i Nur book order, as book ids. Missing = Aminat's order. */
  risaleOrder?: number[];
  /** Books already read outside the order (her Mesnevî-i Nûriye): skipped, but counted as read. */
  risaleDone?: number[];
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
    ...(isRisaleOrder(raw.risaleOrder) ? { risaleOrder: [...raw.risaleOrder] } : {}),
    ...(Array.isArray(raw.risaleDone) ? { risaleDone: raw.risaleDone.filter((b): b is number => Number.isInteger(b) && RISALE_BOOKS[b as number] !== undefined) } : {}),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

/** The later edit wins. */
export function mergeSetup(a?: ReadingsSetup, b?: ReadingsSetup): ReadingsSetup | undefined {
  if (!a || !b) return a ?? b;
  return b.updatedAt > a.updatedAt ? b : a;
}

/** Every book in this person's order, read ones included (for the book list). */
export const fullRisaleOrder = (s: ReadingsSetup = DEFAULT_SETUP): number[] => s.risaleOrder ?? DEFAULT_RISALE_ORDER;

/** The books still to read, in order: the full order without the ones marked read. */
export const risaleOrderOf = (s: ReadingsSetup = DEFAULT_SETUP): number[] =>
  fullRisaleOrder(s).filter((b) => !s.risaleDone?.includes(b));

/** Pages of the books marked read, for the whole-Risale progress. */
export const risaleDonePages = (s: ReadingsSetup = DEFAULT_SETUP): number =>
  (s.risaleDone ?? []).reduce((n, b) => n + (RISALE_BOOKS[b]?.pages ?? 0), 0);

/** Mark a book read or unread. */
export const toggleBookDone = (s: ReadingsSetup, book: number): number[] =>
  s.risaleDone?.includes(book) ? s.risaleDone.filter((b) => b !== book) : [...(s.risaleDone ?? []), book];

/** The order with the book at `from` moved one place up (-1) or down (+1). */
export function moveBook(order: number[], from: number, dir: -1 | 1): number[] {
  const to = from + dir;
  if (to < 0 || to >= order.length) return order;
  const next = [...order];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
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
