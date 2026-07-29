import { parseEstimate, sanitizeEstimateMin } from './estimate';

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

describe('sanitizeEstimateMin', () => {
  it('passes a valid whole-minute value through unchanged', () => {
    expect(sanitizeEstimateMin(25)).toBe(25);
  });

  it('rejects zero, negative, and non-finite values', () => {
    expect(sanitizeEstimateMin(0)).toBeNull();
    expect(sanitizeEstimateMin(-10)).toBeNull();
    expect(sanitizeEstimateMin(NaN)).toBeNull();
    expect(sanitizeEstimateMin(Infinity)).toBeNull();
  });

  it('treats null/undefined as "no estimate" (null)', () => {
    expect(sanitizeEstimateMin(null)).toBeNull();
    expect(sanitizeEstimateMin(undefined)).toBeNull();
  });

  it('rounds a fractional value to a whole minute', () => {
    expect(sanitizeEstimateMin(22.6)).toBe(23);
    expect(sanitizeEstimateMin(22.4)).toBe(22);
  });

  it('clamps an absurdly large value to a day (480)', () => {
    expect(sanitizeEstimateMin(9999)).toBe(480);
  });

  it('rejects a fractional value that rounds down to zero', () => {
    expect(sanitizeEstimateMin(0.4)).toBeNull();
  });
});
