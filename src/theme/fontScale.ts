/**
 * Type scale. Native bumps 25% for on-device legibility (8% read as too small on her Android
 * phone, 2026-12-09). Web bumps 15% too since 2026-12-21 ("the fonts are quite small" on the web
 * app); before that the web was kept pixel-matched to Nidham.dc.html. Kept RN-free so it unit-tests in node.
 */
export const NATIVE_FONT_SCALE = 1.25;
export const WEB_FONT_SCALE = 1.15;

export function scaleFont(size: number, isWeb: boolean): number {
  return Math.round(size * (isWeb ? WEB_FONT_SCALE : NATIVE_FONT_SCALE) * 2) / 2; // snap to nearest 0.5
}
