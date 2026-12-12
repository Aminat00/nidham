/**
 * Prayer times computed on the phone with adhan-js, so they work offline. Returns the
 * five daily times plus night anchors (Tahajjud = start of the last third of the night,
 * Witr shortly after ʿIshāʾ), as "HH:mm" on the phone's own clock.
 *
 * Diyanet: adhan's Turkey method is Diyanet's — Fajr 18°, ʿIshāʾ 17°, and Diyanet's
 * fixed "temkin" minutes (sunrise −7, Dhuhr +5, Asr +4, Maghrib +7). Against Diyanet's
 * published 2026 table for Medine it is never more than 1 minute off (prayerTimes.test.ts).
 */

import { CalculationMethod, CalculationParameters, Coordinates, PrayerTimes as AdhanTimes, SunnahTimes } from 'adhan';
import type { PrayerTimes } from '../agent/contract';

export interface Coords {
  lat: number;
  lng: number;
  /** Place name for Profile; absent when only the coordinates are known. */
  city?: string;
}

/** Asr rule: standard (Shafiʿi, Maliki, Hanbali — what Diyanet publishes) or Hanafi. */
export type AsrRule = 'shafi' | 'hanafi';

/** The methods the user can pick. Ids are Aladhan's, so a choice saved before adhan still loads. */
export const CALC_METHODS: { id: number; name: string; params: () => CalculationParameters }[] = [
  { id: 13, name: 'Diyanet İşleri (Türkiye)', params: CalculationMethod.Turkey },
  { id: 4, name: 'Umm al-Qura (Makkah)', params: CalculationMethod.UmmAlQura },
  { id: 3, name: 'Muslim World League', params: CalculationMethod.MuslimWorldLeague },
  { id: 2, name: 'ISNA (North America)', params: CalculationMethod.NorthAmerica },
  { id: 15, name: 'Moonsighting Committee', params: CalculationMethod.MoonsightingCommittee },
  { id: 5, name: 'Egyptian Authority', params: CalculationMethod.Egyptian },
  { id: 1, name: 'University of Karachi', params: CalculationMethod.Karachi },
  { id: 16, name: 'Dubai', params: CalculationMethod.Dubai },
  { id: 9, name: 'Kuwait', params: CalculationMethod.Kuwait },
  { id: 10, name: 'Qatar', params: CalculationMethod.Qatar },
  { id: 11, name: 'Singapore (MUIS)', params: CalculationMethod.Singapore },
  { id: 7, name: 'Tehran', params: CalculationMethod.Tehran },
];

/** Default calculation method (13 = Diyanet İşleri, Türkiye). */
export const DEFAULT_METHOD = 13;

export interface LivePrayerData {
  times: PrayerTimes;
  tahajjud: string;
  witr: string;
}

/** A Date as "HH:mm" on the phone's clock. */
function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Add minutes to an "HH:mm" clock string (clamped to 23:59). */
function addMinutes(hm: string, minutes: number): string {
  const [h, m] = hm.split(':').map(Number);
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Prayer times for `dateISO` (YYYY-MM-DD) at `coords`. */
export function prayerTimesFor(coords: Coords, dateISO: string, method: number = DEFAULT_METHOD, asr: AsrRule = 'shafi'): LivePrayerData {
  const params = (CALC_METHODS.find((m) => m.id === method) ?? CALC_METHODS[0]).params();
  params.madhab = asr;
  const [y, m, d] = dateISO.split('-').map(Number);
  const t = new AdhanTimes(new Coordinates(coords.lat, coords.lng), new Date(y, m - 1, d), params);
  const isha = hhmm(t.isha);
  return {
    times: { fajr: hhmm(t.fajr), dhuhr: hhmm(t.dhuhr), asr: hhmm(t.asr), maghrib: hhmm(t.maghrib), isha },
    tahajjud: hhmm(new SunnahTimes(t).lastThirdOfTheNight),
    witr: addMinutes(isha, 29),
  };
}
