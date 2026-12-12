/**
 * App settings for prayer times and the Hijri date, kept on the phone so they survive
 * reloads: the calculation method, the Asr rule, the Hijri day adjustment, and a place
 * chosen by name (null = use the phone's location).
 */

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AsrRule, CALC_METHODS, Coords, DEFAULT_METHOD } from '../data/prayerTimes';

interface Values {
  method: number;
  asr: AsrRule;
  /** Days added to the Umm al-Qura date: −1, 0 or +1. */
  hijriOffset: number;
  place: Coords | null;
}

const KEYS: Record<keyof Values, string> = {
  method: 'nidham.calcMethod.v1',
  asr: 'nidham.asrRule.v1',
  hijriOffset: 'nidham.hijriOffset.v1',
  place: 'nidham.prayerPlace.v1',
};

const DEFAULTS: Values = { method: DEFAULT_METHOD, asr: 'shafi', hijriOffset: 0, place: null };

interface SettingsValue extends Values {
  setMethod: (m: number) => void;
  setAsr: (a: AsrRule) => void;
  setHijriOffset: (n: number) => void;
  setPlace: (p: Coords | null) => void;
  ready: boolean;
}

const noop = () => {};
const Ctx = createContext<SettingsValue>({ ...DEFAULTS, setMethod: noop, setAsr: noop, setHijriOffset: noop, setPlace: noop, ready: false });

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [values, setValues] = useState<Values>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const names = Object.keys(KEYS) as (keyof Values)[];
    AsyncStorage.multiGet(names.map((k) => KEYS[k]))
      .then((pairs) => {
        const saved: Partial<Values> = {};
        pairs.forEach(([, raw], i) => {
          try {
            if (raw != null) Object.assign(saved, { [names[i]]: JSON.parse(raw) });
          } catch {}
        });
        // Aladhan-only methods (Gulf, France, Shia) are gone; their users get the default.
        if (!CALC_METHODS.some((m) => m.id === saved.method)) delete saved.method;
        setValues({ ...DEFAULTS, ...saved });
      })
      .finally(() => setReady(true));
  }, []);

  const value = useMemo<SettingsValue>(() => {
    const set = <K extends keyof Values>(k: K) => (v: Values[K]) => {
      setValues((s) => ({ ...s, [k]: v }));
      AsyncStorage.setItem(KEYS[k], JSON.stringify(v)).catch(() => {});
    };
    return { ...values, setMethod: set('method'), setAsr: set('asr'), setHijriOffset: set('hijriOffset'), setPlace: set('place'), ready };
  }, [values, ready]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsValue {
  return useContext(Ctx);
}
