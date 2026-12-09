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
export type AwradKey = 'fath' | 'yasin' | 'waqiah' | 'mulk' | 'dalail' | 'jawshan';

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

/**
 * Her Risale-i Nur reading order: plan "Risalem II" on risaleoku.com (read 2026-12-09), 13 books,
 * 50 pages a day. Mesnevî-i Nûriye and Âsâ-yı Mûsâ are not in this plan. A cursor's `seg` is an
 * index into this list, so reordering it moves saved positions (see the guard in the store's hydrate).
 */
export const RISALE_BOOKS: { name: string; ar: string; pages: number }[] = [
  { name: 'Kastamonu Lâhikası', ar: 'ملحق قسطموني', pages: 268 },
  { name: 'Sözler', ar: 'الكلمات', pages: 792 },
  { name: 'Barla Lâhikası', ar: 'ملحق بارلا', pages: 384 },
  { name: 'İşârât-ül İ‘câz', ar: 'إشارات الإعجاز', pages: 231 },
  { name: 'Mektûbât', ar: 'المكتوبات', pages: 524 },
  { name: 'Emirdağ Lâhikası 1', ar: 'ملحق أميرداغ ١', pages: 288 },
  { name: 'Lem‘alar', ar: 'اللمعات', pages: 450 },
  { name: 'İman ve Küfür Muvazeneleri', ar: 'موازين الإيمان والكفر', pages: 268 },
  { name: 'Şuâlar', ar: 'الشعاعات', pages: 764 },
  { name: 'Emirdağ Lâhikası 2', ar: 'ملحق أميرداغ ٢', pages: 247 },
  { name: 'Tarihçe-i Hayât', ar: 'سيرة حياة', pages: 741 },
  { name: 'Sikke-i Tasdîk-i Gaybî', ar: 'سكة تصديق الغيبي', pages: 271 },
  { name: 'Muhâkemât', ar: 'المحاكمات', pages: 172 },
];

export const RISALE_TOTAL = RISALE_BOOKS.reduce((a, b) => a + b.pages, 0); // 5,400

/** Aminat's daily Risale-i Nur portion (decided 2026-12-08). */
export const RISALE_PER_DAY = 50;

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
  risale: { key: 'risale', ar: 'نور', window: 'morning', total: 0, cadence: { kind: 'steady', perDay: RISALE_PER_DAY }, multiSeg: true },
  khatm: { key: 'khatm', ar: 'قرآن', window: 'fajr', total: 604, cadence: { kind: 'steady', perDay: 6 } },
  hizb: { key: 'hizb', ar: 'حزب', window: 'fajr', total: 173, cadence: { kind: 'cycle', periodDays: 14 } },
  baqarah: { key: 'baqarah', ar: 'البقرة', window: 'fajr', total: 48, cadence: { kind: 'steady', perDay: 3 } },
};

export const CURSOR_ORDER: CursorKey[] = ['risale', 'khatm', 'hizb', 'baqarah'];

/** window = the real prayer-anchored slot (for future Today placement); winKey = the pill label. */
export interface BinaryDef { key: AwradKey; ar: string; window: Window; winKey: string }

/** Daily Qurʾān — sūrahs recited each day. */
export const QURAN_DEFS: BinaryDef[] = [
  { key: 'fath', ar: 'الفتح', window: 'fajr', winKey: 'winFajr' },
  { key: 'yasin', ar: 'يس', window: 'fajr', winKey: 'winFajr' },
  { key: 'waqiah', ar: 'الواقعة', window: 'asr', winKey: 'winAsr' },
  { key: 'mulk', ar: 'الملك', window: 'isha', winKey: 'winIsha' },
];

/** Daily awrād — the non-Qurʾān devotions. */
export const AWRAD_DEFS: BinaryDef[] = [
  { key: 'dalail', ar: 'دلائل', window: 'asr', winKey: 'winAsr' },
  { key: 'jawshan', ar: 'جوشن', window: 'isha', winKey: 'winIsha' },
];

/** All 6 binary items (Qurʾān + awrād) — for streak/heat intensity. */
export const BINARY_DEFS: BinaryDef[] = [...QURAN_DEFS, ...AWRAD_DEFS];

/** The user's real starting positions. Risale = Kastamonu Lâhikası (index 0), page 181 (2026-12-09). */
export const SEED_CURSORS: Record<CursorKey, CursorPos> = {
  risale: { seg: 0, page: 181 },
  khatm: { seg: 0, page: 0 },
  hizb: { seg: 0, page: 0 },
  baqarah: { seg: 0, page: 0 },
};

/**
 * The book order before 2026-12-09 (15 books, İşârât first). Index = old `seg`; value = the same
 * book's index in RISALE_BOOKS, or -1 for Mesnevî-i Nûriye and Âsâ-yı Mûsâ, which left the plan.
 */
const OLD_TO_NEW = [3, 1, 2, 4, 0, 6, -1, 5, 7, 9, -1, 10, 8, 11, 12];
const OLD_SEED: CursorPos = { seg: 14, page: 120 };

/**
 * Moves a Risale position and reading log saved under the old 15-book order onto her 13-book plan.
 * A position still at the old seed was never set by her, so it becomes the new seed. Log entries for
 * a book that left the plan keep their pages and lose only the book.
 */
export function fromOldRisaleOrder(pos: CursorPos, log: ReadingEntry[]): { pos: CursorPos; log: ReadingEntry[] } {
  const seg = OLD_TO_NEW[pos.seg] ?? -1;
  const untouched = pos.seg === OLD_SEED.seg && pos.page === OLD_SEED.page;
  return {
    pos: untouched || seg < 0 ? SEED_CURSORS.risale : { seg, page: pos.page },
    log: log.map((e) => {
      if (e.key !== 'risale' || e.book == null) return e;
      const book = OLD_TO_NEW[e.book] ?? -1;
      if (book >= 0) return { ...e, book };
      const { book: _gone, ...rest } = e;
      return rest;
    }),
  };
}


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

/** One continuous stretch read inside one segment (a book, for Risale). */
export interface Span {
  book?: number;
  from: number;
  to: number;
}

/**
 * Move a cursor forward by a page COUNT. Risale runs on into the next book(s) and stops at
 * the end of the last one; other readings stop at their end (a cycle starts its next round).
 * Returns the new position and the stretches read, one per book.
 */
export function advanceBy(key: CursorKey, pos: CursorPos, pages: number): { pos: CursorPos; spans: Span[] } {
  let left = Math.floor(pages);
  if (!(left > 0)) return { pos, spans: [] };
  if (!CURSOR_DEFS[key].multiSeg) {
    const to = Math.min(CURSOR_DEFS[key].total, pos.page + left);
    return to === pos.page ? { pos, spans: [] } : { pos: advance(key, pos, to), spans: [{ from: pos.page, to }] };
  }
  const spans: Span[] = [];
  let cur = pos;
  while (left > 0) {
    const total = RISALE_BOOKS[cur.seg].pages;
    const to = Math.min(total, cur.page + left);
    if (to === cur.page) break; // already at the end of the last book
    spans.push({ book: cur.seg, from: cur.page, to });
    left -= to - cur.page;
    cur = advance(key, cur, to);
    if (cur.page === total) break; // the last book is finished; advance() keeps us there
  }
  return { pos: cur, spans };
}

/**
 * Today's Risale portion. It is fixed for the day: it starts where the day's first logged
 * pages started (or at the current position if nothing is logged yet) and runs `perDay`
 * pages from there, across books.
 */
/** Today's Risale entries cut back so none runs past `pos`. Moving the position back
 *  means those pages were not read, so today's count must agree with the position. */
export function clipTodayAt(log: ReadingEntry[], pos: CursorPos, today: string): ReadingEntry[] {
  return log.flatMap((e) => {
    if (e.date !== today || e.key !== 'risale' || (e.book ?? 0) < pos.seg) return [e];
    if ((e.book ?? 0) > pos.seg || e.from >= pos.page) return [];
    return [{ ...e, to: Math.min(e.to, pos.page) }];
  });
}

export function todayPortion(
  log: ReadingEntry[],
  pos: CursorPos,
  today: string,
  perDay: number = RISALE_PER_DAY,
): { start: CursorPos; end: CursorPos; read: number; target: number } {
  const todays = log.filter((e) => e.date === today && e.key === 'risale');
  const read = todays.reduce((n, e) => n + (e.to - e.from), 0);
  let start = pos;
  for (const e of todays) {
    const at = { seg: e.book ?? 0, page: e.from };
    if (todays[0] === e || at.seg < start.seg || (at.seg === start.seg && at.page < start.page)) start = at;
  }
  return { start, end: advanceBy('risale', start, perDay).pos, read, target: perDay };
}
