/**
 * "Say it, Nidham logs it": a list of log entries written into the same log the timer and
 * the Ibadah tab use, and an Undo that takes exactly those entries back out. Pure; the store
 * hands in its state and saves what comes back.
 */

import type { LogEntry, LogKey } from '../agent/captureContract';
import { startSession, stopSession } from '../state/focusLog';
import type { FocusSession } from '../types/focus';
import type { Window } from '../types/item';
import { advanceBy, clipTodayAt, positionOn, type CursorKey, type CursorPos, type ReadingEntry } from './ibadah';
import { dailyTarget, readOn } from './wird';

export interface WirdState {
  cursors: Record<CursorKey, CursorPos>;
  readingLog: ReadingEntry[];
  /** Dated completion keys, `ib_<key>|<date>` for the wird. */
  completions: Set<string>;
  focusSessions: FocusSession[];
}

/** What a log wrote, so Undo can take back exactly that. */
export interface LogReceipt {
  date: string;
  /** What was logged, in the order said: pages or parts really added, minutes when said. */
  lines: { key: LogKey; amount?: number; minutes?: number }[];
  readings: { key: CursorKey; before: CursorPos; after: CursorPos; cursorBefore: CursorPos; hadTick: boolean }[];
  /** Completion keys this log added (a tick already there is left alone). */
  ticks: string[];
  sessionIds: string[];
}

/** Add pages (parts, for Cevşen) to a reading on `today`. The core of the store's logReading:
 *  the position moves on, and today's entry for each book read grows. Null if nothing moved. */
export function logPages(cursors: Record<CursorKey, CursorPos>, log: ReadingEntry[], key: CursorKey, pages: number, today: string) {
  const { pos, spans } = advanceBy(key, positionOn(key, cursors, log, today), pages);
  if (!spans.length) return null; // already at the end
  let out = log;
  for (const sp of spans) {
    const same = (e: ReadingEntry) => e.date === today && e.key === key && e.book === sp.book;
    const todays = out.find(same);
    out = [{ date: today, key, book: sp.book, from: todays ? todays.from : sp.from, to: sp.to }, ...out.filter((e) => !same(e))];
  }
  return { pos, log: out, read: spans.reduce((n, sp) => n + sp.to - sp.from, 0) };
}

const isReading = (k: LogKey): k is LogKey & CursorKey => k === 'risale' || k === 'khatm' || k === 'jawshan';

export function applyLog(s: WirdState, entries: LogEntry[], today: string, nowISO: string, window: Window): { state: WirdState; receipt: LogReceipt } {
  let { cursors, readingLog } = s;
  const completions = new Set(s.completions);
  const sessions: FocusSession[] = [];
  const receipt: LogReceipt = { date: today, lines: [], readings: [], ticks: [], sessionIds: [] };
  entries.forEach((e, i) => {
    const itemId = `ib_${e.key}`;
    const done = `${itemId}|${today}`;
    let pages: number | null = null;
    let finished = true;
    if (isReading(e.key)) {
      const key = e.key;
      // No number means "the rest of today's portion".
      const want = e.amount ?? Math.max(0, dailyTarget(key) - readOn(readingLog, key, today));
      const before = positionOn(key, cursors, readingLog, today);
      const r = logPages(cursors, readingLog, key, want, today);
      if (r) {
        receipt.readings.push({ key, before, after: r.pos, cursorBefore: cursors[key], hadTick: completions.has(done) });
        cursors = { ...cursors, [key]: r.pos };
        readingLog = r.log;
        completions.add(done);
      }
      pages = r ? r.read : 0;
      finished = readOn(readingLog, key, today) >= dailyTarget(key);
      receipt.lines.push({ key, amount: pages, ...(e.minutes ? { minutes: e.minutes } : {}) });
    } else {
      if (!completions.has(done)) {
        completions.add(done);
        receipt.ticks.push(done);
      }
      receipt.lines.push({ key: e.key, ...(e.minutes ? { minutes: e.minutes } : {}) });
    }
    if (e.minutes) {
      // A finished session that ended now, as if the timer had run.
      const start = new Date(Date.parse(nowISO) - e.minutes * 60_000).toISOString();
      const run = stopSession(startSession(itemId, start, window, today, null), nowISO, pages, finished ? 'completed' : 'abandoned');
      const id = `${itemId}-log-${Date.parse(nowISO)}-${i}`;
      sessions.unshift({ ...run, id });
      receipt.sessionIds.push(id);
    }
  });
  return { state: { cursors, readingLog, completions, focusSessions: [...sessions, ...s.focusSessions] }, receipt };
}

/** Take back exactly what `applyLog` wrote: positions back, today's pages cut, its ticks and timed sessions removed. */
export function undoLog(s: WirdState, r: LogReceipt): WirdState {
  let { cursors, readingLog } = s;
  const completions = new Set(s.completions);
  for (const x of [...r.readings].reverse()) {
    const now = positionOn(x.key, cursors, readingLog, r.date);
    // ponytail: pages read after this log sit past it, so that reading is left as it is;
    // undoing a log from the middle needs per-entry ids on the reading log.
    if (now.seg !== x.after.seg || now.page !== x.after.page) continue;
    cursors = { ...cursors, [x.key]: x.cursorBefore };
    readingLog = clipTodayAt(readingLog, x.before, r.date, x.key);
    if (!x.hadTick) completions.delete(`ib_${x.key}|${r.date}`);
  }
  for (const k of r.ticks) completions.delete(k);
  const ids = new Set(r.sessionIds);
  return { cursors, readingLog, completions, focusSessions: s.focusSessions.filter((f) => !ids.has(f.id)) };
}
