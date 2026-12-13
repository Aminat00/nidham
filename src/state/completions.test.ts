import { buildSeed } from '../data/seed';

/**
 * The recurrence rule: daily worship is completed PER DAY. A bare `status` boolean meant
 * yesterday's ticks rendered done every morning; the dated log is what makes a new day
 * start untouched while keeping the history.
 */
const key = (id: string, day: string) => `${id}|${day}`;
const statusFor = (id: string, day: string, log: Set<string>) => (log.has(key(id, day)) ? 'done' : 'pending');

describe('seed never ships completion', () => {
  it('builds every prayer, tesbihat and wird as pending', () => {
    const { items } = buildSeed('en', '2026-07-22');
    const dayFlow = items.filter((i) => ['prayer', 'tesbihat', 'wird'].includes(i.category));
    expect(dayFlow.length).toBeGreaterThan(0);
    expect(dayFlow.every((i) => i.status === 'pending')).toBe(true);
  });

  it('dates the day-flow to the day it is asked for', () => {
    const { items } = buildSeed('en', '2026-07-22');
    const fajr = items.find((i) => i.id === 'p_fajr');
    expect(fajr?.day).toBe('2026-07-22');
    const next = buildSeed('en', '2026-07-23').items.find((i) => i.id === 'p_fajr');
    expect(next?.day).toBe('2026-07-23');
  });
});

describe('dated completion log', () => {
  it('marks done only on the day it was completed', () => {
    const log = new Set<string>();
    log.add(key('p_fajr', '2026-07-22')); // prayed Fajr yesterday
    expect(statusFor('p_fajr', '2026-07-22', log)).toBe('done');
    // …and the next morning it is pending again
    expect(statusFor('p_fajr', '2026-07-23', log)).toBe('pending');
  });

  it('un-ticking removes only that day, keeping history intact', () => {
    const log = new Set<string>([key('t_isha', '2026-07-21'), key('t_isha', '2026-07-22')]);
    log.delete(key('t_isha', '2026-07-22'));
    expect(statusFor('t_isha', '2026-07-22', log)).toBe('pending');
    expect(statusFor('t_isha', '2026-07-21', log)).toBe('done'); // yesterday's record survives
  });
});
