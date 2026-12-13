/**
 * The app's clock. `today` used to be a module constant resolved once at import, so the
 * app never crossed midnight: leave it open overnight and Today still renders yesterday.
 * This makes the current day a reactive value — it re-checks when the app returns to the
 * foreground and on a slow interval, so the day rolls over on its own.
 *
 * Everything that asks "what day is it" must read it from here, never from a constant.
 */

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { localDateISO, localISO } from '../data/demo';

interface ClockValue {
  /** Local YYYY-MM-DD for right now. Changes when the day rolls over. */
  today: string;
  /** Local ISO 8601 with offset — sent to agents as context.now. */
  nowISO: () => string;
}

const ClockContext = createContext<ClockValue | null>(null);

/** How often to re-check the date while the app is open. */
const TICK_MS = 60_000;

export function ClockProvider({ children }: { children: React.ReactNode }) {
  const [today, setToday] = useState(() => localDateISO(new Date()));

  useEffect(() => {
    const check = () => {
      const d = localDateISO(new Date());
      setToday((prev) => (prev === d ? prev : d)); // only re-render on a real rollover
    };
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    const timer = setInterval(check, TICK_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const value = useMemo<ClockValue>(() => ({ today, nowISO: () => localISO(new Date()) }), [today]);
  return <ClockContext.Provider value={value}>{children}</ClockContext.Provider>;
}

export function useClock(): ClockValue {
  const v = useContext(ClockContext);
  if (!v) throw new Error('useClock must be used inside ClockProvider');
  return v;
}

/** Convenience — the current local day, reactive. */
export const useToday = (): string => useClock().today;
