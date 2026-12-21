import { mergeDayState, mergeSessions, parseDayState, type DayState } from './dayState';
import type { FocusSession } from '../types/focus';

const empty: DayState = { completions: [], ibadahCursors: {}, readingLog: [] };

describe('mergeDayState', () => {
  it('keeps every tick from both sides, once', () => {
    const m = mergeDayState(
      { ...empty, completions: ['p_fajr|2026-11-15', 'ib_yasin|2026-11-15'] },
      { ...empty, completions: ['ib_yasin|2026-11-15', 'p_isha|2026-11-14'] },
    );
    expect(m.completions.sort()).toEqual(['ib_yasin|2026-11-15', 'p_fajr|2026-11-15', 'p_isha|2026-11-14']);
  });

  it('keeps reading entries from both sides, newest day first', () => {
    const m = mergeDayState(
      { ...empty, readingLog: [{ date: '2026-11-15', key: 'khatm', from: 10, to: 20 }] },
      { ...empty, readingLog: [{ date: '2026-11-14', key: 'khatm', from: 0, to: 10 }] },
    );
    expect(m.readingLog.map((e) => e.date)).toEqual(['2026-11-15', '2026-11-14']);
  });

  it('takes the wider entry when both sides logged the same reading on the same day', () => {
    const m = mergeDayState(
      { ...empty, readingLog: [{ date: '2026-11-15', key: 'risale', book: 1, from: 100, to: 110 }] },
      { ...empty, readingLog: [{ date: '2026-11-15', key: 'risale', book: 1, from: 100, to: 120 }] },
    );
    expect(m.readingLog).toEqual([{ date: '2026-11-15', key: 'risale', book: 1, from: 100, to: 120 }]);
  });

  it('treats the same day in two different Risale books as two entries', () => {
    const m = mergeDayState(
      { ...empty, readingLog: [{ date: '2026-11-15', key: 'risale', book: 1, from: 780, to: 792 }] },
      { ...empty, readingLog: [{ date: '2026-11-15', key: 'risale', book: 2, from: 0, to: 8 }] },
    );
    expect(m.readingLog).toHaveLength(2);
  });

  it('takes the bookmark from the side that logged that reading most recently', () => {
    const m = mergeDayState(
      { ...empty, ibadahCursors: { khatm: { seg: 0, page: 300 } }, readingLog: [{ date: '2026-11-10', key: 'khatm', from: 290, to: 300 }] },
      { ...empty, ibadahCursors: { khatm: { seg: 0, page: 20 } }, readingLog: [{ date: '2026-11-15', key: 'khatm', from: 10, to: 20 }] },
    );
    // the cloud is on a new khatm: its lower page is the newer truth
    expect(m.ibadahCursors.khatm).toEqual({ seg: 0, page: 20 });
  });

  it('takes the further bookmark when both logged on the same day', () => {
    const day = [{ date: '2026-11-15', key: 'risale' as const, book: 3, from: 0, to: 5 }];
    const m = mergeDayState(
      { ...empty, ibadahCursors: { risale: { seg: 3, page: 5 } }, readingLog: day },
      { ...empty, ibadahCursors: { risale: { seg: 4, page: 2 } }, readingLog: day },
    );
    expect(m.ibadahCursors.risale).toEqual({ seg: 4, page: 2 });
  });

  it('gives a freshly installed phone everything the cloud holds', () => {
    const cloud: DayState = {
      completions: ['p_fajr|2026-11-15'],
      ibadahCursors: { risale: { seg: 5, page: 40 }, khatm: { seg: 0, page: 120 } },
      readingLog: [{ date: '2026-11-15', key: 'risale', book: 5, from: 20, to: 40 }],
    };
    const freshPhone: DayState = { ...empty, ibadahCursors: { risale: { seg: 14, page: 120 }, khatm: { seg: 0, page: 0 } } };
    const m = mergeDayState(freshPhone, cloud);
    expect(m.completions).toEqual(cloud.completions);
    expect(m.readingLog).toEqual(cloud.readingLog);
    expect(m.ibadahCursors.risale).toEqual({ seg: 5, page: 40 }); // the seed position has no log, so the cloud wins
    expect(m.ibadahCursors.khatm).toEqual({ seg: 0, page: 120 });
  });

  it('survives a round trip: phone → cloud → fresh phone holds the same counts', () => {
    const phone: DayState = {
      completions: ['p_fajr|2026-11-15', 'ib_jawshan|2026-11-15', 'ib_khatm|2026-11-15'],
      ibadahCursors: { khatm: { seg: 0, page: 10 }, jawshan: { seg: 0, page: 40 } },
      readingLog: [
        { date: '2026-11-15', key: 'khatm', from: 0, to: 10 },
        { date: '2026-11-15', key: 'jawshan', from: 0, to: 40 },
      ],
    };
    const cloud = parseDayState(JSON.parse(JSON.stringify(phone)));
    const restored = mergeDayState(empty, cloud);
    expect(restored.completions).toHaveLength(3);
    expect(restored.readingLog).toHaveLength(2);
    expect(restored.ibadahCursors).toEqual(phone.ibadahCursors);
  });
});

describe('parseDayState', () => {
  it('reads nothing from a missing or malformed row instead of throwing', () => {
    expect(parseDayState(null)).toEqual(empty);
    expect(parseDayState('nope')).toEqual(empty);
    expect(parseDayState({ completions: 'x', ibadahCursors: [], readingLog: {} })).toEqual(empty);
  });

  it('drops malformed pieces and keeps the good ones', () => {
    const got = parseDayState({
      completions: ['a|2026-11-15', 7, null],
      ibadahCursors: { khatm: { seg: 0, page: 5 }, risale: { seg: 'x' } },
      readingLog: [{ date: '2026-11-15', key: 'khatm', from: 0, to: 5 }, { date: 1 }, 'junk'],
    });
    expect(got).toEqual({
      completions: ['a|2026-11-15'],
      ibadahCursors: { khatm: { seg: 0, page: 5 } },
      readingLog: [{ date: '2026-11-15', key: 'khatm', from: 0, to: 5 }],
    });
  });
});

describe('timer sessions in the cloud (time log)', () => {
  const s = (id: string, startedAt: string, stoppedAt: string | null): FocusSession =>
    ({ id, itemId: 'rh_lg', startedAt, stoppedAt, pausedMs: 0, interruptions: 0, window: 'morning', day: startedAt.slice(0, 10) }) as unknown as FocusSession;
  it('keeps both devices sessions, a stopped copy over a running one, newest first', () => {
    const local = [s('a', '2026-12-21T06:00:00Z', null), s('b', '2026-12-20T06:00:00Z', '2026-12-20T08:00:00Z')];
    const remote = [s('a', '2026-12-21T06:00:00Z', '2026-12-21T07:00:00Z'), s('c', '2026-12-21T10:00:00Z', '2026-12-21T11:00:00Z')];
    expect(mergeSessions(local, remote)!.map((x) => [x.id, !!x.stoppedAt])).toEqual([['c', true], ['a', true], ['b', true]]);
    expect(mergeSessions(undefined, remote)).toBe(remote);
  });
  it('reads sessions back from a cloud row and drops junk', () => {
    const st = parseDayState({ focusSessions: [s('a', '2026-12-21T06:00:00Z', null), { nope: 1 }] });
    expect(st.focusSessions).toHaveLength(1);
    expect(parseDayState({}).focusSessions).toBeUndefined();
  });
});

describe('Risale position merge with a personal book order (bug 2026-12-21)', () => {
  const base: DayState = { completions: [], ibadahCursors: {}, readingLog: [] };
  const setup = { off: [], perDay: {}, risaleOrder: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 7, 13, 14], updatedAt: 'x' };
  it("a new device's starting spot never beats a real saved spot", () => {
    const fresh = { ...base, ibadahCursors: { risale: { seg: 3, page: 0 } } }; // SEED: İşârât, p. 0
    const cloud = { ...base, ibadahCursors: { risale: { seg: 0, page: 238 } }, readingsSetup: setup };
    expect(mergeDayState(fresh, cloud).ibadahCursors.risale).toEqual({ seg: 0, page: 238 });
    expect(mergeDayState(cloud, fresh).ibadahCursors.risale).toEqual({ seg: 0, page: 238 });
  });
  it('compares books by their place in the order, not by id', () => {
    const a = { ...base, ibadahCursors: { risale: { seg: 0, page: 250 } }, readingsSetup: setup }; // Kastamonu, 1st
    const b = { ...base, ibadahCursors: { risale: { seg: 2, page: 10 } } }; // Barla, 3rd
    const c = { ...base, ibadahCursors: { risale: { seg: 7, page: 10 } } }; // İman ve Küfür, 13th
    expect(mergeDayState(a, b).ibadahCursors.risale).toEqual({ seg: 2, page: 10 });
    expect(mergeDayState(a, c).ibadahCursors.risale).toEqual({ seg: 7, page: 10 });
  });
});
