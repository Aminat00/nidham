import { scaleFont, NATIVE_FONT_SCALE, WEB_FONT_SCALE } from './fontScale';

describe('scaleFont', () => {
  it('scales web sizes up 15% (2026-12-21) and snaps to the nearest 0.5', () => {
    expect(WEB_FONT_SCALE).toBeGreaterThan(1);
    expect(scaleFont(16, true)).toBe(18.5); // 18.4 -> 18.5
    expect(scaleFont(11, true)).toBe(12.5); // 12.65 -> 12.5
  });

  it('scales native sizes up and snaps to the nearest 0.5', () => {
    expect(NATIVE_FONT_SCALE).toBeGreaterThan(1);
    expect(scaleFont(16, false)).toBe(20);   // 16 * 1.25 = 20
    expect(scaleFont(11, false)).toBe(14);   // 11 * 1.25 = 13.75 -> 14
  });
});
