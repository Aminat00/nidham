/**
 * Rhythms (roadmap item 10): her repeating chores and care, which come back to Today by
 * themselves. Pure: when a rhythm is due, whether it is done, and merging two devices' lists.
 *
 * A tick goes into the same dated completion log as the day-flow, as `rh_<id>|<YYYY-MM-DD>`
 * (the day it was actually done), so it syncs through `user_state` with every other tick.
 */

import type { Area, Window } from '../types/item';
import { addDays, dayDiff, weekdayIndex } from '../utils/dates';

export type RhythmRule =
  /** On set weekdays (0 = Sunday … 6 = Saturday): prep before a weekly anchor. */
  | { kind: 'weekdays'; days: number[] }
  /**
   * Every N days, counted from the day it was last done. With `weekday`, it lands on the first
   * such day once N days have passed (shoes: every 14 days, on her Saturday).
   */
  | { kind: 'every'; days: number; weekday?: number };

export interface Rhythm {
  id: string;
  title: string;
  area: Area;
  window: Window;
  rule: RhythmRule;
  /** What it prepares for, e.g. "for Thursday suhba". */
  note?: string;
  /** A set time, "HH:mm", for a work block (07:00–09:00). Both or neither. */
  start?: string;
  end?: string;
  /** Day 1 of week 1 of a plan (Ummah Accelerator from 2026-12-16): Today shows "Week n". */
  weekFrom?: string;
  /** The day it was added. Nothing is due before it. */
  since: string;
  /** Time of her last edit; '' for an untouched seed row. When two devices merge, the later edit wins. */
  updatedAt: string;
  /** Removed. Kept as a marker so the removal reaches her other devices. */
  deleted?: boolean;
}

/** A rhythm on a given day's Today. */
export interface DueRhythm {
  rhythm: Rhythm;
  /** The day this occurrence fell due (on or before the day asked about). */
  due: string;
  overdue: boolean;
  done: boolean;
}

export const rhythmKey = (id: string, date: string) => `rh_${id}|${date}`;

/** The latest day it was done before `before`, from the completion log. */
function lastDoneBefore(log: Iterable<string>, id: string, before: string): string | null {
  const prefix = `rh_${id}|`;
  let last: string | null = null;
  for (const c of log) {
    if (!c.startsWith(prefix)) continue;
    const d = c.slice(prefix.length);
    if (d < before && (!last || d > last)) last = d;
  }
  return last;
}

/** The first date on or after `from` that is a `weekday`. */
const onOrAfter = (from: string, weekday: number) => addDays(from, (weekday - weekdayIndex(from) + 7) % 7);

/** The day the open occurrence fell due, if it is due by `today`; otherwise null. */
export function dueOn(r: Rhythm, log: Iterable<string>, today: string): string | null {
  if (r.rule.kind === 'every') {
    const last = lastDoneBefore(log, r.id, today);
    const from = last ? addDays(last, Math.max(1, r.rule.days)) : r.since;
    const due = r.rule.weekday === undefined ? from : onOrAfter(from, r.rule.weekday);
    return due <= today ? due : null;
  }
  // The latest set weekday on or before today. A missed earlier one is replaced by it, not stacked.
  for (let back = 0; back < 7; back++) {
    const d = addDays(today, -back);
    if (d < r.since) return null;
    if (r.rule.days.includes(weekdayIndex(d))) return d;
  }
  return null;
}

/** Rhythms that belong on `today`: due and open (overdue if from an earlier day), or done today. */
export function rhythmsOn(rhythms: Rhythm[], log: ReadonlySet<string>, today: string): DueRhythm[] {
  const out: DueRhythm[] = [];
  for (const r of rhythms) {
    if (r.deleted) continue;
    const due = dueOn(r, log, today);
    if (!due) continue;
    const done = log.has(rhythmKey(r.id, today));
    // A weekly one ticked on an earlier day since it fell due is finished until its next day.
    if (!done && r.rule.kind === 'weekdays') {
      let doneEarlier = false;
      for (let d = due; d < today; d = addDays(d, 1)) if (log.has(rhythmKey(r.id, d))) doneEarlier = true;
      if (doneEarlier) continue;
    }
    out.push({ rhythm: r, due, overdue: !done && due < today, done });
  }
  return out;
}

/** Two devices' lists: per rhythm, the later edit wins (a removal is an edit). Missing = never seeded. */
export function mergeRhythms(local?: Rhythm[], remote?: Rhythm[]): Rhythm[] | undefined {
  if (!local) return remote;
  if (!remote) return local;
  const byId = new Map(local.map((r) => [r.id, r]));
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l || r.updatedAt > l.updatedAt) byId.set(r.id, r);
  }
  return [...byId.values()];
}

const AREAS: Area[] = ['chore', 'admin', 'personal', 'self-dev', 'spiritual', 'errand', 'project'];
const WINDOWS: Window[] = ['fajr', 'morning', 'dhuhr', 'afternoon', 'asr', 'maghrib', 'isha', 'evening', 'anytime'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isDay = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 6;

function isRule(v: unknown): v is RhythmRule {
  if (!isObj(v)) return false;
  if (v.kind === 'weekdays') return Array.isArray(v.days) && v.days.every(isDay);
  return v.kind === 'every' && Number.isInteger(v.days) && (v.days as number) >= 1 && (v.weekday === undefined || isDay(v.weekday));
}

const isHHmm = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Week n (1-based) of a plan that started on `from`, or null before it starts. */
export function weekOf(from: string, today: string): number | null {
  const d = dayDiff(from, today);
  return d < 0 ? null : Math.floor(d / 7) + 1;
}

/** Minutes between "HH:mm" times, or null if either is missing. */
export function blockMinutes(r: Pick<Rhythm, 'start' | 'end'>): number | null {
  if (!r.start || !r.end) return null;
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return (m(r.end) - m(r.start) + 1440) % 1440 || null;
}

/** Read a list from the cloud or a backup defensively: malformed rows are dropped. Not a list = never seeded. */
export function parseRhythms(raw: unknown): Rhythm[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.map((r) => {
    if (!isObj(r)) return r;
    const { start, end, weekFrom, ...rest } = r;
    return {
      ...rest,
      ...(isHHmm(start) && isHHmm(end) ? { start, end } : {}),
      ...(isDate(weekFrom) ? { weekFrom } : {}),
    };
  }).filter(
    (r): r is Rhythm =>
      isObj(r) &&
      typeof r.id === 'string' &&
      typeof r.title === 'string' &&
      AREAS.includes(r.area as Area) &&
      WINDOWS.includes(r.window as Window) &&
      isRule(r.rule) &&
      typeof r.since === 'string' &&
      typeof r.updatedAt === 'string',
  );
}

/**
 * Her list as she gave it on 2026-12-13. Applied once, when a device has no list yet; from then
 * on it is her data to edit. Saturday is her care day; suhba is Sunday and Thursday evening;
 * Friday night starts at Thursday Maghrib.
 */
const SEED: Array<Omit<Rhythm, 'since' | 'updatedAt'>> = [
  { id: 'laundry-wash', title: 'Laundry: wash clothes', area: 'chore', window: 'dhuhr', rule: { kind: 'weekdays', days: [6] } },
  { id: 'laundry-bring', title: 'Bring clothes from the laundry', area: 'chore', window: 'asr', rule: { kind: 'weekdays', days: [6] } },
  { id: 'nails', title: 'Clip nails', area: 'personal', window: 'anytime', rule: { kind: 'every', days: 7 } },
  { id: 'shoes', title: 'Wash shoes', area: 'chore', window: 'anytime', rule: { kind: 'every', days: 14, weekday: 6 } },
  { id: 'suhba-sun', title: 'Clothes ready for suhba', area: 'personal', window: 'dhuhr', rule: { kind: 'weekdays', days: [0] }, note: 'for Sunday evening suhba' },
  { id: 'suhba-thu', title: 'Clothes and shoes ready for suhba', area: 'personal', window: 'asr', rule: { kind: 'weekdays', days: [3] }, note: 'for Thursday evening suhba' },
  { id: 'nap-friday', title: 'Nap before Friday night', area: 'personal', window: 'dhuhr', rule: { kind: 'weekdays', days: [4] } },
  { id: 'work-wrap', title: 'Wrap up work before Friday night', area: 'admin', window: 'dhuhr', rule: { kind: 'weekdays', days: [4] }, note: 'before Asr' },
];

/** Her seed list, starting on `since`. `updatedAt: ''` so any edit she made elsewhere wins a merge. */
export const seedRhythms = (since: string): Rhythm[] => SEED.map((r) => ({ ...r, since, updatedAt: '' }));
