import { activePrayerAt } from './prayers';

// Riyadh-like winter day.
const times = { fajr: '05:15', dhuhr: '11:50', asr: '14:55', maghrib: '17:15', isha: '18:45' };
const at = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

describe('activePrayerAt', () => {
  it('is Tahajjud from the last third of the night until Fajr', () => {
    expect(activePrayerAt(times, '03:10', at('05:00'))).toEqual({ mode: 'now', key: 'tahajjud' });
    expect(activePrayerAt(times, '03:10', at('03:10'))).toEqual({ mode: 'now', key: 'tahajjud' });
  });

  it('is still ʿIshāʾ before the last third, on either side of midnight', () => {
    expect(activePrayerAt(times, '03:10', at('23:30'))).toEqual({ mode: 'now', key: 'isha' });
    expect(activePrayerAt(times, '03:10', at('01:00'))).toEqual({ mode: 'now', key: 'isha' });
  });

  it('is Fajr at Fajr, then points to Dhuhr after 40 minutes', () => {
    expect(activePrayerAt(times, '03:10', at('05:20'))).toEqual({ mode: 'now', key: 'fajr' });
    expect(activePrayerAt(times, '03:10', at('06:30'))).toEqual({ mode: 'next', key: 'dhuhr' });
  });

  it('falls back to the old night wrap with no Tahajjud time', () => {
    expect(activePrayerAt(times, null, at('05:00'))).toEqual({ mode: 'now', key: 'isha' });
  });
});
