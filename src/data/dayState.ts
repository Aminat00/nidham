/**
 * The dated record that lives outside the `items` table: every daily tick (prayers,
 * tesbihat, the Ibadah ticks) and the Ibadah tracker's bookmarks and reading log.
 *
 * It is backed up to the cloud as one row per user. This file is the pure part: reading
 * what came back, and merging it with what is on the phone so that neither side's
 * history is lost. The network calls live in dayStateRepo.ts.
 */

import { SEED_CURSORS, type CursorKey, type CursorPos, type ReadingEntry } from './ibadah';
import { mergeRhythms, parseRhythms, type Rhythm } from './rhythms';
import { fullRisaleOrder, mergeSetup, parseSetup, type ReadingsSetup } from './readingsSetup';
import type { FocusSession } from '../types/focus';

export interface DayState {
  /** "<item id>|<YYYY-MM-DD>" for every tick ever made. */
  completions: string[];
  ibadahCursors: Partial<Record<CursorKey, CursorPos>>;
  readingLog: ReadingEntry[];
  /** Her rhythms (item 10), removals included. Missing = never seeded (or written by an older app). */
  rhythms?: Rhythm[];
  /** Which readings show and their pages a day. Missing = the defaults. */
  readingsSetup?: ReadingsSetup;
  /** Every timed session (the time log), so where the hours went survives a reinstall. Missing = older app. */
  focusSessions?: FocusSession[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isPos = (v: unknown): v is CursorPos => isObj(v) && typeof v.seg === 'number' && typeof v.page === 'number';
const isEntry = (v: unknown): v is ReadingEntry =>
  isObj(v) && typeof v.date === 'string' && typeof v.key === 'string' && typeof v.from === 'number' && typeof v.to === 'number';

/** Read a cloud row defensively: anything malformed is dropped, never trusted. */
export function parseDayState(raw: unknown): DayState {
  const src = isObj(raw) ? raw : {};
  const cursors: DayState['ibadahCursors'] = {};
  if (isObj(src.ibadahCursors)) {
    for (const [k, v] of Object.entries(src.ibadahCursors)) if (isPos(v)) cursors[k as CursorKey] = { seg: v.seg, page: v.page };
  }
  return {
    completions: Array.isArray(src.completions) ? src.completions.filter((c): c is string => typeof c === 'string') : [],
    ibadahCursors: cursors,
    readingLog: Array.isArray(src.readingLog) ? src.readingLog.filter(isEntry) : [],
    rhythms: parseRhythms(src.rhythms),
    readingsSetup: parseSetup(src.readingsSetup),
    focusSessions: Array.isArray(src.focusSessions) ? src.focusSessions.filter(isSession) : undefined,
  };
}

const isSession = (v: unknown): v is FocusSession =>
  isObj(v) && typeof v.id === 'string' && typeof v.itemId === 'string' && typeof v.startedAt === 'string';

const entryId = (e: ReadingEntry) => `${e.date}|${e.key}|${e.book ?? ''}`;

/** The latest day a reading was logged on, or '' if never. */
const lastLogged = (log: ReadingEntry[], key: string) => log.reduce((d, e) => (e.key === key && e.date > d ? e.date : d), '');

/** The position further along. Books compare by their place in the person's order, not by id
 *  (ids stopped following the order on 2026-12-21, when the order became each person's own). */
const further = (a: CursorPos, b: CursorPos, order: number[]): CursorPos => {
  const ia = order.indexOf(a.seg);
  const ib = order.indexOf(b.seg);
  return ia !== ib ? (ia > ib ? a : b) : a.page >= b.page ? a : b;
};

/** A new device's starting spot is not a real position and never wins over one. */
const isSeed = (key: CursorKey, p: CursorPos) => SEED_CURSORS[key].seg === p.seg && SEED_CURSORS[key].page === p.page;

/**
 * Merge the phone's record with the cloud's. Nothing that either side recorded is dropped:
 *  - ticks: the union of both;
 *  - reading log: both sets of entries, and for the same reading on the same day the wider one;
 *  - rhythms: per rhythm, the later edit (see mergeRhythms);
 *  - readings setup: the later edit;
 *  - timer sessions: both sets by id, a stopped copy over a running one;
 *  - bookmarks: a new device's starting spot never wins; otherwise from the side that logged that reading most recently, or the further
 *    position when both logged it on the same day.
 *
 * ponytail: a tick removed on one device can come back from another device that still has
 * it, and a bookmark moved backwards by hand would lose to the further one. Both need
 * per-change timestamps (the October design's diary lines) to fix properly.
 */
/** Both devices' sessions by id; a stopped copy wins over a still-running one. Newest first.
 *  ponytail: lives in the one user_state row (a few KB a month); its own table once it is big. */
export function mergeSessions(local?: FocusSession[], remote?: FocusSession[]): FocusSession[] | undefined {
  if (!local || !remote) return local ?? remote;
  const byId = new Map(local.map((s) => [s.id, s]));
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l || (!l.stoppedAt && r.stoppedAt)) byId.set(r.id, r);
  }
  return [...byId.values()].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
}

export function mergeDayState(local: DayState, remote: DayState): DayState {
  const log = new Map<string, ReadingEntry>();
  for (const e of [...local.readingLog, ...remote.readingLog]) {
    const id = entryId(e);
    const seen = log.get(id);
    log.set(id, seen ? { ...seen, from: Math.min(seen.from, e.from), to: Math.max(seen.to, e.to) } : e);
  }

  const readingsSetup = mergeSetup(local.readingsSetup, remote.readingsSetup);
  const order = fullRisaleOrder(readingsSetup);
  const cursors: DayState['ibadahCursors'] = {};
  const keys = new Set([...Object.keys(local.ibadahCursors), ...Object.keys(remote.ibadahCursors)]) as Set<CursorKey>;
  for (const key of keys) {
    const l = local.ibadahCursors[key];
    const r = remote.ibadahCursors[key];
    if (!l || !r) {
      cursors[key] = (l ?? r) as CursorPos;
      continue;
    }
    const dl = lastLogged(local.readingLog, key);
    const dr = lastLogged(remote.readingLog, key);
    cursors[key] = isSeed(key, l) ? r : isSeed(key, r) ? l : dl > dr ? l : dr > dl ? r : further(l, r, key === 'risale' ? order : [0]);
  }

  return {
    completions: [...new Set([...local.completions, ...remote.completions])],
    ibadahCursors: cursors,
    readingLog: [...log.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), // newest first
    rhythms: mergeRhythms(local.rhythms, remote.rhythms),
    readingsSetup,
    focusSessions: mergeSessions(local.focusSessions, remote.focusSessions),
  };
}
