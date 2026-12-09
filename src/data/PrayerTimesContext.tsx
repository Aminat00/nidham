/**
 * Prayer times for the given date, computed on the phone and shared app-wide. The place is
 * the one chosen in Profile, else the phone's location. There is no default city: with
 * neither, `coords` is null, `live` is null, and the app asks for a place.
 */

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as Location from 'expo-location';
import { Coords, LivePrayerData, prayerTimesFor } from './prayerTimes';
import { useSettings } from '../state/settings';

interface PrayerTimesValue {
  live: LivePrayerData | null;
  /** Where the times are for; null when there is no place yet. */
  coords: Coords | null;
  /** True while the phone's location is being looked up. */
  loading: boolean;
  /** Look up the phone's location again (after location access was turned on). */
  locate: () => void;
}

const Ctx = createContext<PrayerTimesValue>({ live: null, coords: null, loading: true, locate: () => {} });

/** The phone's location with a place name when one can be found, or null. */
async function deviceCoords(): Promise<Coords | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    // The last known fix is instant and works indoors, where a fresh fix often fails.
    // ponytail: it can be from another city after travel; a fresh fix wins on the next app open.
    const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    const { latitude: lat, longitude: lng } = pos.coords;
    // The name needs the network (and isn't on web); without it Profile shows the coordinates.
    const named = Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }).then((r) => r[0]?.city ?? r[0]?.region ?? undefined);
    const city = await Promise.race([named, new Promise<undefined>((ok) => setTimeout(ok, 3000))]).catch(() => undefined);
    return { lat, lng, city: city ?? undefined };
  } catch {
    return null;
  }
}

export function PrayerTimesProvider({ date, children }: { date: string; children: React.ReactNode }) {
  const { method, asr, place, ready } = useSettings();
  const [device, setDevice] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ready || place) return; // a place chosen in Profile wins; no location needed
    let alive = true;
    setLocating(true);
    deviceCoords().then((c) => {
      if (!alive) return;
      setDevice(c);
      setLocating(false);
    });
    return () => {
      alive = false;
    };
  }, [ready, place, attempt]);

  const coords = place ?? device;
  const loading = !ready || (!place && locating);
  const live = useMemo(() => (coords ? prayerTimesFor(coords, date, method, asr) : null), [coords, date, method, asr]);
  const value = useMemo<PrayerTimesValue>(() => ({ live, coords, loading, locate: () => setAttempt((n) => n + 1) }), [live, coords, loading]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrayerTimes(): PrayerTimesValue {
  return useContext(Ctx);
}
