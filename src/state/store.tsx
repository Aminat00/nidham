/**
 * In-memory app store (no persistence in v1). Holds every Item, the capture
 * pipeline (thinking → landed), and the manual controls on Today (mark done /
 * push to tomorrow). Reseeds — preserving user status — when the language flips.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Item, Area, Window } from '../types/item';
import { useI18n } from '../i18n/I18nContext';
import { buildSeed } from '../data/seed';
import { flattenResponse } from './flatten';
import { flattenProjectPlan } from './flattenProject';
import { runAgent } from '../agent/runAgent';
import type { ProjectPlan } from '../agent/projectContract';
import { currentStep, projectProgress, milestonesOf, stepsOf, type ProjectProgress } from '../data/projects';
import { openIdeas, ideaAsTask, ideaAsGoal } from '../data/ideas';
import { PRAYER_TIMES } from '../data/demo';
import { useClock } from './clock';
import { addDays, dayDiff } from '../utils/dates';
import { loadState, saveState, clearState, PersistedState } from './persistence';
import { usePrayerTimes } from '../data/PrayerTimesContext';
import { useAuth } from './auth';
import { fetchAll, saveAll, deleteAll, deleteItems } from '../data/itemsRepo';
import { backupIfDue } from '../data/backupsRepo';
import { cleanNote, startSession, stopSession, runningSession } from './focusLog';
import type { FocusSession } from '../types/focus';
import { addMinutes, windowBaseTime, suggestCurrentWindow, scheduledFields, captureTaskToItem, isLoadBearing, pushedToTomorrow, isOnDay, type Times } from './schedule';
import type { CaptureTask } from '../agent/captureContract';
import { dailyTarget, readOn } from '../data/wird';
import { RISALE_BOOKS, SEED_CURSORS, advanceBy, clipTodayAt, fromOldRisaleOrder, positionOn, todayPortion, type CursorKey, type CursorPos, type AwradKey, type ReadingEntry } from '../data/ibadah';
import { mergeDayState } from '../data/dayState';
import { fetchDayState, saveDayState, deleteDayState } from '../data/dayStateRepo';
import { rhythmKey, rhythmsOn, seedRhythms, type DueRhythm, type Rhythm } from '../data/rhythms';
import { DEFAULT_SETUP, risaleOrderOf, type ReadingsSetup } from '../data/readingsSetup';

/** Minimum "Nidham is scheduling…" duration — keeps the moment calm, never jumpy. */
const MIN_THINKING_MS = 1500;

/** Item ids the seed owns (language-independent) — the rest are user captures. */
const SEED_IDS = new Set(buildSeed('en', '2000-01-01').items.map((i) => i.id));

/**
 * The day-flow categories are owned by the local seed (code), never the cloud: prayers,
 * their tesbihat, and the ākhira wird. We don't push them to Supabase and we ignore any
 * such rows on pull — so seed edits (reorder, retime, hide) always take effect and stale
 * cloud rows can't shadow them. Only user captures (task/errand/project/step) sync.
 */
const DAYFLOW_CATS = new Set<Item['category']>(['prayer', 'tesbihat', 'wird']);
const isSynced = (i: Item) => !DAYFLOW_CATS.has(i.category);

type Phase = 'idle' | 'thinking';

/** Time horizon buckets for scheduled tasks on the Tasks screen. */
export type TimeBucket = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later';

interface StoreValue {
  today: string;
  phase: Phase;
  summary: string | null;
  /** Top-level captured items, feed order (what "Just captured" renders). */
  feed: Item[];
  /** Items scheduled for `day`, sorted by clock time. */
  itemsForDay: (day: string) => Item[];
  /** Direct children (steps/tesbihat) of a parent id, in clock order. */
  childrenOf: (parentId: string) => Item[];
  getItem: (id: string) => Item | undefined;
  /** Run the agent on a raw brain-dump. */
  capture: (text: string) => Promise<void>;
  toggleDone: (id: string) => void;
  pushToTomorrow: (id: string) => void;
  undoLastPush: () => void;
  canUndoPush: boolean;

  /* ---- Tasks backlog + Project agent ---- */
  /** All projects (category 'project'), newest-created not guaranteed — UI can sort. */
  projects: Item[];
  /** Open ideas (category 'idea'), newest first — the Goals tab's Ideas list. */
  ideas: Item[];
  /** Turn an idea into a backlog task / a goal (project shell). Same id. */
  ideaToTask: (id: string) => void;
  ideaToGoal: (id: string) => void;
  /** Unscheduled loose tasks grouped by life area, in a stable area order. */
  backlogByArea: Array<{ area: Area; items: Item[] }>;
  /** Scheduled loose tasks grouped by time horizon (overdue → later). */
  datedTasksByHorizon: Array<{ bucket: TimeBucket; items: Item[] }>;
  /** The one next action of a project (derived). */
  currentStepOf: (projectId: string) => Item | undefined;
  progressOf: (projectId: string) => ProjectProgress;
  projectMilestones: (projectId: string) => Item[];
  milestoneSteps: (milestoneId: string) => Item[];
  /** Persist a finished plan as project → milestones → steps (backlog). Returns project id + its subtasks (steps). */
  createProject: (plan: ProjectPlan) => { id: string; subtasks: Item[] };
  /** File a loose task from the capture agent's parsed result (backlog, or today if flagged). */
  addCaptureTask: (task: CaptureTask) => string;
  /** Schedule an item to any date + window (+ optional exact time). */
  scheduleItem: (id: string, input: { date: string; window?: Window; time?: string | null }) => void;
  /** Rename an item's title (trims; ignores empty). */
  renameItem: (id: string, title: string) => void;
  /** Delete a captured item (guarded — seed items are never removed). */
  deleteItem: (id: string) => void;
  /** Delete a whole project — the project item plus its milestones and steps. */
  deleteProject: (id: string) => void;
  /** Suggested window for "Do today" right now. */
  suggestWindow: () => Window;
  /** Schedule an item into today, in a prayer window. */
  scheduleToday: (id: string, window?: Window) => void;
  /** Send an item back to the backlog (clears its day). */
  unschedule: (id: string) => void;
  /** Wipe everything (local + cloud) back to a fresh seed. Keeps language + session. */
  resetData: () => void;
  /** A project's day-sized subtasks (its step Items), in order. */
  subtasksOf: (projectId: string) => Item[];
  /** Every scheduled (has a `day`), not-done item — the scheduler's busy map. */
  scheduledItems: () => Item[];

  /* ---- Ibadah tracker ---- */
  /** Current reading position per cursor. */
  ibadahCursors: Record<CursorKey, CursorPos>;
  /** Dated reading log, newest first. */
  readingLog: ReadingEntry[];
  /** Log where you stopped in a reading (advances the cursor, marks it done today). */
  logReading: (key: CursorKey, toPage: number) => void;
  /** Toggle a binary daily wird done/undone for today. */
  toggleWird: (key: AwradKey) => void;
  /** Is this binary wird done today? */
  isWirdDone: (key: AwradKey) => boolean;
  /** Was this binary wird done on a given date (for history)? */
  wirdDoneOn: (key: AwradKey, date: string) => boolean;
  /** Was this reading logged today? */
  isCursorLoggedToday: (key: CursorKey) => boolean;
  /** Consecutive-day streak for an ibadah key (`ib_<key>`). */
  streakOf: (key: string) => number;
  /** Set a reading's position by hand (book + page). Logs nothing. */
  setCursor: (key: CursorKey, pos: CursorPos) => void;

  /* ---- Reading timer (the focus log) ---- */
  /** Every timed session, newest first. A running one has `stoppedAt: null`. */
  focusSessions: FocusSession[];
  /** Start timing a reading. No-op while another session is running. */
  startReading: (key: CursorKey, estimateMin: number | null) => void;
  /** Start timing anything: a task id, or `ib_<key>` for a reading or a wird tick. */
  startFocus: (itemId: string, estimateMin: number | null) => void;
  /** Stop the running session and log the pages read in it. */
  stopReading: (pages: number) => void;
  /** Stop the running session of a tick or a task; `done` ticks it / marks the task done. */
  stopFocus: (done: boolean, note?: string) => void;
  /** Throw away the running session (started by mistake). */
  discardReading: () => void;

  /* ---- Rhythms (repeating chores and care) ---- */
  /** Her rhythms, in her order (removed ones left out). */
  rhythms: Rhythm[];
  /** Rhythms that belong on Today: due, overdue, or done today. */
  rhythmsToday: DueRhythm[];
  /** Add (no id) or edit a rhythm. */
  saveRhythm: (r: Pick<Rhythm, 'title' | 'area' | 'window' | 'rule' | 'note'> & { id?: string }) => void;
  deleteRhythm: (id: string) => void;
  /** Tick or untick a rhythm for today (the day it was actually done). */
  toggleRhythm: (id: string) => void;

  /* ---- Readings setup (per person) ---- */
  readingsSetup: ReadingsSetup;
  setReadingsSetup: (s: Omit<ReadingsSetup, 'updatedAt'>) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function bySortTime(a: Item, b: Item): number {
  return a.sortTime.localeCompare(b.sortTime);
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useI18n();
  const { live } = usePrayerTimes();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { today, nowISO } = useClock();

  const [itemsById, setItemsById] = useState<Record<string, Item>>({});
  const [feedIds, setFeedIds] = useState<string[]>([]);
  // Seed-owned ids the user has deleted — kept out of the seed on every rebuild.
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<Phase>('idle');
  const [summary, setSummary] = useState<string | null>(null);
  const [lastPushedId, setLastPushedId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  // Bumped to retry a failed cloud pull; a failed pull keeps cloud writes disabled.
  const [pullAttempt, setPullAttempt] = useState(0);
  // Dated completion log for the recurring day-flow: "<itemId>|<YYYY-MM-DD>".
  const [completions, setCompletions] = useState<Set<string>>(new Set());
  // Ibadah tracker: reading positions per cursor + the dated reading log.
  const [ibadahCursors, setIbadahCursors] = useState<Record<CursorKey, CursorPos>>(SEED_CURSORS);
  const [readingLog, setReadingLog] = useState<ReadingEntry[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  // Her rhythms, removals included (so a removal reaches her other devices).
  const [allRhythms, setAllRhythms] = useState<Rhythm[]>([]);
  const [readingsSetup, setSetupState] = useState<ReadingsSetup>(DEFAULT_SETUP);

  const phaseRef = useRef<Phase>('idle');
  phaseRef.current = phase;
  const itemsRef = useRef<Record<string, Item>>({});
  itemsRef.current = itemsById;
  const feedIdsRef = useRef<string[]>([]);
  feedIdsRef.current = feedIds;
  const deletedIdsRef = useRef<Set<string>>(new Set());
  deletedIdsRef.current = deletedIds;
  const hydratedRef = useRef(false);
  const langInitRef = useRef(false);
  const cloudPulledRef = useRef<string | null>(null);
  // Set once the cloud's ticks and readings have been merged in. Until then nothing is
  // written to that backup, so a fresh install can never overwrite it with an empty record.
  const dayStateReadyRef = useRef<string | null>(null);
  const cloudSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pullRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completionsRef = useRef<Set<string>>(new Set());
  completionsRef.current = completions;
  const ibadahCursorsRef = useRef(ibadahCursors);
  ibadahCursorsRef.current = ibadahCursors;
  const readingLogRef = useRef(readingLog);
  readingLogRef.current = readingLog;
  const focusSessionsRef = useRef(focusSessions);
  focusSessionsRef.current = focusSessions;
  const rhythmsRef = useRef(allRhythms);
  rhythmsRef.current = allRhythms;
  const setupRef = useRef(readingsSetup);
  setupRef.current = readingsSetup;
  const timesRef = useRef<Times>(PRAYER_TIMES);
  timesRef.current = live?.times ?? PRAYER_TIMES;

  // Hydrate once from disk: a fresh seed overlaid with the user's saved status/day
  // and their captured items. Falls back to a plain seed if nothing is stored.
  useEffect(() => {
    let alive = true;
    (async () => {
      const persisted = await loadState(userId);
      if (!alive) return;
      const { items, capturedIds } = buildSeed(lang, today);
      const byId: Record<string, Item> = {};
      for (const it of items) byId[it.id] = it;
      if (persisted) {
        // Safety net: a copy of the data as it was when the app opened, once a day.
        void backupIfDue(persisted, userId, today, nowISO());
        for (const id of Object.keys(persisted.overrides)) {
          const base = byId[id];
          if (!base) continue;
          const ov = persisted.overrides[id];
          // Day-flow completion is dated (below), so overrides never carry its status.
          if (DAYFLOW_CATS.has(base.category)) continue;
          byId[id] = { ...base, ...ov };
        }
        for (const c of persisted.captures) byId[c.id] = c;
        const log = new Set(persisted.completions ?? []);
        setCompletions(log);
        for (const it of Object.values(byId)) {
          if (DAYFLOW_CATS.has(it.category)) byId[it.id] = { ...it, status: log.has(`${it.id}|${today}`) ? 'done' : 'pending' };
        }
        const deleted = new Set(persisted.deletedIds ?? []);
        for (const id of deleted) delete byId[id]; // keep deleted seed items gone
        setDeletedIds(deleted);
        setFeedIds(persisted.feedIds);
        // The Risale book order changed 2026-12-09 (15 books to her 13-book plan). State saved before
        // that has no focusSessions (the timer shipped in the same change), so it gets renumbered once.
        const moved = persisted.focusSessions ? null : fromOldRisaleOrder(persisted.ibadahCursors?.risale ?? SEED_CURSORS.risale, persisted.readingLog ?? []);
        if (persisted.ibadahCursors) {
          const c = { ...SEED_CURSORS, ...persisted.ibadahCursors };
          if (moved) c.risale = moved.pos;
          if (!RISALE_BOOKS[c.risale.seg]) c.risale = SEED_CURSORS.risale;
          setIbadahCursors(c);
        }
        if (persisted.readingLog) setReadingLog(moved ? moved.log : persisted.readingLog);
        if (persisted.focusSessions) setFocusSessions(persisted.focusSessions);
      } else {
        setFeedIds(capturedIds);
      }
      // Her seed list, once per device; the cloud merge below keeps any edits she made elsewhere.
      setAllRhythms(persisted?.rhythms ?? seedRhythms(today));
      if (persisted?.readingsSetup) setSetupState(persisted.readingsSetup);
      setItemsById(byId);
      hydratedRef.current = true;
      setHydrated(true);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cloud sync (local-first): once signed in, pull the user's Supabase rows and merge
  // them over local; if the cloud is empty, seed it from the current local state.
  useEffect(() => {
    if (!userId || !hydrated || cloudPulledRef.current === userId) return;
    let alive = true;
    (async () => {
      const res = await fetchAll(userId);
      if (!alive) return;

      if (!res.ok) {
        // A FAILED pull must never be read as "the cloud is empty" — doing so would push
        // this device's seed over the user's real rows. Leave the latch open (so the
        // debounced writer below stays disabled) and retry a few times.
        if (res.reason === 'error') {
          // eslint-disable-next-line no-console
          console.warn(`[store] cloud pull failed (attempt ${pullAttempt + 1}) — not writing this session:`, res.message);
          if (pullAttempt < 2) {
            const t = setTimeout(() => setPullAttempt((n) => n + 1), 4000 * (pullAttempt + 1));
            pullRetryTimer.current = t;
          }
        }
        return;
      }

      // Only latch AFTER a successful pull — this is what enables cloud writes.
      cloudPulledRef.current = userId;
      const remote = res.state;
      if (remote.items.length) {
        setItemsById((prev) => {
          const next = { ...prev };
          // remote wins for captures — but the day-flow is local-only, and tombstoned ids stay gone.
          for (const it of remote.items) if (isSynced(it) && !deletedIdsRef.current.has(it.id)) next[it.id] = it;
          return next;
        });
        if (remote.feedIds.length) setFeedIds(remote.feedIds);
      } else {
        // Genuinely empty cloud (a real 200 with no rows) → first sign-in seeding.
        saveAll(userId, Object.values(itemsRef.current).filter(isSynced), feedIdsRef.current);
      }

      // Ticks and the Ibadah tracker: merge the cloud's record with this phone's, so a
      // reinstall or a second device keeps the whole history.
      const ds = await fetchDayState(userId);
      if (!alive) return;
      if (!ds.ok) {
        // eslint-disable-next-line no-console
        console.warn('[store] ticks and readings are NOT backed up this session:', ds.message);
        return;
      }
      const local = { completions: [...completionsRef.current], ibadahCursors: ibadahCursorsRef.current, readingLog: readingLogRef.current, rhythms: rhythmsRef.current, readingsSetup: setupRef.current, focusSessions: focusSessionsRef.current };
      if (ds.state) {
        const merged = mergeDayState(local, ds.state);
        const done = new Set(merged.completions);
        setCompletions(done);
        setIbadahCursors({ ...SEED_CURSORS, ...merged.ibadahCursors });
        setReadingLog(merged.readingLog);
        if (merged.rhythms) setAllRhythms(merged.rhythms);
        if (merged.readingsSetup) setSetupState(merged.readingsSetup);
        if (merged.focusSessions) setFocusSessions(merged.focusSessions);
        // Today's prayers and tesbihat ticked on another device show as done here too.
        setItemsById((prev) => {
          const next = { ...prev };
          for (const it of Object.values(prev)) {
            if (DAYFLOW_CATS.has(it.category)) next[it.id] = { ...it, status: done.has(`${it.id}|${today}`) ? 'done' : 'pending' };
          }
          return next;
        });
      } else {
        saveDayState(userId, local); // first backup from this phone
      }
      dayStateReadyRef.current = userId;
    })();
    return () => {
      alive = false;
      if (pullRetryTimer.current) clearTimeout(pullRetryTimer.current);
    };
  }, [userId, hydrated, pullAttempt]);

  // Reseed on language change OR when the day rolls over (skip the initial run — hydrate
   // handles mount). Preserves the user's captures; the day-flow is re-dated to the new
   // day and its done-state is re-read from the dated completion log, so a new morning
   // always starts untouched and yesterday's ticks stay in history.
  useEffect(() => {
    if (!langInitRef.current) {
      langInitRef.current = true;
      return;
    }
    const snapshot = itemsRef.current;
    const { items } = buildSeed(lang, today);
    const next: Record<string, Item> = {};
    for (const item of items) {
      if (deletedIdsRef.current.has(item.id)) continue; // stay deleted across a reseed
      const prior = snapshot[item.id];
      // Day-flow keeps the fresh seed day/window; other seed items keep the user's day too.
      if (DAYFLOW_CATS.has(item.category)) {
        // seed day/window wins; completion comes from the log for THIS day
        next[item.id] = { ...item, status: completionsRef.current.has(`${item.id}|${today}`) ? 'done' : 'pending' };
      } else {
        next[item.id] = prior ? { ...item, status: prior.status, day: prior.day } : item;
      }
    }
    for (const id of Object.keys(snapshot)) {
      if (!(id in next)) next[id] = snapshot[id]; // user captures
    }
    setItemsById(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, today]);

  // Persist (best-effort) whenever items/feed change, after hydration: always to the
  // local cache, and — when signed in — write through to Supabase (debounced).
  useEffect(() => {
    if (!hydratedRef.current) return;
    const overrides: PersistedState['overrides'] = {};
    const captures: Item[] = [];
    for (const it of Object.values(itemsById)) {
      if (DAYFLOW_CATS.has(it.category)) continue; // its completion lives in the dated log
      if (SEED_IDS.has(it.id)) overrides[it.id] = { status: it.status, day: it.day };
      else captures.push(it);
    }
    saveState({ overrides, captures, feedIds, deletedIds: [...deletedIds], completions: [...completions], ibadahCursors, readingLog, focusSessions, rhythms: allRhythms, readingsSetup }, userId);

    if (userId && cloudPulledRef.current === userId) {
      if (cloudSaveTimer.current) clearTimeout(cloudSaveTimer.current);
      cloudSaveTimer.current = setTimeout(() => {
        saveAll(userId, Object.values(itemsById).filter(isSynced), feedIds);
        if (dayStateReadyRef.current === userId) saveDayState(userId, { completions: [...completions], ibadahCursors, readingLog, rhythms: allRhythms, readingsSetup, focusSessions });
      }, 600);
    }
  }, [itemsById, feedIds, deletedIds, completions, ibadahCursors, readingLog, focusSessions, allRhythms, readingsSetup, userId]);

  const upsertItems = useCallback((incoming: Item[]) => {
    setItemsById((prev) => {
      const next = { ...prev };
      for (const item of incoming) {
        // Keep any user-set status/day if the item already exists.
        const prior = next[item.id];
        next[item.id] = prior ? { ...item, status: prior.status, day: prior.day } : item;
      }
      return next;
    });
  }, []);

  const capture = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || phaseRef.current === 'thinking') return;

      setPhase('thinking');
      setSummary(null);
      const startedAt = Date.now();

      const existingItems = Object.values(itemsRef.current).map((i) => ({
        id: i.id,
        title: i.title,
        window: i.window,
      }));

      const res = await runAgent({
        capture: trimmed,
        context: {
          now: nowISO(),
          lang,
          prayerTimes: live?.times ?? PRAYER_TIMES,
          existingItems,
        },
      });
      const { items, topLevelIds } = flattenResponse(res);

      const elapsed = Date.now() - startedAt;
      const wait = Math.max(0, MIN_THINKING_MS - elapsed);
      setTimeout(() => {
        upsertItems(items);
        setFeedIds((prev) => [
          ...topLevelIds.filter((id) => !prev.includes(id)),
          ...prev,
        ]);
        setSummary(res.summary);
        setPhase('idle');
      }, wait);
    },
    [lang, live, upsertItems],
  );

  const toggleDone = useCallback((id: string) => {
    const item = itemsRef.current[id];
    if (!item) return;
    const nextStatus: Item['status'] = item.status === 'done' ? 'pending' : 'done';
    // Recurring worship is completed PER DAY, not once and forever.
    if (DAYFLOW_CATS.has(item.category)) {
      const key = `${id}|${today}`;
      setCompletions((prev) => {
        const next = new Set(prev);
        if (nextStatus === 'done') next.add(key);
        else next.delete(key);
        return next;
      });
    }
    setItemsById((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], status: nextStatus } } : prev));
  }, [today]);

  /* ---- Ibadah tracker ---- */
  // Log where you stopped: advance the cursor, append/replace today's reading entry, and
  // mark the reading done today (its dated completion key, so streaks + history work).
  // Log a session as a page COUNT (how many pages read today), ADDED to the current
  // position — never an absolute page, so a small number can't rewind you. Today's entry
  // for this reading accumulates (its `from` stays where the day began).
  const logReading = useCallback((key: CursorKey, pagesRead: number) => {
    const pos = positionOn(key, ibadahCursorsRef.current, readingLogRef.current, today);
    if (!pos) return;
    // Risale runs on into the next book; each book read today gets its own entry.
    const { pos: next, spans } = advanceBy(key, pos, pagesRead, risaleOrderOf(setupRef.current));
    if (!spans.length) return; // already at the end
    setReadingLog((log) => {
      let out = log;
      for (const sp of spans) {
        const same = (e: ReadingEntry) => e.date === today && e.key === key && e.book === sp.book;
        const todays = out.find(same);
        out = [{ date: today, key, book: sp.book, from: todays ? todays.from : sp.from, to: sp.to }, ...out.filter((e) => !same(e))];
      }
      return out;
    });
    ibadahCursorsRef.current = { ...ibadahCursorsRef.current, [key]: next };
    setIbadahCursors((prev) => ({ ...prev, [key]: next }));
    setCompletions((c) => { const n = new Set(c); n.add(`ib_${key}|${today}`); return n; });
  }, [today]);

  const setCursor = useCallback((key: CursorKey, pos: CursorPos) => {
    ibadahCursorsRef.current = { ...ibadahCursorsRef.current, [key]: pos };
    setIbadahCursors((prev) => ({ ...prev, [key]: pos }));
    // Moving back undoes today's pages past the new spot (e.g. a test save).
    const log = clipTodayAt(readingLogRef.current, pos, today, key);
    setReadingLog(log);
    if (!log.some((e) => e.date === today && e.key === key)) {
      setCompletions((c) => { const n = new Set(c); n.delete(`ib_${key}|${today}`); return n; });
    }
  }, [today]);

  const startFocus = useCallback((itemId: string, estimateMin: number | null) => {
    setFocusSessions((list) =>
      runningSession(list) ? list : [startSession(itemId, nowISO(), suggestCurrentWindow(timesRef.current, new Date()), today, estimateMin), ...list],
    );
  }, [today, nowISO]);
  const startReading = useCallback((key: CursorKey, estimateMin: number | null) => startFocus(`ib_${key}`, estimateMin), [startFocus]);

  const stopReading = useCallback((pages: number) => {
    const running = runningSession(focusSessionsRef.current);
    if (!running) return;
    const key = running.itemId.replace(/^ib_/, '') as CursorKey;
    const pos = positionOn(key, ibadahCursorsRef.current, readingLogRef.current, today);
    // Pages actually moved (the corpus can end before the number typed).
    const read = pos ? advanceBy(key, pos, pages, risaleOrderOf(setupRef.current)).spans.reduce((n, sp) => n + sp.to - sp.from, 0) : 0;
    const outcome = readOn(readingLogRef.current, key, today) + read >= dailyTarget(key, setupRef.current) ? 'completed' : 'abandoned';
    if (read > 0) logReading(key, read);
    setFocusSessions((list) => list.map((s) => (s.id === running.id ? stopSession(s, nowISO(), read, outcome) : s)));
  }, [today, nowISO, logReading]);

  const discardReading = useCallback(() => setFocusSessions((list) => list.filter((s) => s.stoppedAt)), []);

  const stopFocus = useCallback((done: boolean, note?: string) => {
    const running = runningSession(focusSessionsRef.current);
    if (!running) return;
    const n = cleanNote(note);
    setFocusSessions((list) => list.map((s) => (s.id === running.id ? { ...stopSession(s, nowISO(), null, done ? 'completed' : 'abandoned'), ...(n ? { note: n } : {}) } : s)));
    if (!done) return;
    const id = running.itemId;
    if (id.startsWith('ib_')) {
      setCompletions((c) => { const n = new Set(c); n.add(`${id}|${today}`); return n; });
    } else if (id.startsWith('rh_')) {
      setCompletions((c) => { const n = new Set(c); n.add(rhythmKey(id.slice(3), today)); return n; });
    } else if (itemsRef.current[id] && itemsRef.current[id].status !== 'done') {
      toggleDone(id);
    }
  }, [today, nowISO, toggleDone]);

  const toggleWird = useCallback((key: AwradKey) => {
    const k = `ib_${key}|${today}`;
    setCompletions((c) => { const n = new Set(c); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  }, [today]);

  const isWirdDone = useCallback((key: AwradKey) => completionsRef.current.has(`ib_${key}|${today}`), [today]);
  const wirdDoneOn = useCallback((key: AwradKey, date: string) => completionsRef.current.has(`ib_${key}|${date}`), []);
  const isCursorLoggedToday = useCallback((key: CursorKey) => completionsRef.current.has(`ib_${key}|${today}`), [today]);
  // Consecutive days up to today with this practice's completion key present.
  const streakOf = useCallback((key: string) => {
    let n = 0;
    let d = today;
    while (completionsRef.current.has(`ib_${key}|${d}`)) { n++; d = addDays(d, -1); }
    return n;
  }, [today]);

  /* ---- Rhythms ---- */
  const rhythms = useMemo(() => allRhythms.filter((r) => !r.deleted), [allRhythms]);
  const rhythmsToday = useMemo(() => rhythmsOn(allRhythms, completions, today), [allRhythms, completions, today]);

  const saveRhythm = useCallback((input: Pick<Rhythm, 'title' | 'area' | 'window' | 'rule' | 'note'> & { id?: string }) => {
    const title = input.title.trim();
    if (!title) return;
    const fields = { title, area: input.area, window: input.window, rule: input.rule, note: input.note?.trim() || undefined, updatedAt: new Date().toISOString() }; // UTC, so two devices compare as text
    setAllRhythms((list) =>
      input.id && list.some((r) => r.id === input.id)
        ? list.map((r) => (r.id === input.id ? { ...r, ...fields } : r))
        : [...list, { id: 'r' + Date.now().toString(36), since: today, ...fields }],
    );
  }, [today]);

  const setReadingsSetup = useCallback((next: Omit<ReadingsSetup, 'updatedAt'>) => {
    setSetupState({ ...next, updatedAt: new Date().toISOString() });
  }, []);

  const deleteRhythm = useCallback((id: string) => {
    setAllRhythms((list) => list.map((r) => (r.id === id ? { ...r, deleted: true, updatedAt: new Date().toISOString() } : r)));
  }, []);

  const toggleRhythm = useCallback((id: string) => {
    const k = rhythmKey(id, today);
    setCompletions((c) => { const n = new Set(c); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  }, [today]);

  const pushToTomorrow = useCallback((id: string) => {
    setItemsById((prev) => {
      const item = prev[id];
      if (!item || !item.day) return prev; // only scheduled items can be pushed
      return {
        ...prev,
        [id]: pushedToTomorrow(item),
      };
    });
    setLastPushedId(id);
  }, []);

  const undoLastPush = useCallback(() => {
    setLastPushedId((pushedId) => {
      if (!pushedId) return null;
      setItemsById((prev) => {
        const item = prev[pushedId];
        if (!item || !item.day) return prev;
        return {
          ...prev,
          [pushedId]: { ...item, status: 'pending', day: addDays(item.day, -1) },
        };
      });
      return null;
    });
  }, []);

  const itemsForDay = useCallback(
    (day: string) =>
      Object.values(itemsById)
        .filter((i) => isOnDay(i, day))
        .sort(bySortTime),
    [itemsById],
  );

  const childrenOf = useCallback(
    (parentId: string) =>
      Object.values(itemsById)
        .filter((i) => i.parentId === parentId)
        .sort(bySortTime),
    [itemsById],
  );

  const getItem = useCallback((id: string) => itemsById[id], [itemsById]);

  /* -------------------------------------------------- Tasks backlog + Projects --- */

  const projects = useMemo(
    () => Object.values(itemsById).filter((i) => i.category === 'project'),
    [itemsById],
  );

  const ideas = useMemo(() => openIdeas(Object.values(itemsById)), [itemsById]);

  const convertIdea = useCallback((id: string, to: (i: Item) => Item) => {
    setItemsById((prev) => (prev[id]?.category === 'idea' ? { ...prev, [id]: to(prev[id]) } : prev));
  }, []);
  const ideaToTask = useCallback((id: string) => convertIdea(id, ideaAsTask), [convertIdea]);
  const ideaToGoal = useCallback((id: string) => convertIdea(id, ideaAsGoal), [convertIdea]);

  // Unscheduled loose tasks/errands, grouped by area in a fixed display order.
  const backlogByArea = useMemo(() => {
    const AREA_ORDER: Area[] = ['chore', 'admin', 'personal', 'self-dev', 'spiritual', 'errand'];
    const loose = Object.values(itemsById).filter(
      (i) => !i.day && i.status !== 'done' && (i.category === 'task' || i.category === 'errand'),
    );
    const groups = new Map<Area, Item[]>();
    for (const it of loose) {
      const a = it.area ?? 'personal';
      const bucket = groups.get(a) ?? [];
      bucket.push(it);
      groups.set(a, bucket);
    }
    return AREA_ORDER.filter((a) => groups.has(a)).map((a) => ({ area: a, items: groups.get(a) as Item[] }));
  }, [itemsById]);

  // Scheduled loose tasks (have a `day`), grouped by time horizon so nothing "disappears"
  // once it's given a future day. Overdue first, then Today → Later; each bucket sorted by day.
  const datedTasksByHorizon = useMemo(() => {
    const dated = Object.values(itemsById).filter(
      (i) => i.day && i.status !== 'done' && (i.category === 'task' || i.category === 'errand'),
    );
    const bucketOf = (day: string): TimeBucket => {
      const d = dayDiff(today, day);
      if (d < 0) return 'overdue';
      if (d === 0) return 'today';
      if (d === 1) return 'tomorrow';
      if (d <= 7) return 'week';
      return 'later';
    };
    const ORDER: TimeBucket[] = ['overdue', 'today', 'tomorrow', 'week', 'later'];
    const groups = new Map<TimeBucket, Item[]>();
    for (const it of dated) {
      const b = bucketOf(it.day as string);
      const arr = groups.get(b) ?? [];
      arr.push(it);
      groups.set(b, arr);
    }
    return ORDER.filter((b) => groups.has(b)).map((b) => ({
      bucket: b,
      items: (groups.get(b) as Item[]).sort((a, z) =>
        ((a.day as string) + a.sortTime).localeCompare((z.day as string) + z.sortTime)),
    }));
  }, [itemsById]);

  const currentStepOf = useCallback((projectId: string) => currentStep(projectId, itemsById), [itemsById]);
  const progressOf = useCallback((projectId: string) => projectProgress(projectId, itemsById), [itemsById]);
  const projectMilestones = useCallback((projectId: string) => milestonesOf(projectId, itemsById), [itemsById]);
  const milestoneSteps = useCallback((milestoneId: string) => stepsOf(milestoneId, itemsById), [itemsById]);

  const subtasksOf = useCallback((projectId: string): Item[] => {
    const proj = itemsById[projectId];
    if (!proj?.steps) return [];
    return proj.steps.map((id) => itemsById[id]).filter((i): i is Item => Boolean(i));
  }, [itemsById]);

  // The scheduler's busy map: only load-bearing work counts against a day's capacity.
  // The prayer/tesbihat/wird day-flow frames the day, it doesn't fill it.
  const scheduledItems = useCallback((): Item[] =>
    Object.values(itemsById).filter((i) => i.day && i.status !== 'done' && isLoadBearing(i)),
  [itemsById]);

  const createProject = useCallback(
    (plan: ProjectPlan): { id: string; subtasks: Item[] } => {
      const seed = Date.now().toString(36);
      const { project, items } = flattenProjectPlan(plan, { idSeed: seed });
      upsertItems([project, ...items]);
      return { id: project.id, subtasks: items.filter((i) => i.category === 'step') };
    },
    [upsertItems],
  );

  const suggestWindow = useCallback((): Window => suggestCurrentWindow(timesRef.current, new Date()), []);

  const addCaptureTask = useCallback((task: CaptureTask): string => {
    // Always file to the backlog — the Scheduler now owns all placement.
    const id = 'cap_' + Date.now().toString(36);
    upsertItems([captureTaskToItem(task, id)]);
    return id;
  }, [upsertItems]);

  const scheduleItem = useCallback((id: string, input: { date: string; window?: Window; time?: string | null }) => {
    setItemsById((prev) => {
      const it = prev[id];
      if (!it) return prev;
      return { ...prev, [id]: { ...it, ...scheduledFields(input, timesRef.current) } };
    });
  }, []);

  const renameItem = useCallback((id: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setItemsById((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], title: clean } } : prev));
  }, []);

  /**
   * Persist a deletion everywhere so it never comes back: tombstone the ids (kept out of
   * the seed rebuild AND filtered from the cloud pull — this is what makes a delete stick
   * even if the cloud write below fails), and delete the rows from the cloud.
   */
  const commitDeletion = useCallback((ids: string[]) => {
    if (ids.length) setDeletedIds((prev) => { const next = new Set(prev); for (const id of ids) next.add(id); return next; });
    if (userId && cloudPulledRef.current === userId) deleteItems(userId, ids);
  }, [userId]);

  const deleteItem = useCallback((id: string) => {
    if (itemsRef.current[id]?.category === 'prayer') return; // prayers are never deletable
    setItemsById((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setFeedIds((prev) => prev.filter((f) => f !== id));
    commitDeletion([id]);
  }, [commitDeletion]);

  const deleteProject = useCallback((projectId: string) => {
    let killed: string[] = [];
    setItemsById((prev) => {
      if (!prev[projectId]) return prev;
      // project → milestones (parentId === projectId) → steps (parentId === milestoneId)
      const kill = new Set<string>([projectId]);
      for (const i of Object.values(prev)) if (i.parentId === projectId) kill.add(i.id);
      for (const i of Object.values(prev)) if (i.parentId && kill.has(i.parentId)) kill.add(i.id);
      killed = [...kill];
      const next: Record<string, Item> = {};
      for (const [id, it] of Object.entries(prev)) if (!kill.has(id)) next[id] = it;
      return next;
    });
    setFeedIds((prev) => prev.filter((f) => f !== projectId));
    commitDeletion(killed);
  }, [commitDeletion]);

  const scheduleToday = useCallback((id: string, window: Window = 'anytime') => {
    setItemsById((prev) => {
      const it = prev[id];
      if (!it) return prev;
      return {
        ...prev,
        [id]: {
          ...it,
          day: today,
          window,
          sortTime: addMinutes(windowBaseTime(window, timesRef.current), 10),
          status: 'pending',
        },
      };
    });
  }, []);

  const unschedule = useCallback((id: string) => {
    setItemsById((prev) => {
      const it = prev[id];
      if (!it) return prev;
      return { ...prev, [id]: { ...it, day: undefined, time: null } };
    });
  }, []);

  // Clean slate: rebuild the fresh seed in memory, clear local cache, and wipe the
  // user's cloud rows. Keeps language + session. The save effect re-persists the seed.
  const resetData = useCallback(() => {
    const { items, capturedIds } = buildSeed(lang, today);
    const byId: Record<string, Item> = {};
    for (const it of items) byId[it.id] = it;
    setItemsById(byId);
    setFeedIds(capturedIds);
    setDeletedIds(new Set());
    setCompletions(new Set());
    setAllRhythms(seedRhythms(today));
    setSummary(null);
    setPhase('idle');
    setLastPushedId(null);
    clearState(userId);
    if (userId) {
      deleteAll(userId);
      deleteDayState(userId);
    }
  }, [lang, today, userId]);

  const feed = useMemo(
    () => feedIds.map((id) => itemsById[id]).filter((i): i is Item => Boolean(i)),
    [feedIds, itemsById],
  );

  const value = useMemo<StoreValue>(
    () => ({
      today,
      phase,
      summary,
      feed,
      itemsForDay,
      childrenOf,
      getItem,
      capture,
      toggleDone,
      pushToTomorrow,
      undoLastPush,
      canUndoPush: lastPushedId !== null,
      projects,
      ideas,
      ideaToTask,
      ideaToGoal,
      backlogByArea,
      datedTasksByHorizon,
      currentStepOf,
      progressOf,
      projectMilestones,
      milestoneSteps,
      subtasksOf,
      scheduledItems,
      createProject,
      addCaptureTask,
      scheduleItem,
      renameItem,
      deleteItem,
      deleteProject,
      suggestWindow,
      scheduleToday,
      unschedule,
      resetData,
      ibadahCursors,
      readingLog,
      logReading,
      toggleWird,
      isWirdDone,
      wirdDoneOn,
      isCursorLoggedToday,
      streakOf,
      setCursor,
      focusSessions,
      startReading,
      startFocus,
      stopReading,
      stopFocus,
      discardReading,
      rhythms,
      rhythmsToday,
      saveRhythm,
      deleteRhythm,
      toggleRhythm,
      readingsSetup,
      setReadingsSetup,
    }),
    [
      phase,
      summary,
      feed,
      itemsForDay,
      childrenOf,
      getItem,
      capture,
      toggleDone,
      pushToTomorrow,
      undoLastPush,
      lastPushedId,
      projects,
      ideas,
      ideaToTask,
      ideaToGoal,
      backlogByArea,
      datedTasksByHorizon,
      currentStepOf,
      progressOf,
      projectMilestones,
      milestoneSteps,
      subtasksOf,
      scheduledItems,
      createProject,
      addCaptureTask,
      scheduleItem,
      renameItem,
      deleteItem,
      deleteProject,
      suggestWindow,
      scheduleToday,
      unschedule,
      resetData,
      ibadahCursors,
      readingLog,
      completions,
      logReading,
      toggleWird,
      isWirdDone,
      wirdDoneOn,
      isCursorLoggedToday,
      streakOf,
      setCursor,
      focusSessions,
      startReading,
      startFocus,
      stopReading,
      stopFocus,
      discardReading,
      rhythms,
      rhythmsToday,
      saveRhythm,
      deleteRhythm,
      toggleRhythm,
      readingsSetup,
      setReadingsSetup,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
