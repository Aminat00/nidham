/**
 * The focus log: start / stop a timed session and learn from finished ones. Pure.
 * Follows the running-entry convention in `src/types/focus.ts`: a session is running while
 * `stoppedAt` is null, and elapsed time is always computed from `startedAt`.
 */

import type { FocusOutcome, FocusSession } from '../types/focus';
import type { Window } from '../types/item';

/** Longer than this is a forgotten timer or a clock jump, not time spent. */
const MAX_SESSION_MIN = 12 * 60;
/** Faster than this is a test tap or a typo, not reading (20 seconds a page). */
const MAX_PAGES_PER_MIN = 3;

export function startSession(itemId: string, nowISO: string, window: Window, day: string, estimateMin: number | null): FocusSession {
  return {
    id: `${itemId}-${Date.parse(nowISO)}`,
    itemId,
    startedAt: nowISO,
    stoppedAt: null,
    estimateAtStart: estimateMin,
    pausedMs: 0,
    interruptions: 0,
    window,
    day,
  };
}

/** Whole minutes since start, minus pauses. Can be negative if the clock went back. */
export function elapsedMin(s: FocusSession, nowISO: string): number {
  return Math.round((Date.parse(nowISO) - Date.parse(s.startedAt) - s.pausedMs) / 60_000);
}

export function stopSession(s: FocusSession, nowISO: string, pages: number | null, outcome: FocusOutcome): FocusSession {
  const min = elapsedMin(s, nowISO);
  const focusedMin = min >= 0 && min <= MAX_SESSION_MIN ? min : null;
  return { ...s, stoppedAt: nowISO, focusedMin, pages, outcome };
}

/** Minutes logged on an item by finished sessions, on one day or in all. */
export function minutesOn(list: FocusSession[], itemId: string, day?: string): number {
  return list.reduce((n, s) => (s.itemId === itemId && s.stoppedAt && s.focusedMin && (!day || s.day === day) ? n + s.focusedMin : n), 0);
}

export function runningSession(list: FocusSession[]): FocusSession | undefined {
  return list.find((s) => !s.stoppedAt);
}

/** Real minutes per page for one reading, from finished sessions. Null until there is one.
 *  A session under a minute, or faster than anyone reads, teaches nothing, so it is skipped. */
export function minutesPerPage(list: FocusSession[], itemId: string): number | null {
  let min = 0;
  let pages = 0;
  for (const s of list) {
    if (s.itemId !== itemId || !s.stoppedAt || !s.focusedMin || s.focusedMin <= 0 || !s.pages || s.pages <= 0 || s.pages > s.focusedMin * MAX_PAGES_PER_MIN) continue;
    min += s.focusedMin;
    pages += s.pages;
  }
  return pages > 0 ? min / pages : null;
}

/** Trimmed one-line note, max 200 chars; empty becomes null. */
export function cleanNote(text: string | null | undefined): string | null {
  const t = (text ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return t || null;
}

/** Finished sessions of one day, oldest first. The day's time log. */
export function dayLog(list: FocusSession[], day: string): FocusSession[] {
  return list.filter((s) => s.day === day && s.stoppedAt && s.focusedMin).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}
