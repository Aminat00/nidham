import { COLUMNS, rowToItem, itemToRow } from './itemsMap';
import type { Item } from '../types/item';

/**
 * Guard against the class of bug that silently dropped `time` and `timeContext`: every
 * field of a fully-populated Item must survive an item → row → item round-trip. Because
 * the fixture is typed `Required<Item>`, adding a new field to Item makes this fail to
 * compile until the fixture (and, via COLUMNS' `satisfies`, the mapping) is updated.
 */
const full: Required<Item> = {
  id: 'x_1',
  title: 'Buy a bag',
  category: 'errand',
  day: '2026-07-24',
  window: 'dhuhr',
  area: 'errand',
  order: 3,
  sortTime: '13:20',
  urgency: 'today',
  energy: 'light',
  dueDate: '2026-07-30',
  estimateMin: 45,
  estimateSource: 'agent',
  time: '15:00',
  timeContext: 'weekends or Wednesday',
  parentId: 'p_1',
  steps: ['s0', 's1'],
  startHere: true,
  status: 'pending',
  protected: false,
  note: '~2h · pick a colour',
};

describe('itemsRepo row round-trip', () => {
  it('every Item field survives item → row → item', () => {
    const round = rowToItem(itemToRow(full, 'user-1', -1));
    expect(round).toEqual(full);
  });

  it('maps time and timeContext to their real columns (regression)', () => {
    const row = itemToRow(full, 'user-1', -1) as Record<string, unknown>;
    expect(row['time']).toBe('15:00');
    expect(row['time_context']).toBe('weekends or Wednesday');
  });

  it('COLUMNS covers every Item key', () => {
    const keys = Object.keys(full) as (keyof Item)[];
    for (const k of keys) expect(COLUMNS[k]).toBeDefined();
  });

  it('absent optional fields become NULL, and NULL reads back as absent', () => {
    const minimal: Item = { id: 'a', title: 'T', category: 'task', window: 'anytime', sortTime: '10:00', urgency: 'soon', energy: 'light', status: 'pending' };
    const row = itemToRow(minimal, 'u', -1) as Record<string, unknown>;
    expect(row['due_date']).toBeNull();
    expect(row['time']).toBeNull();
    const back = rowToItem(row as never);
    expect('dueDate' in back).toBe(false);
    expect('time' in back).toBe(false);
  });
});
