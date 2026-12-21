import { blockMinutes, dueOn, mergeRhythms, parseRhythms, rhythmKey, rhythmsOn, seedRhythms, weekOf, type Rhythm } from './rhythms';
import { mergeDayState, parseDayState } from './dayState';
import { addDays, weekdayIndex } from '../utils/dates';

// The test week: Saturday 12 Dec 2026 (her care day) to Friday 18 Dec.
const SAT = '2026-12-12';
const day = (n: number) => addDays(SAT, n);
const ids = (rhythms: Rhythm[], log: Set<string>, date: string) => rhythmsOn(rhythms, log, date).map((d) => d.rhythm.id);
const one = (rhythms: Rhythm[], id: string) => rhythms.filter((r) => r.id === id);

describe('rhythms', () => {
  const seed = seedRhythms(SAT);

  test('the test week starts on a Saturday', () => {
    expect(weekdayIndex(SAT)).toBe(6);
  });

  test('her seed list shows on the right days when she does each one on its day', () => {
    const log = new Set<string>();
    const week: Record<string, string[]> = {};
    for (let n = 0; n < 15; n++) {
      const d = day(n);
      week[d] = ids(seed, log, d);
      for (const id of week[d]) log.add(rhythmKey(id, d)); // she does everything that shows
    }
    expect(week).toEqual({
      '2026-12-12': ['laundry-wash', 'laundry-bring', 'nails', 'shoes'], // Sat: care day
      '2026-12-13': ['suhba-sun'], // Sun: clothes for the evening suhba
      '2026-12-14': [],
      '2026-12-15': [],
      '2026-12-16': ['suhba-thu'], // Wed: clothes and shoes for Thursday suhba
      '2026-12-17': ['nap-friday', 'work-wrap'], // Thu: before Friday night
      '2026-12-18': [],
      '2026-12-19': ['laundry-wash', 'laundry-bring', 'nails'], // Sat again; shoes are 14 days
      '2026-12-20': ['suhba-sun'],
      '2026-12-21': [],
      '2026-12-22': [],
      '2026-12-23': ['suhba-thu'],
      '2026-12-24': ['nap-friday', 'work-wrap'],
      '2026-12-25': [],
      '2026-12-26': ['laundry-wash', 'laundry-bring', 'nails', 'shoes'],
    });
  });

  test('each seed rhythm sits in its prayer window', () => {
    const win = Object.fromEntries(seed.map((r) => [r.id, r.window]));
    expect(win).toEqual({
      'laundry-wash': 'dhuhr',
      'laundry-bring': 'asr',
      nails: 'anytime',
      shoes: 'anytime',
      'suhba-sun': 'dhuhr',
      'suhba-thu': 'asr',
      'nap-friday': 'dhuhr',
      'work-wrap': 'dhuhr',
    });
  });

  test('a cycle comes back 7 days after the day it was actually done, not the planned day', () => {
    const nails = one(seed, 'nails'); // due Sat 12
    const log = new Set([rhythmKey('nails', day(2))]); // done late, on Monday 14
    expect(rhythmsOn(nails, log, day(1))).toEqual([{ rhythm: nails[0], due: SAT, overdue: true, done: false }]);
    expect(rhythmsOn(nails, log, day(2))).toEqual([{ rhythm: nails[0], due: SAT, overdue: false, done: true }]);
    for (let n = 3; n < 9; n++) expect(ids(nails, log, day(n))).toEqual([]); // not on Sat 19
    expect(rhythmsOn(nails, log, day(9))).toEqual([{ rhythm: nails[0], due: '2026-12-21', overdue: false, done: false }]);
  });

  test('every 14 days on a Saturday: done on its Saturday, back two Saturdays later', () => {
    const shoes = one(seed, 'shoes');
    expect(dueOn(shoes[0], new Set(), SAT)).toBe(SAT);
    expect(dueOn(shoes[0], new Set([rhythmKey('shoes', SAT)]), day(14))).toBe('2026-12-26');
    // Done a day late (Sunday): 14 days is Sunday 27, so it waits for the Saturday after.
    expect(dueOn(shoes[0], new Set([rhythmKey('shoes', day(1))]), '2027-01-02')).toBe('2027-01-02');
    expect(dueOn(shoes[0], new Set([rhythmKey('shoes', day(1))]), '2027-01-01')).toBeNull();
  });

  test('a missed item stays on Today, marked overdue, until it is done', () => {
    const prep = one(seed, 'suhba-thu'); // due Wed 16
    const log = new Set<string>();
    for (const n of [5, 6, 7, 8, 9, 10]) {
      expect(rhythmsOn(prep, log, day(n))).toEqual([{ rhythm: prep[0], due: day(4), overdue: true, done: false }]);
    }
    log.add(rhythmKey('suhba-thu', day(6))); // done on Friday 18
    expect(rhythmsOn(prep, log, day(6))).toEqual([{ rhythm: prep[0], due: day(4), overdue: false, done: true }]);
    expect(ids(prep, log, day(7))).toEqual([]);
    expect(ids(prep, log, day(10))).toEqual([]);
    expect(ids(prep, log, day(11))).toEqual(['suhba-thu']); // next Wednesday
  });

  test('a weekly item is replaced by its next occurrence, never stacked', () => {
    const prep = one(seed, 'suhba-thu');
    const nextWed = rhythmsOn(prep, new Set(), day(11)); // Wed 23, Wed 16 never done
    expect(nextWed).toEqual([{ rhythm: prep[0], due: day(11), overdue: false, done: false }]);
  });

  test('nothing is due before the day it was added', () => {
    const fromThu = seedRhythms(day(5)); // added on Thursday 17
    expect(ids(fromThu, new Set(), day(5))).toEqual(['nails', 'nap-friday', 'work-wrap']); // Wed 16's prep is not owed
    expect(ids(fromThu, new Set(), day(6))).toEqual(['nails', 'nap-friday', 'work-wrap']); // missed, so still there
    expect(dueOn(one(fromThu, 'shoes')[0], new Set(), day(6))).toBeNull(); // first Saturday is the 19th
  });

  test('a removed rhythm never shows', () => {
    expect(ids([{ ...seed[0], deleted: true }], new Set(), SAT)).toEqual([]);
  });
});

describe('rhythms across devices', () => {
  const seed = seedRhythms(SAT);

  test('the later edit wins, a removal is an edit, and new ones from either side are kept', () => {
    const phone = [{ ...seed[0], title: 'Wash clothes', updatedAt: '2026-12-13T10:00:00Z' }, seed[1], seed[2]];
    const web = [seed[0], { ...seed[1], deleted: true, updatedAt: '2026-12-13T11:00:00Z' }, seed[2], { ...seed[3], id: 'new', updatedAt: '2026-12-13T12:00:00Z' }];
    const merged = mergeRhythms(phone, web)!;
    expect(merged.map((r) => [r.id, r.title, !!r.deleted])).toEqual([
      ['laundry-wash', 'Wash clothes', false],
      ['laundry-bring', 'Bring clothes from the laundry', true],
      ['nails', 'Clip nails', false],
      ['new', 'Wash shoes', false],
    ]);
    expect(mergeRhythms(web, phone)!.find((r) => r.id === 'laundry-wash')!.title).toBe('Wash clothes');
  });

  test('a fresh device seed never overrides her edits in the cloud', () => {
    const cloud = [{ ...seed[2], rule: { kind: 'every' as const, days: 10 }, updatedAt: '2026-12-12T09:00:00Z' }];
    expect(mergeRhythms(seedRhythms('2026-12-20'), cloud)!.find((r) => r.id === 'nails')!.rule).toEqual({ kind: 'every', days: 10 });
  });

  test('a list missing on one side means never seeded there', () => {
    expect(mergeRhythms(undefined, seed)).toBe(seed);
    expect(mergeRhythms(seed, undefined)).toBe(seed);
    expect(mergeRhythms(undefined, undefined)).toBeUndefined();
    expect(mergeRhythms([], seed)).toEqual(seed); // she removed nothing; an empty list is still a list
  });

  test('a cloud row is read defensively', () => {
    expect(parseRhythms(undefined)).toBeUndefined();
    expect(parseRhythms([seed[0], { id: 'x' }, { ...seed[1], rule: { kind: 'every', days: 0 } }, { ...seed[2], window: 'noon' }])).toEqual([seed[0]]);
  });

  test('the list travels with the day state', () => {
    const local = { completions: [rhythmKey('nails', SAT)], ibadahCursors: {}, readingLog: [], rhythms: seed };
    const remote = parseDayState(JSON.parse(JSON.stringify({ completions: [], ibadahCursors: {}, readingLog: [], rhythms: [seed[0]] })));
    expect(remote.rhythms).toEqual([seed[0]]);
    const merged = mergeDayState(local, remote);
    expect(merged.rhythms).toEqual(seed);
    expect(merged.completions).toEqual([rhythmKey('nails', SAT)]);
    expect(parseDayState({ completions: [] }).rhythms).toBeUndefined(); // an old app's row
  });
});

describe('work blocks (90-day plan, 2026-12-21)', () => {
  it('counts plan weeks from the start day', () => {
    expect(weekOf('2026-12-16', '2026-12-15')).toBeNull();
    expect(weekOf('2026-12-16', '2026-12-16')).toBe(1);
    expect(weekOf('2026-12-16', '2026-12-22')).toBe(1);
    expect(weekOf('2026-12-16', '2026-12-23')).toBe(2);
    expect(weekOf('2026-12-16', '2027-03-15')).toBe(13);
  });
  it('knows a block length from its hours', () => {
    expect(blockMinutes({ start: '07:00', end: '09:00' })).toBe(120);
    expect(blockMinutes({ start: '09:00', end: '15:00' })).toBe(360);
    expect(blockMinutes({})).toBeNull();
  });
  it('keeps valid hours and a plan start, drops bad ones', () => {
    const base = { id: 'ua', title: 'Ummah Accelerator', area: 'project', window: 'morning', rule: { kind: 'weekdays', days: [6, 0, 1, 2, 3, 4] }, since: '2026-12-21', updatedAt: '' };
    const [good, bad] = parseRhythms([{ ...base, start: '07:00', end: '09:00', weekFrom: '2026-12-16' }, { ...base, id: 'x', start: '7am', end: '09:00', weekFrom: 'soon' }])!;
    expect(good).toMatchObject({ start: '07:00', end: '09:00', weekFrom: '2026-12-16' });
    expect(bad.start).toBeUndefined();
    expect(bad.weekFrom).toBeUndefined();
  });
});
