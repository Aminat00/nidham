/**
 * Prayer identity data, matching Nidham.dc.html. Names are localized (en = trans-
 * literation, tr = Turkish, ar = Arabic script). The Arabic script also shows as a
 * secondary flourish in en/tr. Tahajjud and Witr are night-prayer anchors.
 */

import type { Lang } from '../i18n/strings';
import type { PrayerTimes } from '../agent/contract';

export type PrayerKey = 'tahajjud' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'witr';

export interface PrayerName {
  en: string;
  tr: string;
  ar: string;
}

export const PRAYER_NAMES: Record<PrayerKey, PrayerName> = {
  tahajjud: { en: 'Tahajjud', tr: 'Teheccüd', ar: 'تهجد' },
  fajr: { en: 'Fajr', tr: 'Sabah namazı', ar: 'الفجر' },
  dhuhr: { en: 'Dhuhr', tr: 'Öğle namazı', ar: 'الظهر' },
  asr: { en: 'ʿAsr', tr: 'İkindi namazı', ar: 'العصر' },
  maghrib: { en: 'Maghrib', tr: 'Akşam namazı', ar: 'المغرب' },
  isha: { en: 'ʿIshāʾ', tr: 'Yatsı namazı', ar: 'العشاء' },
  witr: { en: 'Witr', tr: 'Vitir namazı', ar: 'الوتر' },
};

/** Primary label for the active language. */
export function prayerName(key: PrayerKey, lang: Lang): string {
  return PRAYER_NAMES[key][lang];
}

/** Arabic-script secondary flourish — only shown in en/tr. */
export function prayerScript(key: PrayerKey, lang: Lang): string | null {
  return lang === 'ar' ? null : PRAYER_NAMES[key].ar;
}

export const TESBIHAT_ARABIC = 'تسبيحات';

/** Minutes since midnight for an "HH:mm" string. */
const toMin = (hm: string): number => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};

/** How long Fajr stays "NOW" — after this it isn't the active prayer, only the window. */
const FAJR_ACTIVE_MIN = 40;

export type ActiveState = { mode: 'now' | 'next'; key: PrayerKey };

/**
 * What the NOW strip / timeline highlights at `nowMin` (minutes since local midnight).
 * The latest daily prayer whose time has passed is "now"; before Fajr it wraps to ʿIshāʾ,
 * except from `tahajjud` (the last third of the night) until Fajr, which is Tahajjud.
 * Fajr is only "now" for FAJR_ACTIVE_MIN; after that the strip points ahead to Dhuhr.
 */
export function activePrayerAt(times: PrayerTimes, tahajjud: string | null, nowMin: number): ActiveState {
  const order: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  let current: PrayerKey = 'isha'; // night wrap
  for (const k of order) if (toMin(times[k as keyof PrayerTimes]) <= nowMin) current = k;
  // ponytail: assumes the last third starts after midnight (true outside far-north summers).
  if (tahajjud && nowMin < toMin(times.fajr) && nowMin >= toMin(tahajjud)) return { mode: 'now', key: 'tahajjud' };
  if (current === 'fajr' && nowMin - toMin(times.fajr) > FAJR_ACTIVE_MIN) return { mode: 'next', key: 'dhuhr' };
  return { mode: 'now', key: current };
}
