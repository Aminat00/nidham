/**
 * The stop before salah (October design, R2): one reminder a fixed number of minutes
 * before each of the five prayers. Pure date maths only, so it runs under jest; the
 * phone-side scheduling lives in prayerReminders.ts.
 */

import type { PrayerTimes } from '../agent/contract';

/** Minutes before the prayer that the reminder fires. */
export const LEAD_MIN = 15;

export const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Five = (typeof FIVE)[number];

export interface Reminder {
  prayer: Five;
  /** The prayer's own clock time, "HH:mm", for the notification text. */
  time: string;
  /** When the reminder fires: the prayer time minus the lead. */
  at: Date;
}

/** A local Date for an ISO day ("YYYY-MM-DD") and a clock time ("HH:mm"). */
function localDate(dateISO: string, hm: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  const [h, min] = hm.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

/**
 * The reminders for one day that are still ahead of `now`. A reminder whose moment has
 * passed is dropped, and so is a prayer whose time is missing or unreadable.
 */
export function remindersFor(dateISO: string, times: PrayerTimes, now: Date, leadMin = LEAD_MIN): Reminder[] {
  return FIVE.map((prayer) => ({
    prayer,
    time: times[prayer],
    at: new Date(localDate(dateISO, times[prayer] ?? '').getTime() - leadMin * 60_000),
  })).filter((r) => r.at.getTime() > now.getTime()); // NaN (bad time) compares false, so it drops out
}
