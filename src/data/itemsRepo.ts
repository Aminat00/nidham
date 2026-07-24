/**
 * Items repository — maps the app's single `Item` model to/from the Postgres `items`
 * table and reads/writes it scoped to the signed-in user (RLS enforces isolation on
 * the server too). Local-first: the store keeps working from AsyncStorage; this layer
 * pulls the user's cloud rows on sign-in and writes changes through.
 */

import type { Item } from '../types/item';
import { supabase } from './supabase';
import { rowToItem, itemToRow, type Row } from './itemsMap';

export interface RepoState {
  items: Item[];
  feedIds: string[];
}


/**
 * Result of a pull. Deliberately discriminated: "the cloud is empty" and "the request
 * failed" must never be confused — treating a failure as empty pushes local state over
 * the user's real rows and destroys data.
 */
export type FetchResult =
  | { ok: true; state: RepoState }
  | { ok: false; reason: 'unconfigured' | 'error'; message?: string };

/** Fetch all of the user's items + feed order. */
export async function fetchAll(userId: string): Promise<FetchResult> {
  if (!supabase) return { ok: false, reason: 'unconfigured' };
  const { data, error } = await supabase.from('items').select('*').eq('user_id', userId);
  if (error || !data) return { ok: false, reason: 'error', message: error?.message };
  const rows = data as Row[];
  const items = rows.map(rowToItem);
  const feedIds = rows
    .filter((r) => r.in_feed)
    .sort((a, b) => (a.feed_order ?? 0) - (b.feed_order ?? 0))
    .map((r) => r.id as string);
  return { ok: true, state: { items, feedIds } };
}

/** Delete every one of the user's rows (a clean-slate reset). Best-effort. */
export async function deleteAll(userId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('items').delete().eq('user_id', userId);
  if (error) {
    // eslint-disable-next-line no-console
    console.warn('[itemsRepo] deleteAll failed —', error.message);
  }
}

/** Delete specific rows for the user (a targeted delete, not a full reset). Best-effort. */
export async function deleteItems(userId: string, ids: string[]): Promise<void> {
  if (!supabase || ids.length === 0) return;
  const { error } = await supabase.from('items').delete().eq('user_id', userId).in('id', ids);
  if (error) {
    // eslint-disable-next-line no-console
    console.warn('[itemsRepo] deleteItems failed —', error.message);
  }
}

/** Upsert the full item set + feed order for the user. Best-effort. */
export async function saveAll(userId: string, items: Item[], feedIds: string[]): Promise<void> {
  if (!supabase) return;
  const order = new Map(feedIds.map((id, i) => [id, i]));
  const rows = items.map((it) => itemToRow(it, userId, order.has(it.id) ? (order.get(it.id) as number) : -1));
  const { error } = await supabase.from('items').upsert(rows, { onConflict: 'user_id,id' });
  if (error) {
    // eslint-disable-next-line no-console
    console.warn('[itemsRepo] saveAll failed —', error.message);
  }
}
