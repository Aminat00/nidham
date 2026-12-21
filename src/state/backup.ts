/**
 * The backup format: a dated copy of everything the app saves for a user (the same
 * `PersistedState` that lives in AsyncStorage). Pure — writing it somewhere is the job of
 * `persistence.ts` (phone) and `backupsRepo.ts` (cloud).
 */

import type { PersistedState } from './persistence';

export interface Backup {
  format: 'nidham-backup';
  version: 1;
  createdAt: string;
  state: PersistedState;
}

export function makeBackup(state: PersistedState, createdAt: string): Backup {
  return { format: 'nidham-backup', version: 1, createdAt, state };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Read a backup back into saved state. Throws on anything that is not a v1 Nidham backup. */
export function parseBackup(raw: unknown): PersistedState {
  const b = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!isObj(b) || b.format !== 'nidham-backup') throw new Error('Not a Nidham backup');
  if (b.version !== 1) throw new Error(`Unsupported backup version: ${String(b.version)}`);
  const s = b.state;
  if (!isObj(s) || !isObj(s.overrides) || !Array.isArray(s.captures) || !Array.isArray(s.feedIds)) {
    throw new Error('Backup is missing its items');
  }
  for (const k of ['deletedIds', 'completions', 'readingLog', 'focusSessions', 'rhythms'] as const) {
    if (s[k] !== undefined && !Array.isArray(s[k])) throw new Error(`Backup field ${k} is not a list`);
  }
  if (s.ibadahCursors !== undefined && !isObj(s.ibadahCursors)) throw new Error('Backup reading positions are not an object');
  return s as unknown as PersistedState;
}

export function backupCounts(s: PersistedState): { items: number; ticks: number; readings: number; sessions: number } {
  return {
    items: s.captures.length + Object.keys(s.overrides).length,
    ticks: s.completions?.length ?? 0,
    readings: s.readingLog?.length ?? 0,
    sessions: s.focusSessions?.length ?? 0,
  };
}
