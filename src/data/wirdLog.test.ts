import { applyLog, undoLog, logPages, type WirdState } from './wirdLog';
import { RISALE_BOOKS, SEED_CURSORS } from './ibadah';
import { readOn } from './wird';
import { startSession, stopSession } from '../state/focusLog';

const today = '2026-12-09';
const now = '2026-12-09T08:00:00+03:00';

/** A morning already under way: 9 pages of Risale on the timer, Mülk ticked, Fajr prayed. */
function morning(): WirdState {
  const timer = stopSession(startSession('ib_risale', '2026-12-09T06:00:00+03:00', 'morning', today, 10), '2026-12-09T06:20:00+03:00', 9, 'abandoned');
  return {
    cursors: { ...SEED_CURSORS, risale: { seg: 0, page: 190 }, khatm: { seg: 0, page: 40 } },
    readingLog: [
      { date: today, key: 'risale', book: 0, from: 181, to: 190 },
      { date: '2026-12-08', key: 'risale', book: 0, from: 131, to: 181 },
    ],
    completions: new Set(['ib_mulk|2026-12-09', 'ib_risale|2026-12-09', 'p_fajr|2026-12-09']),
    focusSessions: [timer],
  };
}

describe('applyLog: "Risale 30 pages in 25 minutes, Yasin done, Cevşen 40, Mülk"', () => {
  const before = morning();
  const { state, receipt } = applyLog(before, [
    { key: 'risale', amount: 30, minutes: 25 },
    { key: 'yasin' },
    { key: 'jawshan', amount: 40 },
    { key: 'mulk' },
  ], today, now, 'morning');

  it('writes pages, parts and ticks into the same log the Ibadah tab reads', () => {
    expect(state.cursors.risale).toEqual({ seg: 0, page: 220 });
    expect(readOn(state.readingLog, 'risale', today)).toBe(39);
    expect(readOn(state.readingLog, 'jawshan', today)).toBe(40);
    expect(state.completions.has('ib_yasin|2026-12-09')).toBe(true);
    expect(state.completions.has('ib_jawshan|2026-12-09')).toBe(true);
  });
  it('turns the minutes into one finished timer session', () => {
    expect(state.focusSessions).toHaveLength(2);
    expect(state.focusSessions[0]).toMatchObject({ itemId: 'ib_risale', focusedMin: 25, pages: 30, outcome: 'abandoned', stoppedAt: now });
  });
  it('says exactly what was logged', () => {
    expect(receipt.lines).toEqual([
      { key: 'risale', amount: 30, minutes: 25 }, { key: 'yasin' }, { key: 'jawshan', amount: 40 }, { key: 'mulk' },
    ]);
    expect(receipt.ticks).toEqual(['ib_yasin|2026-12-09']); // Mülk was ticked before
  });
  it('Undo puts every reading, tick and session back as it was', () => {
    expect(undoLog(state, receipt)).toEqual(before);
  });
  it('Undo twice takes nothing more', () => {
    const once = undoLog(state, receipt);
    expect(undoLog(once, receipt)).toEqual(before);
  });
});

describe('applyLog edge cases', () => {
  it('Risale runs into the next book, and Undo brings it back', () => {
    const last = RISALE_BOOKS[0].pages;
    const before: WirdState = { ...morning(), cursors: { ...SEED_CURSORS, risale: { seg: 0, page: last - 8 } }, readingLog: [], completions: new Set() };
    const { state, receipt } = applyLog(before, [{ key: 'risale', amount: 30 }], today, now, 'morning');
    expect(state.cursors.risale).toEqual({ seg: 1, page: 22 });
    expect(state.readingLog).toHaveLength(2);
    expect(undoLog(state, receipt)).toEqual(before);
  });
  it('a reading said "done" logs the rest of today\'s portion', () => {
    const { state, receipt } = applyLog(morning(), [{ key: 'risale' }, { key: 'jawshan' }, { key: 'khatm' }], today, now, 'morning');
    expect(readOn(state.readingLog, 'risale', today)).toBe(50);
    expect(readOn(state.readingLog, 'jawshan', today)).toBe(100);
    expect(receipt.lines).toEqual([{ key: 'risale', amount: 41 }, { key: 'jawshan', amount: 100 }, { key: 'khatm', amount: 10 }]);
  });
  it('the same reading twice in one sentence adds up and undoes', () => {
    const before = morning();
    const { state, receipt } = applyLog(before, [{ key: 'khatm', amount: 4 }, { key: 'khatm', amount: 6, minutes: 12 }], today, now, 'morning');
    expect(state.cursors.khatm).toEqual({ seg: 0, page: 50 });
    expect(undoLog(state, receipt)).toEqual(before);
  });
  it('Undo leaves pages read after the log alone, and still takes back its ticks', () => {
    const { state, receipt } = applyLog(morning(), [{ key: 'risale', amount: 10 }, { key: 'yasin' }], today, now, 'morning');
    const later = logPages(state.cursors, state.readingLog, 'risale', 5, today)!;
    const after = undoLog({ ...state, cursors: { ...state.cursors, risale: later.pos }, readingLog: later.log }, receipt);
    expect(after.cursors.risale).toEqual({ seg: 0, page: 205 });
    expect(after.completions.has('ib_yasin|2026-12-09')).toBe(false);
  });
});
