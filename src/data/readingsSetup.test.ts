import { activeReadings, DEFAULT_SETUP, defOf, fullRisaleOrder, mergeSetup, moveBook, parseSetup, risaleDonePages, risaleOrderOf, toggleBookDone } from './readingsSetup';
import { advanceBy, risaleReadSoFar, DEFAULT_RISALE_ORDER } from './ibadah';
import { dailyTarget, readingDoneOn } from './wird';
import type { ReadingEntry } from './ibadah';

describe('readings setup (per person)', () => {
  it('changes nothing for Aminat when left empty', () => {
    const a = activeReadings(DEFAULT_SETUP);
    expect(a.cursors).toEqual(['risale', 'khatm', 'jawshan']);
    expect(a.total).toBe(9);
    expect(dailyTarget('risale')).toBe(50);
    expect(dailyTarget('khatm', DEFAULT_SETUP)).toBe(10);
  });

  it('hides what a person turned off and counts only what is left', () => {
    const s = { off: ['jawshan', 'dalail'], perDay: {}, updatedAt: 'x' };
    const a = activeReadings(s);
    expect(a.cursors).toEqual(['risale', 'khatm']);
    expect(a.awrad.map((d) => d.key)).not.toContain('dalail');
    expect(a.total).toBe(7);
  });

  it('uses their pages a day for the target and for "done"', () => {
    const s = { off: [], perDay: { risale: 20 }, updatedAt: 'x' };
    expect(dailyTarget('risale', s)).toBe(20);
    const log: ReadingEntry[] = [{ date: '2026-12-21', key: 'risale', book: 0, from: 10, to: 30 }];
    expect(readingDoneOn(log, 'risale', '2026-12-21', s)).toBe(true);
    expect(readingDoneOn(log, 'risale', '2026-12-21')).toBe(false); // 50 by default
    expect(defOf('jawshan', { off: [], perDay: { jawshan: 5 }, updatedAt: '' }).cadence.kind).toBe('daily'); // only steady readings take pages a day
  });

  it('drops bad saved values and keeps the later edit across devices', () => {
    expect(parseSetup({ off: ['risale', 3], perDay: { risale: -4, khatm: 12, nope: 5 }, updatedAt: 'b' })).toEqual({
      off: ['risale'],
      perDay: { khatm: 12 },
      updatedAt: 'b',
    });
    expect(parseSetup('junk')).toBeUndefined();
    const a = { off: [], perDay: {}, updatedAt: '2026-12-20' };
    const b = { off: ['yasin'], perDay: {}, updatedAt: '2026-12-21' };
    expect(mergeSetup(a, b)).toBe(b);
    expect(mergeSetup(b, a)).toBe(b);
    expect(mergeSetup(undefined, a)).toBe(a);
  });
});

describe('Risale book order and books already read (2026-12-21)', () => {
  const mine = { off: [], perDay: {}, risaleDone: [13, 7], updatedAt: 'x' }; // Mesnevî, İman ve Küfür

  it('skips books marked read when moving to the next book', () => {
    // Lem‘alar (6) is followed by Mesnevî (13), then Emirdağ 1 (5); Mesnevî is read, so 6 → 5.
    expect(fullRisaleOrder(mine)).toEqual(DEFAULT_RISALE_ORDER);
    expect(risaleOrderOf(mine)).not.toContain(13);
    expect(advanceBy('risale', { seg: 6, page: 440 }, 20, risaleOrderOf(mine)).pos).toEqual({ seg: 5, page: 10 });
  });

  it('counts read books in the whole-Risale progress', () => {
    expect(risaleDonePages(mine)).toBe(272 + 268);
    expect(risaleReadSoFar({ seg: 0, page: 238 }, risaleOrderOf(mine)) + risaleDonePages(mine)).toBe(231 + 792 + 384 + 524 + 238 + 272 + 268);
  });

  it('marks and unmarks a book, and moves one up or down', () => {
    expect(toggleBookDone(mine, 13)).toEqual([7]);
    expect(toggleBookDone({ ...mine, risaleDone: undefined }, 13)).toEqual([13]);
    expect(moveBook([3, 1, 2], 1, -1)).toEqual([1, 3, 2]);
    expect(moveBook([3, 1, 2], 0, -1)).toEqual([3, 1, 2]);
  });

  it('only accepts a full order and real book ids from saved data', () => {
    expect(parseSetup({ risaleOrder: [0, 1], risaleDone: [13, 99, 'x'] })).toMatchObject({ risaleDone: [13] });
    expect(parseSetup({ risaleOrder: [0, 1] })!.risaleOrder).toBeUndefined();
    expect(parseSetup({ risaleOrder: [...DEFAULT_RISALE_ORDER].reverse() })!.risaleOrder).toHaveLength(15);
  });
});
