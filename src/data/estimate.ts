/**
 * Estimate parsing — the agents speak human ("~2h", "half a day"); the brain needs
 * minutes. Pure and dependency-free so it can be unit-tested and reused by both agents.
 */

/** A working day for planning purposes — 8h. Nothing may exceed it. */
const DAY_MIN = 480;

/** "~2h" | "45 min" | "1h 30m" | "half a day" → minutes. Null when there's nothing usable. */
export function parseEstimate(text?: string | null): number | null {
  if (!text) return null;
  const t = text.toLowerCase().trim();

  if (/half a day|half-day/.test(t)) return DAY_MIN / 2;
  if (/\ba day\b|full day|whole day/.test(t)) return DAY_MIN;

  let total = 0;
  const hours = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h\b|hr|hour)/);
  if (hours) total += parseFloat(hours[1].replace(',', '.')) * 60;
  const mins = t.match(/(\d+)\s*(?:m\b|min)/);
  if (mins) total += parseInt(mins[1], 10);

  if (total <= 0) return null;
  return Math.min(DAY_MIN, Math.round(total));
}

/** Minutes → a short human label ("45m", "2h", "1h 30m"). */
export function formatEstimate(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
