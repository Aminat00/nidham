import { parseEstimate } from './estimate';

describe('parseEstimate', () => {
  it('parses hours', () => {
    expect(parseEstimate('~2h')).toBe(120);
    expect(parseEstimate('2 hours')).toBe(120);
    expect(parseEstimate('1.5h')).toBe(90);
  });

  it('parses minutes', () => {
    expect(parseEstimate('~30m')).toBe(30);
    expect(parseEstimate('45 min')).toBe(45);
    expect(parseEstimate('20 minutes')).toBe(20);
  });

  it('parses combined', () => {
    expect(parseEstimate('1h 30m')).toBe(90);
  });

  it('parses day phrases', () => {
    expect(parseEstimate('~half a day')).toBe(240);
    expect(parseEstimate('a day')).toBe(480);
  });

  it('returns null for junk or missing', () => {
    expect(parseEstimate(undefined)).toBeNull();
    expect(parseEstimate('')).toBeNull();
    expect(parseEstimate('soon')).toBeNull();
  });

  it('clamps absurd values', () => {
    expect(parseEstimate('99h')).toBe(480);
  });
});
