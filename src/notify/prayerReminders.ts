/**
 * Puts the stop-before-salah reminders on the phone as local notifications. They are
 * scheduled ahead of time, so they fire with the app closed and with no network.
 *
 * Each time prayer times load, everything scheduled is cancelled and the next few days
 * are scheduled again from the fresh times.
 */

import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { PrayerTimes } from '../agent/contract';
import { DEFAULT_COORDS, fetchPrayerTimes } from '../data/prayerTimes';
import { usePrayerTimes } from '../data/PrayerTimesContext';
import { prayerName } from '../data/prayers';
import { useI18n } from '../i18n/I18nContext';
import { Lang, Strings, digits, t } from '../i18n/strings';
import { useToday } from '../state/clock';
import { useSettings } from '../state/settings';
import { addDays } from '../utils/dates';
import { LEAD_MIN, remindersFor } from './reminders';

const CHANNEL = 'salah';

// ponytail: three days are scheduled per app open, so the reminders stop if the app stays
// closed for three days. Computing times on the phone (ROADMAP item 5, adhan-js) lifts this.
const DAYS_AHEAD = 3;

interface Day {
  dateISO: string;
  times: PrayerTimes;
}

const native = Platform.OS !== 'web'; // the web preview has no scheduled notifications

if (native) {
  // Show the reminder even when Nidham is the app on screen.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function allowed(strings: Strings): Promise<boolean> {
  // Android 13+ only shows its permission prompt once a channel exists, so this comes first.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: strings.salahChannel,
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  if (!now.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function sync(days: Day[], lang: Lang, strings: Strings): Promise<void> {
  if (!(await allowed(strings))) return;
  // ponytail: these are the app's only scheduled notifications, so "cancel all" is exact.
  // Give them identifiers and cancel by id once a second kind of reminder exists.
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  for (const day of days) {
    for (const r of remindersFor(day.dateISO, day.times, now)) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: t(strings.salahSoonTitle, {
            prayer: prayerName(r.prayer, lang),
            n: digits(LEAD_MIN, lang),
            time: digits(r.time, lang),
          }),
          body: strings.salahSoonBody,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  }
}

// One sync at a time: two overlapping runs would cancel and schedule across each other
// and leave doubles behind.
let queue: Promise<void> = Promise.resolve();

/** Keeps the phone's reminders in step with the prayer times. Call once, inside the providers. */
export function usePrayerReminders(): void {
  const { live, coords } = usePrayerTimes();
  const today = useToday();
  const { method } = useSettings();
  const { lang, strings } = useI18n();

  useEffect(() => {
    // No times, or times for the fallback city: a reminder at the wrong minute is worse than none.
    if (!native || !live || coords === DEFAULT_COORDS) return;
    let alive = true;
    queue = queue
      .then(async () => {
        const days: Day[] = [{ dateISO: today, times: live.times }];
        for (let i = 1; i < DAYS_AHEAD; i++) {
          const dateISO = addDays(today, i);
          const next = await fetchPrayerTimes(coords, dateISO, method);
          if (next) days.push({ dateISO, times: next.times });
        }
        if (alive) await sync(days, lang, strings);
      })
      .catch(() => {}); // a failed sync leaves the reminders already on the phone in place
    return () => {
      alive = false;
    };
  }, [live, coords, today, method, lang, strings]);
}
