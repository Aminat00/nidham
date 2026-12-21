/**
 * Her daily wird beyond Risale-i Nur (decided 2026-12-08, details 2026-12-09). Pure: today's
 * pages and whether an item is done. Pages are her Hizbü'l-Hakaik book on risaleoku.com
 * (map: docs/reference/hizbul-hakaik-pages.md) or the 604-page Medina mushaf.
 */

import type { CursorKey, ReadingEntry } from './ibadah';
import { defOf, type ReadingsSetup } from './readingsSetup';

/** An inclusive page range. */
export type Pages = [number, number];

export const HIZB_BOOK: Pages = [3, 244];

/** Read on their own every day, so they come out of the weekly round. Her choices, 2026-12-09. */
export const HIZB_DAILY: Record<'yasin' | 'mulk' | 'jawshan' | 'dalail' | 'tahajjudDua', Pages> = {
  yasin: [7, 14],
  mulk: [26, 28],
  jawshan: [33, 86],
  dalail: [113, 133],
  tahajjudDua: [228, 233],
};

/** Sūrahs read from the mushaf, not the Hizb book. */
export const MUSHAF_PAGES: Record<'waqiah', Pages> = { waqiah: [534, 537] };

/** Day 1 of the round, as a JS weekday (1 = Monday). Her value, not a rule. */
export const HIZB_ROUND_START_WEEKDAY = 1;

/** The rest of the book in book order, split into `days` near-equal days (the first days take the extra page). */
export function hizbRound(days = 7): Pages[][] {
  const skip = Object.values(HIZB_DAILY);
  const pages: number[] = [];
  for (let p = HIZB_BOOK[0]; p <= HIZB_BOOK[1]; p++) if (!skip.some(([a, b]) => p >= a && p <= b)) pages.push(p);
  const out: Pages[][] = [];
  let i = 0;
  for (let d = 0; d < days; d++) {
    const n = Math.floor(pages.length / days) + (d < pages.length % days ? 1 : 0);
    const ranges: Pages[] = [];
    for (const p of pages.slice(i, i + n)) {
      const last = ranges[ranges.length - 1];
      if (last && last[1] === p - 1) last[1] = p;
      else ranges.push([p, p]);
    }
    out.push(ranges);
    i += n;
  }
  return out;
}

/** Which day of the round (0-based) a YYYY-MM-DD date is. */
export function hizbDayOf(date: string): number {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() - HIZB_ROUND_START_WEEKDAY + 7) % 7;
}

/** "112, 134–154" */
export const pagesText = (ranges: Pages[]): string => ranges.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');

/** A tick counts only on the date it was ticked. */
export const tickedOn = (ticks: ReadonlySet<string>, key: string, date: string): boolean => ticks.has(`ib_${key}|${date}`);

/** The day's target: pages for a steady reading, the whole thing (100 parts) for a daily one. */
export function dailyTarget(key: CursorKey, setup?: ReadingsSetup): number {
  const def = defOf(key, setup);
  return def.cadence.kind === 'steady' ? def.cadence.perDay : def.cadence.kind === 'daily' ? def.total : 0;
}

/** Pages (or parts) of a reading logged on a date. */
export const readOn = (log: ReadingEntry[], key: CursorKey, date: string): number =>
  log.reduce((n, e) => n + (e.date === date && e.key === key ? e.to - e.from : 0), 0);

/** A reading is done on a date once that date's portion is read. */
export const readingDoneOn = (log: ReadingEntry[], key: CursorKey, date: string, setup?: ReadingsSetup): boolean => {
  const target = dailyTarget(key, setup);
  return target > 0 && readOn(log, key, date) >= target;
};
