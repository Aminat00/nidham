/**
 * Ibadah tracker — the reading corpus + cursor/awrād definitions and the pure advance
 * logic. Phase 1 of the ibadah roadmap. A "cursor" is a reading that advances through a
 * corpus over days; the app logs where you stopped and moves the position forward.
 *
 * State kept per-user in the store (positions + a dated reading log); the corpus, windows
 * and pace here are static seed data, not user state.
 */

import type { Window } from '../types/item';

export type CursorKey = 'risale' | 'khatm' | 'hizb' | 'baqarah';
/** Binary daily items — recited/done or not, tracked in the dated completion log. */
export type AwradKey = 'fatiha' | 'yasin' | 'waqiah' | 'mulk' | 'dalail' | 'jawshan';

/** Where a cursor currently is: a segment index (books, for Risale) + page within it. */
export interface CursorPos {
  seg: number;
  page: number;
}

/** One logged session: what was read on a given day. */
export interface ReadingEntry {
  date: string; // YYYY-MM-DD
  key: CursorKey;
  book?: number; // segment index, for the multi-book Risale corpus
  from: number;
  to: number;
}

/** The 15 books of the Risale-i Nur collection, in the user's reading order. */
export const RISALE_BOOKS: { name: string; ar: string; pages: number }[] = [
  { name: 'İşârât-ül İ‘câz', ar: 'إشارات الإعجاز', pages: 231 },
  { name: 'Sözler', ar: 'الكلمات', pages: 792 },
  { name: 'Barla Lâhikası', ar: 'ملحق بارلا', pages: 384 },
  { name: 'Mektûbât', ar: 'المكتوبات', pages: 524 },
  { name: 'Kastamonu Lâhikası', ar: 'ملحق قسطموني', pages: 268 },
  { name: 'Lem‘alar', ar: 'اللمعات', pages: 450 },
  { name: 'Mesnevî-i Nûriye', ar: 'المثنوي النوري', pages: 269 },
  { name: 'Emirdağ Lâhikası 1', ar: 'ملحق أميرداغ ١', pages: 288 },
  { name: 'İman ve Küfür Muvazeneleri', ar: 'موازين الإيمان والكفر', pages: 268 },
  { name: 'Emirdağ Lâhikası 2', ar: 'ملحق أميرداغ ٢', pages: 247 },
  { name: 'Âsâ-yı Mûsâ', ar: 'عصا موسى', pages: 270 },
  { name: 'Tarihçe-i Hayât', ar: 'سيرة حياة', pages: 741 },
  { name: 'Şuâlar', ar: 'الشعاعات', pages: 764 },
  { name: 'Sikke-i Tasdîk-i Gaybî', ar: 'سكة تصديق الغيبي', pages: 271 },
  { name: 'Muhâkemât', ar: 'المحاكمات', pages: 172 },
];

export const RISALE_TOTAL = RISALE_BOOKS.reduce((a, b) => a + b.pages, 0); // 5,939

/** Pace of a cursor: open (no target) · steady (pp/day) · cycle (finish all in N days, resets). */
export type Cadence =
  | { kind: 'open' }
  | { kind: 'steady'; perDay: number }
  | { kind: 'cycle'; periodDays: number };

export interface CursorDef {
  key: CursorKey;
  ar: string;
  window: Window;
  /** Total pages of the *current segment* the input is bounded by. Risale uses the book. */
  total: number;
  cadence: Cadence;
  /** Risale is the one multi-book corpus; the rest are a single segment. */
  multiSeg?: boolean;
}

export const CURSOR_DEFS: Record<CursorKey, CursorDef> = {
  risale: { key: 'risale', ar: 'نور', window: 'morning', total: 0, cadence: { kind: 'open' }, multiSeg: true },
  khatm: { key: 'khatm', ar: 'قرآن', window: 'fajr', total: 604, cadence: { kind: 'steady', perDay: 6 } },
  hizb: { key: 'hizb', ar: 'حزب', window: 'fajr', total: 173, cadence: { kind: 'cycle', periodDays: 14 } },
  baqarah: { key: 'baqarah', ar: 'البقرة', window: 'fajr', total: 48, cadence: { kind: 'steady', perDay: 3 } },
};

export const CURSOR_ORDER: CursorKey[] = ['risale', 'khatm', 'hizb', 'baqarah'];

/** window = the real prayer-anchored slot (for future Today placement); winKey = the pill label. */
export interface BinaryDef { key: AwradKey; ar: string; window: Window; winKey: string }

/** Daily Qurʾān — sūrahs recited each day. */
export const QURAN_DEFS: BinaryDef[] = [
  { key: 'fatiha', ar: 'الفاتحة', window: 'morning', winKey: 'winMorning' },
  { key: 'yasin', ar: 'يس', window: 'fajr', winKey: 'winFajr' },
  { key: 'waqiah', ar: 'الواقعة', window: 'asr', winKey: 'winAsr' },
  { key: 'mulk', ar: 'الملك', window: 'isha', winKey: 'winSleep' },
];

/** Daily awrād — the non-Qurʾān devotions. */
export const AWRAD_DEFS: BinaryDef[] = [
  { key: 'dalail', ar: 'دلائل', window: 'asr', winKey: 'winAsr' },
  { key: 'jawshan', ar: 'جوشن', window: 'isha', winKey: 'winIsha' },
];

/** All 6 binary items (Qurʾān + awrād) — for streak/heat intensity. */
export const BINARY_DEFS: BinaryDef[] = [...QURAN_DEFS, ...AWRAD_DEFS];

/** The user's real starting positions. Risale = Muhakemat (book 15 = index 14), page 120. */
export const SEED_CURSORS: Record<CursorKey, CursorPos> = {
  risale: { seg: 14, page: 120 },
  khatm: { seg: 0, page: 0 },
  hizb: { seg: 0, page: 0 },
  baqarah: { seg: 0, page: 0 },
};

/** The page count the input is bounded by for a cursor at a given position. */
export function segTotal(key: CursorKey, pos: CursorPos): number {
  const def = CURSOR_DEFS[key];
  return def.multiSeg ? RISALE_BOOKS[pos.seg].pages : def.total;
}

/** Suggested end-page for today from the cadence, or null for an open pace. */
export function suggestedTarget(key: CursorKey, pos: CursorPos): number | null {
  const def = CURSOR_DEFS[key];
  const total = segTotal(key, pos);
  if (def.cadence.kind === 'open') return null;
  const perDay = def.cadence.kind === 'steady' ? def.cadence.perDay : Math.ceil(def.total / def.cadence.periodDays);
  return Math.min(total, pos.page + perDay);
}

/**
 * Advance a cursor to `toPage` within its current segment. Rolls Risale to the next book
 * when a book is finished, and resets a cycle reading (Hizb) when it reaches the end.
 * Pure — returns the next position; the store persists it.
 */
export function advance(key: CursorKey, pos: CursorPos, toPage: number): CursorPos {
  const def = CURSOR_DEFS[key];
  if (def.multiSeg) {
    // Finished the book → roll to the next one (if any), else stay at the last page.
    if (toPage >= RISALE_BOOKS[pos.seg].pages && pos.seg < RISALE_BOOKS.length - 1) {
      return { seg: pos.seg + 1, page: 0 };
    }
    return { seg: pos.seg, page: toPage };
  }
  if (def.cadence.kind === 'cycle' && toPage >= def.total) {
    return { seg: 0, page: 0 }; // cycle complete → start the next one
  }
  return { seg: 0, page: toPage };
}
