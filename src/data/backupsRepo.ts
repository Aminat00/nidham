/**
 * The safety net: a dated copy of everything the app saves, kept on the phone (last 7)
 * and, when signed in, sent to Supabase's `backups` table. The phone copy is written
 * first and never depends on the cloud one succeeding.
 */

import { supabase } from './supabase';
import { makeBackup } from '../state/backup';
import { loadLocalBackups, saveLocalBackup, type PersistedState, type StoredBackup } from '../state/persistence';

async function uploadBackup(userId: string, data: unknown): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('backups').insert({ user_id: userId, data });
  if (error) {
    // eslint-disable-next-line no-console
    console.warn('[backupsRepo] cloud backup failed —', error.message);
    return false;
  }
  return true;
}

/** Back up now: phone first, then cloud when signed in. `nowISO` is local time with offset. */
export async function runBackup(state: PersistedState, userId: string | null, nowISO: string): Promise<StoredBackup> {
  const backup = makeBackup(state, nowISO);
  const local: StoredBackup = { backup, cloud: false };
  await saveLocalBackup(local, userId);
  if (!userId || !(await uploadBackup(userId, backup))) return local;
  const both: StoredBackup = { backup, cloud: true };
  await saveLocalBackup(both, userId, true); // same copy, now marked as also in the cloud
  return both;
}

/** One backup a day: runs only when the newest phone copy is from before `today` (local date). */
export async function backupIfDue(state: PersistedState, userId: string | null, today: string, nowISO: string): Promise<void> {
  const [newest] = await loadLocalBackups(userId);
  if (newest && newest.backup.createdAt.slice(0, 10) >= today) return;
  await runBackup(state, userId, nowISO);
}
