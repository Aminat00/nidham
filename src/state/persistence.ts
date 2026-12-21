/**
 * Local persistence via AsyncStorage. We store a slim override layer, not the whole
 * item set, so seed/code changes still take effect while the user's status/day edits
 * and their captured items survive a reload. Language is stored separately (App
 * needs it before the i18n provider mounts).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Item, Status } from '../types/item';
import type { Lang } from '../i18n/strings';
import type { CursorKey, CursorPos, ReadingEntry } from '../data/ibadah';
import type { FocusSession } from '../types/focus';
import type { Backup } from './backup';
import type { Rhythm } from '../data/rhythms';
import type { ReadingsSetup } from '../data/readingsSetup';

const LANG_KEY = 'nidham.lang.v1';

/**
 * Item state is namespaced PER USER. Signing out must never leave one account's tasks
 * where the next account will pick them up (and upload them into that account).
 * Signed-out / unconfigured use gets its own 'local' bucket.
 */
const stateKey = (userId?: string | null) => `nidham.state.v1.${userId ?? 'local'}`;

export interface PersistedState {
  /** status/day for seed-owned items, keyed by id. day may be null (unscheduled). */
  overrides: Record<string, { status: Status; day?: string | null }>;
  /** User-captured items (ids not present in the base seed). */
  captures: Item[];
  /** Just-captured feed order. */
  feedIds: string[];
  /** Seed-owned ids the user deleted — kept out of the rebuilt seed on reload. */
  deletedIds?: string[];
  /**
   * Completion log for the RECURRING day-flow (prayers, tesbihat, wird), as
   * `"<itemId>|<YYYY-MM-DD>"`. Daily worship is not a one-off task: a bare `status`
   * boolean meant yesterday's ticks rendered done every morning forever. Keyed by day,
   * it is also the history that streaks and muhāsaba will need.
   */
  completions?: string[];
  /** Ibadah reading positions per cursor (Risale book+page, khatm/hizb/baqarah page). */
  ibadahCursors?: Partial<Record<CursorKey, CursorPos>>;
  /** Dated reading log — what was read each day (newest first). Local-only in Phase 1. */
  readingLog?: ReadingEntry[];
  /** Timed sessions (the focus log). A running one has `stoppedAt: null`. */
  focusSessions?: FocusSession[];
  /** Her rhythms (item 10), removals included. Missing = not seeded on this device yet. */
  rhythms?: Rhythm[];
  /** Which readings show and their pages a day. Missing = the defaults. */
  readingsSetup?: ReadingsSetup;
}

export async function loadState(userId?: string | null): Promise<PersistedState | null> {
  try {
    const raw = await AsyncStorage.getItem(stateKey(userId));
    return raw ? (JSON.parse(raw) as PersistedState) : null;
  } catch {
    return null;
  }
}

export async function saveState(state: PersistedState, userId?: string | null): Promise<void> {
  try {
    await AsyncStorage.setItem(stateKey(userId), JSON.stringify(state));
  } catch {
    // Best-effort; never throw into the render path.
  }
}

export async function loadLang(): Promise<Lang | null> {
  try {
    const l = await AsyncStorage.getItem(LANG_KEY);
    return l === 'en' || l === 'tr' || l === 'ar' ? l : null;
  } catch {
    return null;
  }
}

export async function saveLang(lang: Lang): Promise<void> {
  try {
    await AsyncStorage.setItem(LANG_KEY, lang);
  } catch {
    /* ignore */
  }
}

/**
 * Dated copies of the saved state, newest first, kept on the phone. Separate key from the
 * live state, so a reset (`clearState`) never touches them. `cloud` says whether the same
 * copy also reached Supabase.
 */
export interface StoredBackup {
  backup: Backup;
  cloud: boolean;
}
const backupsKey = (userId?: string | null) => `nidham.backups.v1.${userId ?? 'local'}`;
const KEEP_BACKUPS = 7;

export async function loadLocalBackups(userId?: string | null): Promise<StoredBackup[]> {
  try {
    const raw = await AsyncStorage.getItem(backupsKey(userId));
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? (list as StoredBackup[]) : [];
  } catch {
    return [];
  }
}

/** Add a copy at the front (or, with `replaceNewest`, overwrite the front one). Keeps 7. */
export async function saveLocalBackup(entry: StoredBackup, userId?: string | null, replaceNewest = false): Promise<void> {
  const list = await loadLocalBackups(userId);
  const rest = replaceNewest ? list.slice(1) : list;
  try {
    await AsyncStorage.setItem(backupsKey(userId), JSON.stringify([entry, ...rest].slice(0, KEEP_BACKUPS)));
  } catch {
    // Best-effort, like saveState.
  }
}

/** Wipe the item state (seed overrides + captures + feed) but keep language + session. */
export async function clearState(userId?: string | null): Promise<void> {
  try {
    await AsyncStorage.removeItem(stateKey(userId));
  } catch {
    /* ignore */
  }
}

/** Wipe everything this app owns, including every per-user state bucket. */
export async function clearAll(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const ours = keys.filter((k) => k.startsWith('nidham.'));
    await AsyncStorage.multiRemove(ours.length ? ours : [LANG_KEY]);
  } catch {
    /* ignore */
  }
}
