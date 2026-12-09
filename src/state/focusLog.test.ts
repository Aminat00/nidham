import { startSession, stopSession, elapsedMin, runningSession, minutesPerPage } from './focusLog';
import type { FocusSession } from '../types/focus';

const at = (hhmm: string, day = '2026-12-08') => `${day}T${hhmm}:00+03:00`;
const s0 = startSession('ib_risale', at('05:10'), 'fajr', '2026-12-08', 90);

describe('focus log', () => {
  it('starts a running session', () => {
    expect(s0).toMatchObject({ itemId: 'ib_risale', startedAt: at('05:10'), stoppedAt: null, estimateAtStart: 90, pausedMs: 0, interruptions: 0, window: 'fajr', day: '2026-12-08' });
    expect(runningSession([s0])).toBe(s0);
  });

  it('computes elapsed from the start time', () => {
    expect(elapsedMin(s0, at('05:35'))).toBe(25);
  });

  it('stops with focused minutes and pages', () => {
    const s = stopSession(s0, at('05:35'), 18, 'abandoned');
    expect(s).toMatchObject({ stoppedAt: at('05:35'), focusedMin: 25, pages: 18, outcome: 'abandoned' });
    expect(runningSession([s])).toBeUndefined();
  });

  it('drops the minutes when the clock went backwards', () => {
    expect(stopSession(s0, at('05:00'), 10, 'abandoned').focusedMin).toBeNull();
  });

  it('drops the minutes when the timer ran over 12 hours, but keeps the pages', () => {
    const s = stopSession(s0, at('18:20'), 12, 'abandoned');
    expect(s.focusedMin).toBeNull();
    expect(s.pages).toBe(12);
  });
});

describe('minutesPerPage', () => {
  const done = (min: number | null, pages: number | null, itemId = 'ib_risale'): FocusSession => ({
    ...s0, id: `${itemId}-${min}-${pages}`, itemId, stoppedAt: at('06:00'), focusedMin: min, pages, outcome: 'completed',
  });

  it('divides all finished minutes by all pages', () => {
    expect(minutesPerPage([done(60, 30), done(30, 20)], 'ib_risale')).toBeCloseTo(1.8);
  });

  it('ignores running sessions, missing minutes, zero pages and other readings', () => {
    expect(minutesPerPage([done(60, 30), s0, done(null, 40), done(15, 0), done(10, 50, 'ib_khatm')], 'ib_risale')).toBe(2);
  });

  it('skips a zero-minute session', () => {
    expect(minutesPerPage([done(0, 50)], 'ib_risale')).toBeNull();
    expect(minutesPerPage([done(0, 50), done(40, 20)], 'ib_risale')).toBe(2);
  });

  it('skips a session faster than anyone reads (a test tap logging 50 pages in a minute)', () => {
    expect(minutesPerPage([done(1, 50)], 'ib_risale')).toBeNull();
    expect(minutesPerPage([done(1, 50), done(40, 20)], 'ib_risale')).toBe(2);
  });

  it('knows nothing until a session with pages is finished', () => {
    expect(minutesPerPage([s0], 'ib_risale')).toBeNull();
  });
});
