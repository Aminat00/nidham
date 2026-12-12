// Times come back on the phone's clock; jest.config.js pins it to Saudi time, like the table.
import diyanet from './fixtures/diyanet-medine-2026.json';
import { prayerTimesFor } from './prayerTimes';

// Her city's table and its coordinates both live in the fixture (seed data, not app code).
const city = diyanet.coords;
const toMin = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};

describe('prayerTimesFor', () => {
  it("matches Diyanet's published 2026 table for her city within 2 minutes, every day", () => {
    expect(diyanet.rows).toHaveLength(365);
    const off: string[] = [];
    for (const [date, imsak, , ogle, ikindi, aksam, yatsi] of diyanet.rows) {
      const { times } = prayerTimesFor(city, date, 13, 'shafi');
      const pairs: [string, string, string][] = [
        ['fajr', times.fajr, imsak],
        ['dhuhr', times.dhuhr, ogle],
        ['asr', times.asr, ikindi],
        ['maghrib', times.maghrib, aksam],
        ['isha', times.isha, yatsi],
      ];
      for (const [name, ours, theirs] of pairs) {
        if (Math.abs(toMin(ours) - toMin(theirs)) > 2) off.push(`${date} ${name}: ${ours} vs Diyanet ${theirs}`);
      }
    }
    expect(off).toEqual([]);
  });

  it('puts Hanafi Asr later than standard Asr', () => {
    const standard = prayerTimesFor(city, '2026-12-09', 13, 'shafi');
    const hanafi = prayerTimesFor(city, '2026-12-09', 13, 'hanafi');
    expect(toMin(hanafi.times.asr)).toBeGreaterThan(toMin(standard.times.asr));
    expect(hanafi.times.fajr).toBe(standard.times.fajr);
  });
});
