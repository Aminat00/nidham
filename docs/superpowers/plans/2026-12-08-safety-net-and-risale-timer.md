# Safety Net + Risale Reading Timer — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Back up all of Aminat's saved data every day (phone + Supabase), then give the Risale card a daily 50-page portion with a start/stop timer that logs pages and minutes.

**Architecture:** Pure logic in small tested modules (`backup.ts`, `focusLog.ts`, `ibadah.ts`); IO in `persistence.ts` / `backupsRepo.ts`; the store wires them in; one shared `RisaleToday` component renders on Today and on the Ibadah Risale card.

**Tech Stack:** Expo / React Native (web preview for UI checks), TypeScript, Jest (node env, pure logic only), Supabase.

**Spec:** `ROADMAP.md` (Now: Safety net; Next: Daily wird + Reading timer, merged for Risale by Aminat's go-ahead on 2026-12-08), ADR `docs/decisions/0007-estimate-cap.md`, `src/types/focus.ts`.

## Global Constraints

- Layout: `gap` + flex, no margin/padding hacks where gap does it. No visible scrollbars.
- UI copy shows computed data only, no motivational text. Every string in en / tr / ar.
- Timer never stops at the estimate. A session stopped with the day's portion unfinished has `outcome: 'abandoned'`.
- Elapsed time is computed from `startedAt`, never accumulated. Elapsed < 0 or > 12 h is a data error: `focusedMin: null`.
- A failed cloud upload never blocks or deletes the local copy.
- No commit trailer (`Co-Authored-By`) — user preference.

## Review Focus

1. App killed mid-reading → reopening shows the session still running with the true elapsed time (session persisted with `stoppedAt: null`).
2. Timer left running overnight → stop still logs the pages, but minutes are dropped (`focusedMin: null`), so minutes-per-page is not poisoned.
3. Pages that run past the last book → position stops at the end of the corpus; no crash, no wrap.
4. Saved data from before this change (no `focusSessions`) → hydrates and backs up fine.
5. Supabase `backups` table not created yet → Profile says "on this phone only"; local copies still rotate.

---

### Task 1: Backup format (pure)

**Files:** Create `src/state/backup.ts`, `src/state/backup.test.ts`. Modify `src/state/persistence.ts` (add `focusSessions?: FocusSession[]` to `PersistedState`).

**Interfaces — Produces:**
- `interface Backup { format: 'nidham-backup'; version: 1; createdAt: string; state: PersistedState }`
- `makeBackup(state: PersistedState, createdAt: string): Backup`
- `parseBackup(raw: unknown): PersistedState` — accepts a JSON string or object; throws `Error` on anything that is not a v1 Nidham backup with `overrides` object, `captures` + `feedIds` arrays, and (if present) array `completions` / `readingLog` / `focusSessions` / `deletedIds`.
- `backupCounts(s: PersistedState): { items: number; ticks: number; readings: number; sessions: number }` — items = captures + override keys.

- [ ] Tests: round trip through `JSON.stringify` keeps counts and deep-equals the state; old-shape state (no optional fields) round-trips; rejects `'not json'`, `'{}'`, wrong `format`, `version: 2`, `captures: 'x'`.
- [ ] Implement, run `npx jest src/state/backup.test.ts`, commit.

### Task 2: Backup storage, daily auto-backup, Profile row

**Files:** Modify `src/state/persistence.ts`; create `src/data/backupsRepo.ts`, `supabase/migration-2026-12-08-backups.sql`; modify `src/state/store.tsx` (hydrate effect), `src/screens/ProfileScreen.tsx`, `src/i18n/ibadahStrings.ts`.

**Interfaces — Produces:**
- persistence: `interface StoredBackup { backup: Backup; cloud: boolean }`; `loadLocalBackups(userId?): Promise<StoredBackup[]>` (newest first); `saveLocalBackup(entry, userId?)` keeps the newest 7 under `nidham.backups.v1.<userId|local>`.
- backupsRepo: `runBackup(state, userId, nowISO): Promise<StoredBackup>` (local always, cloud insert into `backups` when signed in); `backupIfDue(state, userId, today, nowISO)` runs only when the newest local backup's date (first 10 chars of `createdAt`) is before `today`.
- SQL: `public.backups (id uuid pk default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, created_at timestamptz not null default now(), data jsonb not null)`, RLS "backups are self-owned" like `items`.
- store: in the hydrate effect, `if (persisted) backupIfDue(persisted, userId, today, nowISO())` — snapshots data as it was when the app opened.
- Profile: a "Backup" block: last backup time + "phone and cloud" / "this phone only", and a "Back up now" button (`runBackup(await loadState(userId) ?? empty, …)`).

- [ ] Implement; `npm run typecheck`; check Profile in the web preview; commit.
- Restore UI is skipped on purpose: `parseBackup` + `saveState` is the restore path; add a button when a restore is ever needed.

### Task 3: Reading math (pure)

**Files:** Modify `src/data/ibadah.ts`; create `src/data/ibadah.test.ts`.

**Interfaces — Produces:**
- `RISALE_PER_DAY = 50`; `CURSOR_DEFS.risale.cadence = { kind: 'steady', perDay: RISALE_PER_DAY }`.
- `interface Span { book?: number; from: number; to: number }`
- `advanceBy(key: CursorKey, pos: CursorPos, pages: number): { pos: CursorPos; spans: Span[] }` — Risale crosses books; other cursors behave like today's `advance` (capped at the segment, Hizb cycle resets).
- `todayPortion(log: ReadingEntry[], pos: CursorPos, today: string, perDay = RISALE_PER_DAY): { start: CursorPos; end: CursorPos; read: number; target: number }` — `start` = lowest (book, from) of today's Risale entries, else `pos`; `end = advanceBy('risale', start, perDay).pos`; `read` = Σ(to − from) of today's Risale entries.

- [ ] Tests (Kastamonu = book 4, 268 pp; Muhâkemât = book 14, 172 pp): `{4,200}+50 → {4,250}`, one span; `{4,250}+50 → {5,32}`, spans `[{4,250,268},{5,0,32}]`; `{4,218}+50 → {5,0}`; `{14,160}+50 → {14,172}`; khatm `{0,600}+10 → page 604`; hizb `{0,170}+10 → {0,0}`; `todayPortion` with no entries, with one entry today, with a cross-book pair today, ignoring yesterday.
- [ ] Implement, run `npx jest src/data/ibadah.test.ts`, commit.

### Task 4: Focus log (pure)

**Files:** Create `src/state/focusLog.ts`, `src/state/focusLog.test.ts`; modify `src/types/focus.ts` (add `pages?: number | null`, update the "nothing imports this yet" note).

**Interfaces — Produces:**
- `startSession(itemId: string, nowISO: string, window: Window, day: string, estimateMin: number | null): FocusSession` (`pausedMs: 0`, `interruptions: 0`, `stoppedAt: null`)
- `stopSession(s: FocusSession, nowISO: string, pages: number | null, outcome: FocusOutcome): FocusSession`
- `elapsedMin(s: FocusSession, nowISO: string): number`
- `runningSession(list: FocusSession[]): FocusSession | undefined`
- `minutesPerPage(list: FocusSession[], itemId: string): number | null` — Σ focusedMin / Σ pages over stopped sessions with `pages > 0` and non-null `focusedMin`.

- [ ] Tests: 25-minute stop → `focusedMin 25`; clock went back → `null`; 13 h → `null`; pages kept; `minutesPerPage` = 1.8 for (60 min, 30 pp) + (30 min, 20 pp), ignores running / null / zero-page sessions, `null` when none; `runningSession` finds the open one.
- [ ] Implement, run tests, commit.

### Task 5: Store + RisaleToday UI

**Files:** Modify `src/state/store.tsx`, `src/screens/TodayScreen.tsx`, `src/screens/IbadahScreen.tsx`, `src/i18n/ibadahStrings.ts`; create `src/components/RisaleToday.tsx`.

**Interfaces — Consumes:** Tasks 3–4. **Produces (StoreValue):**
- `focusSessions: FocusSession[]`, persisted.
- `logReading` uses `advanceBy` (one `ReadingEntry` per book span, accumulating per day/book as today).
- `startReading(key: CursorKey)`, `stopReading(pages: number)` (logs pages, stops the session; `completed` when today's portion is reached), `discardReading()`, `setCursor(key, pos)`.

**RisaleToday:** today's `read / 50`, portion "Book p. X → p. Y" (names the next book when it crosses), minutes-per-page and "≈ N min left" once known, Start → running "Reading · 12 min" + Stop → pages input prefilled with what's left today, live "→ p. Z" preview, Save / Discard. "Change position" opens book `Dropdown` + page input. Ticks the display every 30 s only to re-render. Shown at the top of Today and in place of the stepper on the Ibadah Risale card.

- [ ] `npm run typecheck` and full `npx jest`.
- [ ] Web preview: set position to Kastamonu, start, stop with pages, see the portion and log update; reload mid-session and see it still running.
- [ ] Commit; update ROADMAP (Safety net done; Risale + timer done; remaining wird items next).
