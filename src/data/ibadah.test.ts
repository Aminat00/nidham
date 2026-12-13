import { advanceBy, todayPortion, clipTodayAt, fromOldRisaleOrder, RISALE_BOOKS, RISALE_TOTAL, SEED_CURSORS, type ReadingEntry } from './ibadah';

// Each book's last numbered page in the risaleoku.com reader, read 2026-12-09 (see
// docs/reference/risale-page-counts.md). A position is a page inside a book, so a wrong count makes
// "today p. X to p. Y" roll into the next book at the wrong page. Do not change a number without
// re-reading the reader.
describe('RISALE_BOOKS page counts', () => {
  const PINNED: [string, number][] = [
    ['Kastamonu Lâhikası', 254],
    ['Sözler', 862],
    ['Barla Lâhikası', 397],
    ['İşârât-ül İ‘câz', 324],
    ['Mektûbât', 575],
    ['Emirdağ Lâhikası 1', 302],
    ['Lem‘alar', 498],
    ['İman ve Küfür Muvazeneleri', 208],
    ['Şuâlar', 653],
    ['Emirdağ Lâhikası 2', 257],
    ['Tarihçe-i Hayât', 719],
    ['Sikke-i Tasdîk-i Gaybî', 269],
    ['Muhâkemât', 143],
  ];

  it('keeps the plan order and the page count of every book', () => {
    expect(RISALE_BOOKS.map((b) => [b.name, b.pages])).toEqual(PINNED);
  });

  it('adds up to 5,461 pages', () => {
    expect(RISALE_TOTAL).toBe(5461);
  });
});

// Book 0 = Kastamonu Lâhikası (254 pp), book 1 = Sözler, book 12 = Muhâkemât (143 pp, the last).
describe('advanceBy', () => {
  it('stays inside a book', () => {
    expect(RISALE_BOOKS[0].pages).toBe(254);
    expect(RISALE_BOOKS[12].name).toBe('Muhâkemât');
    expect(advanceBy('risale', { seg: 0, page: 200 }, 50)).toEqual({ pos: { seg: 0, page: 250 }, spans: [{ book: 0, from: 200, to: 250 }] });
  });

  it('crosses into the next book', () => {
    expect(advanceBy('risale', { seg: 0, page: 240 }, 50)).toEqual({
      pos: { seg: 1, page: 36 },
      spans: [{ book: 0, from: 240, to: 254 }, { book: 1, from: 0, to: 36 }],
    });
  });

  it('lands on the start of the next book when a book ends exactly', () => {
    expect(advanceBy('risale', { seg: 0, page: 204 }, 50)).toEqual({ pos: { seg: 1, page: 0 }, spans: [{ book: 0, from: 204, to: 254 }] });
  });

  it('stops at the end of the last book', () => {
    expect(advanceBy('risale', { seg: 12, page: 100 }, 50)).toEqual({ pos: { seg: 12, page: 143 }, spans: [{ book: 12, from: 100, to: 143 }] });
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
      { date: today, key: 'risale', book: 1, from: 0, to: 10 },
      { date: today, key: 'risale', book: 0, from: 240, to: 254 },
    ];
    expect(todayPortion(log, { seg: 1, page: 10 }, today)).toEqual({ start: { seg: 0, page: 240 }, end: { seg: 1, page: 36 }, read: 24, target: 50 });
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

  it('uses the new seed for a spot she never set, or a book that left the plan', () => {
    expect(fromOldRisaleOrder({ seg: 14, page: 120 }, []).pos).toEqual(SEED_CURSORS.risale);
    expect(fromOldRisaleOrder({ seg: 6, page: 10 }, []).pos).toEqual(SEED_CURSORS.risale); // Mesnevî
  });

  it('renumbers risale log entries and keeps every page', () => {
    const log: ReadingEntry[] = [
      { date: '2026-11-20', key: 'risale', book: 4, from: 100, to: 120 },
      { date: '2026-11-19', key: 'risale', book: 10, from: 0, to: 20 },
      { date: '2026-11-19', key: 'khatm', from: 10, to: 20 },
    ];
    expect(fromOldRisaleOrder({ seg: 4, page: 120 }, log).log).toEqual([
      { date: '2026-11-20', key: 'risale', book: 0, from: 100, to: 120 },
      { date: '2026-11-19', key: 'risale', from: 0, to: 20 },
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
