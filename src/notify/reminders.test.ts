import { remindersFor, LEAD_MIN } from './reminders';

const times = { fajr: '05:10', dhuhr: '11:52', asr: '14:58', maghrib: '17:35', isha: '19:05' };
const day = '2026-11-15';
const local = (h: number, m: number) => new Date(2026, 10, 15, h, m);

describe('remindersFor', () => {
  it('fires 15 minutes before each of the five prayers', () => {
    const r = remindersFor(day, times, local(0, 0));
    expect(LEAD_MIN).toBe(15);
    expect(r.map((x) => x.prayer)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(r.map((x) => [x.at.getHours(), x.at.getMinutes()])).toEqual([
      [4, 55],
      [11, 37],
      [14, 43],
      [17, 20],
      [18, 50],
    ]);
    expect(r[2].time).toBe('14:58'); // the text shows the prayer time, not the reminder time
  });

  it('drops reminders whose moment has already passed', () => {
    // 14:43 is the Asr reminder itself: at that minute it is no longer ahead of now.
    expect(remindersFor(day, times, local(14, 43)).map((x) => x.prayer)).toEqual(['maghrib', 'isha']);
    expect(remindersFor(day, times, local(14, 42)).map((x) => x.prayer)).toEqual(['asr', 'maghrib', 'isha']);
    expect(remindersFor(day, times, local(23, 0))).toEqual([]);
  });

  it('keeps a reminder on the previous evening when the lead crosses midnight', () => {
    const [r] = remindersFor(day, { ...times, fajr: '00:05' }, new Date(2026, 10, 14, 12, 0));
    expect([r.at.getDate(), r.at.getHours(), r.at.getMinutes()]).toEqual([14, 23, 50]);
  });

  it('skips a prayer with a missing or unreadable time instead of scheduling nonsense', () => {
    const broken = { ...times, asr: '', isha: 'soon' };
    expect(remindersFor(day, broken, local(0, 0)).map((x) => x.prayer)).toEqual(['fajr', 'dhuhr', 'maghrib']);
  });

  it('honours a different lead', () => {
    const [r] = remindersFor(day, times, local(0, 0), 30);
    expect([r.at.getHours(), r.at.getMinutes()]).toEqual([4, 40]);
  });
});
