/**
 * Ibadah tracker — the reading corpus + cursor/awrād definitions and the pure advance
 * logic. Phase 1 of the ibadah roadmap. A "cursor" is a reading that advances through a
 * corpus over days; the app logs where you stopped and moves the position forward.
 *
 * State kept per-user in the store (positions + a dated reading log); the corpus, windows
 * and pace here are static seed data, not user state.
 */

import type { Window } from '../types/item';

export type CursorKey = 'risale' | 'khatm' | 'jawshan' | 'hizb' | 'baqarah';
/** Binary daily items — recited/done or not, tracked in the dated completion log.
 *  'fath' and 'jawshan' were ticks before 2026-12-09; their old ticks stay in the log. */
export type AwradKey = 'fath' | 'yasin' | 'waqiah' | 'mulk' | 'dalail' | 'jawshan' | 'hizbRound' | 'tahajjudDua';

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
 * The Risale-i Nur books. A book's index here is its id: a reading position's `seg` and a log
 * entry's `book` point at it, so it never changes. Ids 0–12 keep the 2026-12-09 order; Mesnevî-i
 * Nûriye and Âsâ-yı Mûsâ came back on 2026-12-21 as 13 and 14. The order a person reads them in is
 * separate (`DEFAULT_RISALE_ORDER`, or their own in the readings setup).
 * `pages`: Aminat's counts, 2026-12-21 ("the book pages are quite not right" for the risaleoku.com
 * reader's numbers, see docs/reference/risale-page-counts.md).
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
  { name: 'Mesnevî-i Nûriye', ar: 'المثنوي العربي النوري', pages: 272 },
  { name: 'Âsâ-yı Mûsâ', ar: 'عصا موسى', pages: 256 },
];

export const RISALE_TOTAL = RISALE_BOOKS.reduce((a, b) => a + b.pages, 0); // 5,928

/** Aminat's reading order (2026-12-21), as book ids. Anyone can reorder theirs in Profile. */
export const DEFAULT_RISALE_ORDER: number[] = [3, 1, 2, 4, 0, 6, 13, 5, 7, 9, 14, 10, 8, 11, 12];

/** True if `order` lists every book exactly once. */
export const isRisaleOrder = (order: unknown): order is number[] =>
  Array.isArray(order) && order.length === RISALE_BOOKS.length && RISALE_BOOKS.every((_, i) => order.includes(i));

/** Pages read so far through the whole Risale, in this order: the books before the current one plus its page. */
export function risaleReadSoFar(pos: CursorPos, order: number[] = DEFAULT_RISALE_ORDER): number {
  const at = order.indexOf(pos.seg);
  return order.slice(0, Math.max(0, at)).reduce((n, b) => n + RISALE_BOOKS[b].pages, 0) + pos.page;
}

/** Aminat's daily Risale-i Nur portion (decided 2026-12-08). */
export const RISALE_PER_DAY = 50;

/** Pace of a cursor: open (no target) · steady (pp/day) · cycle (finish all in N days, resets). */
export type Cadence =
  | { kind: 'open' }
  | { kind: 'steady'; perDay: number }
  | { kind: 'cycle'; periodDays: number }
  /** The whole thing every day, from zero each day, read `step` at a sitting. */
  | { kind: 'daily'; step: number };

export interface CursorDef {
  key: CursorKey;
  ar: string;
  window: Window;
  /** Total pages of the *current segment* the input is bounded by. Risale uses the book. */
  total: number;
  cadence: Cadence;
  /** Risale is the one multi-book corpus; the rest are a single segment. */
  multiSeg?: boolean;
  /** What is counted. Pages unless said otherwise; Cevşen counts its 100 parts. */
  unit?: 'part';
}

export const CURSOR_DEFS: Record<CursorKey, CursorDef> = {
  risale: { key: 'risale', ar: 'نور', window: 'morning', total: 0, cadence: { kind: 'steady', perDay: RISALE_PER_DAY }, multiSeg: true },
  khatm: { key: 'khatm', ar: 'قرآن', window: 'fajr', total: 604, cadence: { kind: 'steady', perDay: 10 } },
  // All 100 parts every day, about 20 after each prayer (2026-11-15, kept 2026-12-09).
  jawshan: { key: 'jawshan', ar: 'جوشن', window: 'fajr', total: 100, cadence: { kind: 'daily', step: 20 }, unit: 'part' },
  hizb: { key: 'hizb', ar: 'حزب', window: 'fajr', total: 173, cadence: { kind: 'cycle', periodDays: 14 } },
  baqarah: { key: 'baqarah', ar: 'البقرة', window: 'fajr', total: 48, cadence: { kind: 'steady', perDay: 3 } },
};

/** On screen, in this order. The old 14-day Hizb cycle and Baqarah are off the screen
 *  (2026-12-09: the Hizb is a weekly round of ticks now); their history stays saved. */
export const CURSOR_ORDER: CursorKey[] = ['risale', 'khatm', 'jawshan'];

/** window = the real prayer-anchored slot (for future Today placement); winKey = the pill label.
 *  `book` + `pages`: where it is read. The Hizb round's pages change by day (see wird.ts). */
export interface BinaryDef { key: AwradKey; ar: string; window: Window; winKey: string; book?: 'hizb' | 'mushaf'; pages?: [number, number] }

/** Daily Qurʾān — sūrahs recited each day. Fetih is read in the Hizb round (2026-12-09). */
export const QURAN_DEFS: BinaryDef[] = [
  { key: 'yasin', ar: 'يس', window: 'fajr', winKey: 'winMorning', book: 'hizb', pages: [7, 14] },
  { key: 'waqiah', ar: 'الواقعة', window: 'maghrib', winKey: 'winEvening', book: 'mushaf', pages: [534, 537] },
  { key: 'mulk', ar: 'الملك', window: 'isha', winKey: 'winSleep', book: 'hizb', pages: [26, 28] },
];

/** Daily awrād — the non-Qurʾān devotions. Cevşen is a reading counted in parts (CURSOR_DEFS). */
export const AWRAD_DEFS: BinaryDef[] = [
  { key: 'hizbRound', ar: 'حزب', window: 'fajr', winKey: 'winFajr', book: 'hizb' },
  { key: 'dalail', ar: 'دلائل', window: 'asr', winKey: 'winAsr', book: 'hizb', pages: [113, 133] },
  { key: 'tahajjudDua', ar: 'دعاء التهجد', window: 'isha', winKey: 'winTahajjud', book: 'hizb', pages: [228, 233] },
];

/** Every tick item on the screen (Qurʾān + awrād). */
export const BINARY_DEFS: BinaryDef[] = [...QURAN_DEFS, ...AWRAD_DEFS];

/** How many things there are to do in a day: the readings plus the ticks. */
export const DAILY_ITEMS = CURSOR_ORDER.length + BINARY_DEFS.length;

/** Where a new person starts: the first book in the default order, before its first page. Aminat's own
 *  position lives in her saved state; anyone sets theirs with "Change position" (2026-12-21). */
export const SEED_CURSORS: Record<CursorKey, CursorPos> = {
  risale: { seg: DEFAULT_RISALE_ORDER[0], page: 0 },
  khatm: { seg: 0, page: 0 },
  jawshan: { seg: 0, page: 0 },
  hizb: { seg: 0, page: 0 },
  baqarah: { seg: 0, page: 0 },
};

/**
 * The book order before 2026-12-09 (15 books, İşârât first). Index = old `seg`; value = the same
 * book's id in RISALE_BOOKS (Mesnevî-i Nûriye and Âsâ-yı Mûsâ are 13 and 14 again since 2026-12-21).
 */
const OLD_TO_NEW = [3, 1, 2, 4, 0, 6, 13, 5, 7, 9, 14, 10, 8, 11, 12];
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


/**
 * Where a reading stands on `today`. A daily reading (Cevşen) starts from zero each day, so
 * its place is today's log entry, never yesterday's saved position.
 */
export function positionOn(key: CursorKey, cursors: Record<CursorKey, CursorPos>, log: ReadingEntry[], today: string): CursorPos {
  if (CURSOR_DEFS[key].cadence.kind !== 'daily') return cursors[key];
  const entry = log.find((e) => e.date === today && e.key === key);
  return { seg: 0, page: entry ? entry.to : 0 };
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
  const c = def.cadence;
  const perDay = c.kind === 'steady' ? c.perDay : c.kind === 'cycle' ? Math.ceil(def.total / c.periodDays) : c.step;
  return Math.min(total, pos.page + perDay);
}

/**
 * Advance a cursor to `toPage` within its current segment. Rolls Risale to the next book
 * when a book is finished, and resets a cycle reading (Hizb) when it reaches the end.
 * Pure — returns the next position; the store persists it.
 */
export function advance(key: CursorKey, pos: CursorPos, toPage: number, order: number[] = DEFAULT_RISALE_ORDER): CursorPos {
  const def = CURSOR_DEFS[key];
  if (def.multiSeg) {
    // Finished the book → roll to the next one (if any), else stay at the last page.
    const next = order[order.indexOf(pos.seg) + 1];
    if (toPage >= RISALE_BOOKS[pos.seg].pages && next !== undefined && order.includes(pos.seg)) {
      return { seg: next, page: 0 };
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
export function advanceBy(key: CursorKey, pos: CursorPos, pages: number, order: number[] = DEFAULT_RISALE_ORDER): { pos: CursorPos; spans: Span[] } {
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
    cur = advance(key, cur, to, order);
    if (cur.page === total) break; // the last book is finished; advance() keeps us there
  }
  return { pos: cur, spans };
}

/** Today's entries of a page reading cut back so none runs past `pos`. Moving the position
 *  back means those pages were not read, so today's count must agree with the position. */
export function clipTodayAt(log: ReadingEntry[], pos: CursorPos, today: string, key: CursorKey = 'risale'): ReadingEntry[] {
  return log.flatMap((e) => {
    if (e.date !== today || e.key !== key || (e.book ?? 0) < pos.seg) return [e];
    if ((e.book ?? 0) > pos.seg || e.from >= pos.page) return [];
    return [{ ...e, to: Math.min(e.to, pos.page) }];
  });
}

/**
 * Today's portion of a page reading (Risale by default). It is fixed for the day: it starts where the day's first logged
 * pages started (or at the current position if nothing is logged yet) and runs `perDay`
 * pages from there, across books.
 */
export function todayPortion(
  log: ReadingEntry[],
  pos: CursorPos,
  today: string,
  perDay: number = RISALE_PER_DAY,
  key: CursorKey = 'risale',
  order: number[] = DEFAULT_RISALE_ORDER,
): { start: CursorPos; end: CursorPos; read: number; target: number } {
  const todays = log.filter((e) => e.date === today && e.key === key);
  const read = todays.reduce((n, e) => n + (e.to - e.from), 0);
  let start = pos;
  for (const e of todays) {
    const at = { seg: e.book ?? 0, page: e.from };
    if (todays[0] === e || at.seg < start.seg || (at.seg === start.seg && at.page < start.page)) start = at;
  }
  return { start, end: advanceBy(key, start, perDay, order).pos, read, target: perDay };
}
