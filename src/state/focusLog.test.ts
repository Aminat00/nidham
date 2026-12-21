import { startSession, stopSession, elapsedMin, runningSession, minutesPerPage, minutesOn } from './focusLog';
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

describe('any item can be timed (2026-12-09)', () => {
  it('a session past its estimate is saved in full', () => {
    const s = startSession('task-1', at('05:00'), 'fajr', '2026-12-09', 10);
    expect(stopSession(s, at('05:40'), null, 'completed').focusedMin).toBe(40);
  });

  it('a session stopped before the end is saved as a lower bound', () => {
    const s = startSession('ib_yasin', at('05:00'), 'fajr', '2026-12-09', null);
    const stopped = stopSession(s, at('05:07'), null, 'abandoned');
    expect(stopped.outcome).toBe('abandoned');
    expect(stopped.focusedMin).toBe(7);
  });

  it('adds up minutes per item, per day or in all, finished sessions only', () => {
    const a = stopSession(startSession('task-1', at('05:00'), 'fajr', '2026-12-09', null), at('05:20'), null, 'abandoned');
    const b = stopSession(startSession('task-1', at('06:00'), 'fajr', '2026-12-10', null), at('06:15'), null, 'completed');
    const running = startSession('task-1', at('07:00'), 'fajr', '2026-12-10', null);
    const other = stopSession(startSession('ib_yasin', at('05:00'), 'fajr', '2026-12-09', null), at('05:09'), null, 'completed');
    const list = [running, b, a, other];
    expect(minutesOn(list, 'task-1')).toBe(35);
    expect(minutesOn(list, 'task-1', '2026-12-10')).toBe(15);
    expect(minutesOn(list, 'ib_yasin', '2026-12-09')).toBe(9);
  });
});

describe('time log (2026-12-21)', () => {
  const { cleanNote, dayLog } = require('./focusLog');
  it('cleans a note to one trimmed line, empty is null', () => {
    expect(cleanNote('  PR review\n #123 ')).toBe('PR review #123');
    expect(cleanNote('   ')).toBeNull();
    expect(cleanNote(undefined)).toBeNull();
    expect(cleanNote('x'.repeat(300))).toHaveLength(200);
  });
  it("lists only the day's finished sessions, oldest first", () => {
    const s = (id: string, day: string, startedAt: string, stoppedAt: string | null, focusedMin: number | null) =>
      ({ id, itemId: 'rh_lg-work', day, startedAt, stoppedAt, focusedMin, pausedMs: 0, interruptions: 0, window: 'anytime' });
    const list = [
      s('b', '2026-12-21', '2026-12-21T09:00:00Z', '2026-12-21T10:00:00Z', 60),
      s('a', '2026-12-21', '2026-12-21T06:00:00Z', '2026-12-21T07:00:00Z', 60),
      s('running', '2026-12-21', '2026-12-21T11:00:00Z', null, null),
      s('other-day', '2026-12-20', '2026-12-20T06:00:00Z', '2026-12-20T07:00:00Z', 60),
    ];
    expect(dayLog(list, '2026-12-21').map((x: { id: string }) => x.id)).toEqual(['a', 'b']);
  });
});
