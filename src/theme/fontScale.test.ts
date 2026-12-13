import { scaleFont, NATIVE_FONT_SCALE } from './fontScale';

describe('scaleFont', () => {
  it('leaves web sizes untouched (design surface stays pixel-matched)', () => {
    expect(scaleFont(16, true)).toBe(16);
    expect(scaleFont(14.5, true)).toBe(14.5);
  });

  it('scales native sizes up and snaps to the nearest 0.5', () => {
    expect(NATIVE_FONT_SCALE).toBeGreaterThan(1);
    expect(scaleFont(16, false)).toBe(20);   // 16 * 1.25 = 20
    expect(scaleFont(11, false)).toBe(14);   // 11 * 1.25 = 13.75 -> 14
  });
});
