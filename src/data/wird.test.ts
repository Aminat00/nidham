import { hizbRound, hizbDayOf, pagesText, tickedOn, readingDoneOn, HIZB_BOOK, HIZB_DAILY } from './wird';
import { todayPortion, type ReadingEntry } from './ibadah';

describe("Hizbü'l-Hakaik weekly round", () => {
  it('matches the page map table exactly', () => {
    expect(hizbRound()).toEqual([
      [[3, 6], [15, 25], [29, 32], [87, 89]],
      [[90, 111]],
      [[112, 112], [134, 154]],
      [[155, 175]],
      [[176, 196]],
      [[197, 217]],
      [[218, 227], [234, 244]],
    ]);
  });

  it('reads every page of the book exactly once in a week, with the daily pieces', () => {
    const count = (rs: [number, number][]) => rs.reduce((n, [a, b]) => n + b - a + 1, 0);
    const round = hizbRound().reduce((n, day) => n + count(day), 0);
    expect(round).toBe(150);
    expect(round + count(Object.values(HIZB_DAILY))).toBe(HIZB_BOOK[1] - HIZB_BOOK[0] + 1);
  });

  it('starts the round on Monday', () => {
    expect(hizbDayOf('2026-12-07')).toBe(0); // Monday
    expect(hizbDayOf('2026-12-09')).toBe(2); // Wednesday
    expect(hizbDayOf('2026-12-13')).toBe(6); // Sunday
    expect(hizbDayOf('2026-12-14')).toBe(0);
  });

  it('writes page ranges short', () => {
    expect(pagesText([[112, 112], [134, 154]])).toBe('112, 134–154');
  });
});

describe('Risale portion across a book end', () => {
  it('a 50-page portion that crosses a book end continues in the next book', () => {
    const p = todayPortion([], { seg: 0, page: 238 }, '2026-12-21');
    expect(p.start).toEqual({ seg: 0, page: 238 });
    expect(p.end).toEqual({ seg: 6, page: 20 }); // 30 pages left in Kastamonu (268 pp), 20 in Lem‘alar
  });
});

describe('done marks', () => {
  const day = '2026-12-09';
  it('a tick counts only on the day it was ticked', () => {
    const ticks = new Set([`ib_yasin|${day}`]);
    expect(tickedOn(ticks, 'yasin', day)).toBe(true);
    expect(tickedOn(ticks, 'yasin', '2026-12-10')).toBe(false);
    expect(tickedOn(ticks, 'mulk', day)).toBe(false);
  });

  it("a reading is done only when that day's portion is read", () => {
    const e = (key: ReadingEntry['key'], from: number, to: number, date = day): ReadingEntry => ({ date, key, from, to });
    expect(readingDoneOn([e('khatm', 20, 30)], 'khatm', day)).toBe(true);
    expect(readingDoneOn([e('khatm', 20, 29)], 'khatm', day)).toBe(false);
    expect(readingDoneOn([e('khatm', 20, 30, '2026-12-08')], 'khatm', day)).toBe(false);
    expect(readingDoneOn([e('jawshan', 0, 60)], 'jawshan', day)).toBe(false);
    expect(readingDoneOn([e('jawshan', 0, 100)], 'jawshan', day)).toBe(true);
  });
});
