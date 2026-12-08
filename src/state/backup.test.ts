import { makeBackup, parseBackup, backupCounts } from './backup';
import type { PersistedState } from './persistence';

const full: PersistedState = {
  overrides: { p_fajr: { status: 'done', day: '2026-12-08' }, t_seed: { status: 'pending', day: null } },
  captures: [
    { id: 'c1', title: 'Call the bank', category: 'task', day: '2026-12-08', window: 'anytime', sortTime: '10:00', urgency: 'soon', energy: 'admin', status: 'pending' },
  ],
  feedIds: ['c1'],
  deletedIds: ['t_old'],
  completions: ['p_fajr|2026-12-08', 'ib_risale|2026-12-08', 'ib_jawshan|2026-12-07'],
  ibadahCursors: { risale: { seg: 4, page: 230 } },
  readingLog: [
    { date: '2026-12-08', key: 'risale', book: 4, from: 200, to: 230 },
    { date: '2026-12-07', key: 'khatm', from: 10, to: 16 },
  ],
  focusSessions: [
    { id: 's1', itemId: 'ib_risale', startedAt: '2026-12-08T05:00:00.000Z', stoppedAt: '2026-12-08T05:54:00.000Z', focusedMin: 54, pages: 30, outcome: 'abandoned', pausedMs: 0, interruptions: 0, window: 'fajr', day: '2026-12-08' },
  ],
};

describe('backup', () => {
  it('re-imports with the same item, tick, reading-log and session counts', () => {
    const json = JSON.stringify(makeBackup(full, '2026-12-08T06:00:00.000Z'));
    const back = parseBackup(json);
    expect(backupCounts(back)).toEqual({ items: 3, ticks: 3, readings: 2, sessions: 1 });
    expect(back).toEqual(full);
  });

  it('accepts saved data from before the optional fields existed', () => {
    const old: PersistedState = { overrides: {}, captures: [], feedIds: [] };
    const back = parseBackup(makeBackup(old, '2026-12-08T06:00:00.000Z'));
    expect(back).toEqual(old);
    expect(backupCounts(back)).toEqual({ items: 0, ticks: 0, readings: 0, sessions: 0 });
  });

  it.each([
    ['not json', 'not json'],
    ['an empty object', '{}'],
    ['another format', JSON.stringify({ format: 'other', version: 1, createdAt: 'x', state: full })],
    ['a newer version', JSON.stringify({ format: 'nidham-backup', version: 2, createdAt: 'x', state: full })],
    ['captures that are not a list', JSON.stringify({ format: 'nidham-backup', version: 1, createdAt: 'x', state: { ...full, captures: 'x' } })],
    ['a reading log that is not a list', JSON.stringify({ format: 'nidham-backup', version: 1, createdAt: 'x', state: { ...full, readingLog: {} } })],
  ])('rejects %s', (_name, raw) => {
    expect(() => parseBackup(raw)).toThrow();
  });
});
