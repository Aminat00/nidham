import { advanceBy, todayPortion, clipTodayAt, fromOldRisaleOrder, isRisaleOrder, risaleReadSoFar, DEFAULT_RISALE_ORDER, RISALE_BOOKS, RISALE_TOTAL, SEED_CURSORS, type ReadingEntry } from './ibadah';

// Her page counts and reading order, 2026-12-21. A position is a page inside a book, so a wrong
// count makes "today p. X to p. Y" roll into the next book at the wrong page.
describe('RISALE_BOOKS page counts', () => {
  const PINNED: [string, number][] = [
    ['İşârât-ül İ‘câz', 231],
    ['Sözler', 792],
    ['Barla Lâhikası', 384],
    ['Mektûbât', 524],
    ['Kastamonu Lâhikası', 268],
    ['Lem‘alar', 450],
    ['Mesnevî-i Nûriye', 272],
    ['Emirdağ Lâhikası 1', 288],
    ['İman ve Küfür Muvazeneleri', 268],
    ['Emirdağ Lâhikası 2', 247],
    ['Âsâ-yı Mûsâ', 256],
    ['Tarihçe-i Hayât', 741],
    ['Şuâlar', 764],
    ['Sikke-i Tasdîk-i Gaybî', 271],
    ['Muhâkemât', 172],
  ];

  it('reads in her order with her page count for every book', () => {
    expect(DEFAULT_RISALE_ORDER.map((i) => [RISALE_BOOKS[i].name, RISALE_BOOKS[i].pages])).toEqual(PINNED);
    expect(isRisaleOrder(DEFAULT_RISALE_ORDER)).toBe(true);
  });

  it('adds up to 5,928 pages', () => {
    expect(RISALE_TOTAL).toBe(5928);
  });

  it('keeps book ids 0–12 where saved positions expect them', () => {
    expect(RISALE_BOOKS[0].name).toBe('Kastamonu Lâhikası');
    expect(RISALE_BOOKS[12].name).toBe('Muhâkemât');
  });
});

// Book 0 = Kastamonu Lâhikası (268 pp), followed in her order by book 6 = Lem‘alar; Muhâkemât (12) is last.
describe('advanceBy', () => {
  it('stays inside a book', () => {
    expect(advanceBy('risale', { seg: 0, page: 200 }, 50)).toEqual({ pos: { seg: 0, page: 250 }, spans: [{ book: 0, from: 200, to: 250 }] });
  });

  it('crosses into the next book of the order', () => {
    expect(advanceBy('risale', { seg: 0, page: 238 }, 50)).toEqual({
      pos: { seg: 6, page: 20 },
      spans: [{ book: 0, from: 238, to: 268 }, { book: 6, from: 0, to: 20 }],
    });
  });

  it('follows a person’s own order', () => {
    expect(advanceBy('risale', { seg: 0, page: 258 }, 20, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]).pos).toEqual({ seg: 1, page: 10 });
  });

  it('lands on the start of the next book when a book ends exactly', () => {
    expect(advanceBy('risale', { seg: 0, page: 218 }, 50)).toEqual({ pos: { seg: 6, page: 0 }, spans: [{ book: 0, from: 218, to: 268 }] });
  });

  it('stops at the end of the last book', () => {
    expect(advanceBy('risale', { seg: 12, page: 150 }, 50)).toEqual({ pos: { seg: 12, page: 172 }, spans: [{ book: 12, from: 150, to: 172 }] });
  });

  it('reads nothing for zero or negative pages', () => {
    expect(advanceBy('risale', { seg: 0, page: 200 }, 0)).toEqual({ pos: { seg: 0, page: 200 }, spans: [] });
    expect(advanceBy('risale', { seg: 0, page: 200 }, -3)).toEqual({ pos: { seg: 0, page: 200 }, spans: [] });
  });

  it('caps a single-segment reading at its end', () => {
    expect(advanceBy('khatm', { seg: 0, page: 600 }, 10)).toEqual({ pos: { seg: 0, page: 604 }, spans: [{ from: 600, to: 604 }] });
  });

  it('starts the next round of a cycle reading', () => {
    expect(advanceBy('hizb', { seg: 0, page: 170 }, 10)).toEqual({ pos: { seg: 0, page: 0 }, spans: [{ from: 170, to: 173 }] });
  });
});

describe('risaleReadSoFar', () => {
  it('counts every book before the current one in the order, plus the page', () => {
    // İşârât 231 + Sözler 792 + Barla 384 + Mektûbât 524 before Kastamonu
    expect(risaleReadSoFar({ seg: 0, page: 238 })).toBe(231 + 792 + 384 + 524 + 238);
    expect(risaleReadSoFar({ seg: 3, page: 0 })).toBe(0);
  });
});

describe('todayPortion', () => {
  const today = '2026-12-08';

  it('starts at the current position when nothing is read today', () => {
    expect(todayPortion([], { seg: 0, page: 200 }, today)).toEqual({ start: { seg: 0, page: 200 }, end: { seg: 0, page: 250 }, read: 0, target: 50 });
  });

  it('keeps the day fixed after some pages are logged', () => {
    const log: ReadingEntry[] = [{ date: today, key: 'risale', book: 0, from: 200, to: 230 }];
    expect(todayPortion(log, { seg: 0, page: 230 }, today)).toEqual({ start: { seg: 0, page: 200 }, end: { seg: 0, page: 250 }, read: 30, target: 50 });
  });

  it('counts a day that crossed into the next book', () => {
    const log: ReadingEntry[] = [
      { date: today, key: 'risale', book: 6, from: 0, to: 10 },
      { date: today, key: 'risale', book: 0, from: 254, to: 268 },
    ];
    expect(todayPortion(log, { seg: 6, page: 10 }, today)).toEqual({ start: { seg: 0, page: 254 }, end: { seg: 6, page: 36 }, read: 24, target: 50 });
  });

  it('ignores other days and other readings', () => {
    const log: ReadingEntry[] = [
      { date: '2026-12-07', key: 'risale', book: 0, from: 150, to: 200 },
      { date: today, key: 'khatm', from: 10, to: 16 },
    ];
    expect(todayPortion(log, { seg: 0, page: 200 }, today)).toEqual({ start: { seg: 0, page: 200 }, end: { seg: 0, page: 250 }, read: 0, target: 50 });
  });
});

describe('fromOldRisaleOrder', () => {
  it('moves an old-order spot to the same book in her plan', () => {
    // old 4 = Kastamonu Lâhikası, old 3 = Mektûbât
    expect(fromOldRisaleOrder({ seg: 4, page: 150 }, []).pos).toEqual({ seg: 0, page: 150 });
    expect(fromOldRisaleOrder({ seg: 3, page: 10 }, []).pos).toEqual({ seg: 4, page: 10 });
  });

  it('uses the new seed for a spot she never set, and keeps Mesnevî (back since 2026-12-21)', () => {
    expect(fromOldRisaleOrder({ seg: 14, page: 120 }, []).pos).toEqual(SEED_CURSORS.risale);
    expect(fromOldRisaleOrder({ seg: 6, page: 10 }, []).pos).toEqual({ seg: 13, page: 10 }); // Mesnevî
  });

  it('renumbers risale log entries and keeps every page', () => {
    const log: ReadingEntry[] = [
      { date: '2026-11-20', key: 'risale', book: 4, from: 100, to: 120 },
      { date: '2026-11-19', key: 'risale', book: 10, from: 0, to: 20 },
      { date: '2026-11-19', key: 'khatm', from: 10, to: 20 },
    ];
    expect(fromOldRisaleOrder({ seg: 4, page: 120 }, log).log).toEqual([
      { date: '2026-11-20', key: 'risale', book: 0, from: 100, to: 120 },
      { date: '2026-11-19', key: 'risale', book: 14, from: 0, to: 20 },
      { date: '2026-11-19', key: 'khatm', from: 10, to: 20 },
    ]);
  });
});

describe('clipTodayAt', () => {
  const today = '2026-12-09';
  const e = (book: number, from: number, to: number, date = today): ReadingEntry => ({ date, key: 'risale', book, from, to });

  it('cuts today back to the new position (a test save of 50 pages, then moved back)', () => {
    expect(clipTodayAt([e(0, 181, 231)], { seg: 0, page: 181 }, today)).toEqual([]);
    expect(clipTodayAt([e(0, 181, 231)], { seg: 0, page: 190 }, today)).toEqual([e(0, 181, 190)]);
  });

  it('keeps earlier books, other days, other readings, and moves forward untouched', () => {
    const other: ReadingEntry = { date: today, key: 'khatm', from: 1, to: 5 };
    const log = [e(1, 1, 10), e(0, 250, 268), e(0, 100, 150, '2026-12-08'), other];
    expect(clipTodayAt(log, { seg: 1, page: 4 }, today)).toEqual([e(1, 1, 4), e(0, 250, 268), e(0, 100, 150, '2026-12-08'), other]);
    expect(clipTodayAt(log, { seg: 0, page: 260 }, today)).toEqual([e(0, 250, 260), e(0, 100, 150, '2026-12-08'), other]);
    expect(clipTodayAt([e(0, 181, 200)], { seg: 2, page: 5 }, today)).toEqual([e(0, 181, 200)]);
  });

  it("cuts the Qur'an too when its position moves back", () => {
    const q: ReadingEntry = { date: today, key: 'khatm', from: 20, to: 30 };
    expect(clipTodayAt([q], { seg: 0, page: 25 }, today, 'khatm')).toEqual([{ ...q, to: 25 }]);
  });
});
