/**
 * Cloud copy of the day state (ticks, Ibadah bookmarks, reading log): one row per user in
 * `user_state`, protected by row-level security like `items`. Local-first: the phone's
 * own storage stays the working copy and this is the backup that survives an uninstall.
 */

import { supabase } from './supabase';
import { parseDayState, type DayState } from './dayState';

/**
 * "No row yet" (state: null) and "the request failed" must never be confused: reading a
 * failure as empty would push this phone's record over the user's real one.
 */
export type DayStateResult = { ok: true; state: DayState | null } | { ok: false; message?: string };

export async function fetchDayState(userId: string): Promise<DayStateResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not configured' };
  const { data, error } = await supabase.from('user_state').select('data').eq('user_id', userId).maybeSingle();
  if (error) return { ok: false, message: error.message };
  return { ok: true, state: data ? parseDayState((data as { data: unknown }).data) : null };
}

/** Write the whole record. Best-effort: the phone's copy is already saved. */
export async function saveDayState(userId: string, state: DayState): Promise<void> {
  if (!supabase) return;
  // ponytail: the whole record goes up on every change (about 20 short strings a day).
  // Move to one row per tick when a year of history makes this slow.
  const { error } = await supabase.from('user_state').upsert({ user_id: userId, data: state }, { onConflict: 'user_id' });
  if (error) {
    // eslint-disable-next-line no-console
    console.warn('[dayStateRepo] save failed —', error.message);
  }
}

/** Remove the user's record (the clean-slate reset). Best-effort. */
export async function deleteDayState(userId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('user_state').delete().eq('user_id', userId);
  if (error) {
    // eslint-disable-next-line no-console
    console.warn('[dayStateRepo] delete failed —', error.message);
  }
}
