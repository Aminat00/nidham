/**
 * Pure Item ⇄ Postgres row mapping. Deliberately free of any Supabase import so it can
 * be unit-tested in isolation and can never silently drop a field.
 */

import type { Item } from '../types/item';

/**
 * The ONE place the domain field ⇄ column names live. `satisfies Record<keyof Item,
 * string>` makes it EXHAUSTIVE: add a field to `Item` without a column here and this
 * fails to compile. That guard is why `time`/`timeContext` can never again be dropped
 * on a cloud round-trip. Row<->Item conversion is driven entirely by this map.
 */
export const COLUMNS = {
  id: 'id',
  title: 'title',
  category: 'category',
  day: 'day',
  window: 'prayer_window',
  area: 'area',
  order: 'sort_order',
  sortTime: 'sort_time',
  urgency: 'urgency',
  energy: 'energy',
  dueDate: 'due_date',
  estimateMin: 'estimate_min',
  estimateSource: 'estimate_source',
  time: 'time',
  timeContext: 'time_context',
  parentId: 'parent_id',
  steps: 'steps',
  startHere: 'start_here',
  status: 'status',
  protected: 'protected',
  note: 'note',
} satisfies Record<keyof Item, string>;

const ITEM_KEYS = Object.keys(COLUMNS) as (keyof Item)[];

type Column = (typeof COLUMNS)[keyof typeof COLUMNS];
/** Row = the mapped item columns + the feed bookkeeping that isn't part of `Item`. */
export type Row = Record<Column, unknown> & { user_id: string; in_feed: boolean; feed_order: number | null };

export function rowToItem(r: Row): Item {
  const out: Record<string, unknown> = {};
  for (const key of ITEM_KEYS) {
    const v = r[COLUMNS[key]];
    if (v !== null && v !== undefined) out[key] = v; // Postgres NULL → absent (matches Item's optionals)
  }
  return out as unknown as Item;
}

export function itemToRow(item: Item, userId: string, feedIndex: number): Row {
  const row: Record<string, unknown> = {
    user_id: userId,
    in_feed: feedIndex >= 0,
    feed_order: feedIndex >= 0 ? feedIndex : null,
  };
  for (const key of ITEM_KEYS) {
    const v = item[key];
    row[COLUMNS[key]] = v === undefined ? null : v; // absent → NULL
  }
  return row as unknown as Row;
}
