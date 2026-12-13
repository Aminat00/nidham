<!--
STATUS: DRAFT — brainstorm output, NOT an approved spec.
Produced 2026-09-30 by an 18-agent workflow: 6 code readers → 4 independent architects
(agentic-kernel, event-ledger, rhythm-engine, pragmatic-migration) → 3 judges → synthesis →
3 adversarial refuters (57 objections) → revision. Spot-checked against branch
phase-a-brain-fuel @ 8c2186d (STT auth, Today caps, jest scope, Tavily, direct-mode key,
autoScheduleProject). Model ids / API params in §6 and cost in §13 must be re-verified
against the claude-api skill before Step 4.
The approved spec, once decisions are made, goes to docs/superpowers/specs/.
-->

# Nidham architecture brief, revision 2: Ledger, Frame, Signals, Clerk

> **Roadmap (2026-11-02).** This is the technical annex to the October design. What's being built is tracked in [ROADMAP.md](../../../ROADMAP.md). One change: the day now runs from Maghrib to the next Maghrib, not Fajr to Fajr.

Revised 2026-09-30 against branch `phase-a-brain-fuel` (HEAD 8c2186d) after three refutation passes. The base is unchanged (agentic kernel, cheap migration, day-transition model, append-only history). What changed in this revision, in one paragraph: the server never writes items (one writer per device); "user decides" is now verifiable in code, not a string the model writes; capacity is information, never a gate; capture is stateless (no threads until the interview); kinds shrink from 15 to 6; finance and reading history are events, not items; the evening plan is anchored to a slot she picks (meeting end or day close) and is cheap to do; Today has a permanent attention strip so a skipped plan does not mean silence; the morning transition is honest about what the app can see; server push is specified as a real subsystem in Step 7, while Step 3 covers the gap with a 7-day local queue; paper and calendar move into Step 3. Every objection is answered in the appendix.

Plain-English glossary:
- **Kernel** = small pure TypeScript functions (no React, no network) that hold the rules.
- **Ledger** = the `items` table (mutable) plus an append-only `events` table (facts with timestamps, never edited).
- **Frame** = the day as five prayer windows plus her real commitment blocks, in minutes.
- **Signals** = the bring-back engine: a pure function that says what should come back, when, and why.
- **Clerk** = the one Claude agent that does filing. It never decides, and the reducer can prove it.

---

## 1. How the system is settled today (honest)

**What exists and works**
- One data shape. Every stored thing is an `Item` (`src/types/item.ts:55-101`), told apart by `category` (8 closed values, `item.ts:10-18`, CHECK at `supabase/schema.sql:33`), `area` (7 values, `item.ts:25-32`) and `window` (9 values, `item.ts:35-44`).
- Local-first persistence: one AsyncStorage blob per user (`src/state/persistence.ts:20-42`), then a full-set upsert to Supabase `items` after a 600 ms debounce (`src/state/store.tsx:302-319`, `src/data/itemsRepo.ts:62-71`). Only task/errand/project/milestone/step rows sync; prayers, tesbihat, wird, completions, ibadah cursors and the reading log are local-only (`store.tsx:47-48`, `persistence.ts:37-41`).
- The DB trigger `items_touch` overwrites `updated_at = now()` on every UPDATE (`schema.sql:70-80`), so today the client's own timestamps never survive a write.
- Prayer times come from the Aladhan HTTP API for today only (`src/data/prayerTimes.ts:74-116`, `App.tsx:94-96`). Location is device GPS via `expo-location`, raced against a 3 s timer, with an Istanbul fallback (`src/data/PrayerTimesContext.tsx:21-38`, `prayerTimes.ts:17`); pinned demo times when the fetch fails (`src/data/demo.ts:42-48`).
- Windows have no start or end, only a representative time (`src/state/schedule.ts:26-38`). Today draws only children whose `window` equals a prayer key (`src/screens/TodayScreen.tsx:377`), so `anytime` and `morning` items are counted but never shown.
- Capture works. Text or voice goes to `runCaptureAgent` (n8n webhook or direct OpenAI), lands unscheduled as `cap_<ts>` with a sanitised `estimateMin` (`schedule.ts:63-85`), and is scheduled only on a spoken time signal (`src/screens/CaptureScreen.tsx:75-85`, `parseDayHint` at `schedule.ts:100-114`, English only). The project interview and the placement agent follow the same shape (`src/agent/run*Agent.ts`).
- 90 tests pass, all on pure `.ts` modules. Jest matches only `src/**/*.test.ts` (`jest.config.js:9-10`), so `store.tsx` (752 lines), `auth.tsx`, `settings.tsx` and every screen are untestable today.

**What is proven broken (root cause, 2026-09-27)**
- Nothing fires on its own. No notification code, no notifications dependency in `package.json`. The app waits to be opened. The only "wake" signal it can see is its own foreground (`src/state/clock.tsx:34`).
- `pushToTomorrow` hides an item permanently: `status: 'pushed'` (`store.tsx:427-437`), `itemsForDay` filters pushed (`store.tsx:457`), nothing resets it.
- No `createdAt`, no push count, no raw sentence, no deadline path (capture prompt forbids dates, `src/agent/captureSystemPrompt.ts:24`), no recurrence for user items, no non-task kinds.
- Day boundary is local midnight (`clock.tsx:24-42`), so her 1 am Isha lands on the wrong day.
- Two caps disagree: `LOAD_CAP=3` counts items (`schedule.ts:87`), `DEEP_CAP=3` counts deep items (`TodayScreen.tsx:308`); Today sums minutes by regex over `note`, not `estimateMin` (`TodayScreen.tsx:311-318`).
- The agents are four stateless HTTP calls. n8n workflows are Webhook → Code → HTTP → Parse chains with no tool, memory or agent node; their prompt copies have drifted from the TS source in every export; Tavily fires unconditionally with a placeholder key; every failure collapses to `console.warn` plus a silent fallback. Direct mode would ship the key in the bundle and is split across two providers with one key (`src/agent/runAgent.ts:103-110` vs `runCaptureAgent.ts:89-93`). The STT webhook is called with no auth header (`src/voice/transcribe.ts:60`) and returns `''` on any failure (`:45, :63, :67`), so a failed transcription loses the thought.
- The project interview lives in React refs on `CaptureScreen` and dies on a tab switch (`CaptureScreen.tsx:50-51`, `App.tsx:44-52`). After a plan lands, `autoScheduleProject` places steps across 7 days with no user signal (`CaptureScreen.tsx:66-71`).
- The `profiles` table exists and is never used (`schema.sql:7-17`).
- Ibadah is a parallel keyspace: Today ticks `x_quran|date`, the Ibadah screen writes `ib_khatm|date`, and neither reads the other (`seed.ts:116-119`, `store.tsx:380, 408`). No ibadah item carries minutes (`src/data/ibadah.ts:58-67, 79`).

Summary: Nidham is a good memory for tasks, a weak memory for everything else, and not a guide.

---

## 2. What the new framing changes (the delta)

Her problem statement adds four things the current design never had to hold:

1. **One inbox for everything in her head**: chores, Qur'an and Risale reading, salah, projects, ideas, money, self-care. Capture today has two outcomes. It needs a `kind` per entry, and one sentence may become several entries.
2. **Salah as the frame, not a row.** Real window bounds, real minutes, her real commitments (work 17:00-01:00, the ~18:30 meeting, sleep after Fajr) subtracted first. Prayers completable and protected.
3. **Honest tracking.** "How much am I reading", "how far is this project", "how many times did I push this" are counts over a history that survives a phone swap. That history is local-only today.
4. **An LLM integrated now, as an agent that does clerical work only.** Every model action is a typed command the kernel validates. "User decides" must be checkable by the reducer, which means the model may never supply the evidence for its own permission.

The root-cause finding adds the fifth: **things must come back at the moment of action**, at the two transitions she loses (end of work → next morning, awake → first minute of work), and at the five prayers.

What does not change: `Item` stays the record; screens talk only to `StoreValue` (`store.tsx:55-127`); Supabase stays the backend with RLS; local-first stays; no fluffy copy; no new navigation library.

---

## 3. The kernel

One kernel: `src/kernel/` (later a `shared/` folder with no React Native imports, so the phone and Deno can both import it). Four parts, all pure, all under the existing jest config.

**3.0 Types (the ten lines that remove most ambiguity).**
```
State   = { items: Record<id, Item>; cursors: Record<CursorKey, Cursor>;
            commitments: Commitment[]; profile: Profile; deleted: Set<id>;
            exempt: { from: IslamicDay; until: IslamicDay }[];
            recentEvents: Event[] }            // last 90 days, for stats and signals
Command = { type: string; at: ISO; islamicDay: IslamicDay;
            source: 'user' | 'clerk' | 'fallback' | 'system';
            basis?: 'user-said' | 'user-tap' | 'user-accepted';
            evidence?: { captureId: string; phrase: string } ; ...fields }
apply(state, command) -> { state; events: Event[]; error?: ReducerError }
```
Completions and the reading log are no longer state slices; they are events. The store derives `isDone(id, day)` and streaks from `recentEvents`.

**3.1 Reducer.** `apply` holds every mutation. Each `setItemsById(prev => ...)` closure in `store.tsx` becomes a case: `toggleDone` (374-389), `logReading` (397-409), `pushToTomorrow` (427-437), `scheduleItem` (560-566), `scheduleToday` (613-628), `deleteProject` (596-608), `createProject`, `addCaptureTask`, plus new `file`, `refile`, `merge`, `place`, `pray`, `exempt`, `skip`. Items stay a mutable table; the reducer appends events. Golden test in Step 1: a fixture built from her real AsyncStorage blob, and `apply` must reproduce today's `toggleDone`/`pushToTomorrow`/`scheduleToday` results before any behaviour change.

Invariants, enforced by the reducer, not by prompts:
- Prayers cannot be deleted or moved.
- `place` requires `basis`. **`'user-said'` is verifiable**: the command must carry `evidence.phrase`, the reducer checks that the phrase is a substring of the capture's `raw_text`, and the kernel itself resolves the phrase to a day and window with `parseDayHint`/`parseExactTime` (extended to tr/ar, Islamic-day aware). If the phrase does not resolve, the reducer returns `no_user_signal` and the item stays unplaced. The model never sends a `day`. `'user-tap'` and `'user-accepted'` can only come from `source: 'user'` commands, which the app creates from a tap.
- `set_deadline` works the same way: `dueDate` is resolved by the kernel from a quoted phrase in `raw_text`. No invented dates, ever.
- **Capacity is information, never a gate.** A user-placed item always lands. The `placed` event records `overCapacityBy: N` when the window's free minutes are exceeded, and Today shows "Asr: 95 min placed / 60 free". Only `fill` (the automatic placer) is bound by free minutes. There is no `override` flag.
- Every event carries `source`.
- A pushed item re-arms to `pending` on its new day and `pushCount` increments. Nothing hides.
- Per-kind policy lives in one small table (section 5). It replaces `DAYFLOW_CATS`/`isSynced` (`store.tsx:47-48`) and `LOAD_CATEGORIES`/`isLoadBearing` (`schedule.ts:97-98`).
- When a clerk command is rejected, the error goes back to the model as the `tool_result`. The model may retry that one call once with different arguments. If it fails again, the raw sentence is filed as `unfiled` and the card says "Could not file: <reason>". Rejection is never silent.

**3.2 Frame.** `windowBounds(window, timesForDay)`, `freeMinutes(day, window, state)`, `islamicDay(now, fajr)`, `transitionsFor(day, commitments, profile)`. Windows are the five prayers: fajr = Fajr → Dhuhr, dhuhr = Dhuhr → Asr, asr = Asr → Maghrib, maghrib = Maghrib → Isha, isha = Isha → next Fajr. Plus one non-window value, `anytime`, which is a bucket of its own on the spine ("Anytime today"), counted against the day's total, not against any window. The legacy `morning/afternoon/evening` values are rewritten once in Step 1 (morning → fajr, afternoon → dhuhr, evening → isha) by the blob importer and one SQL update; the CHECK constraint shrinks to six values. No resolver survives in the code. This also removes the two night inconsistencies (`suggestCurrentWindow` vs `windowForTime`, `schedule.ts:41-50` vs `:137-147`).

Day keys: `Item.day` and `dueDate` are Islamic-day keys everywhere in the kernel. The label of an Islamic day is the civil date of its Fajr. So 02:00 on 2 Oct is still day `2026-10-01`. Task detail and `MonthCalendar` show civil dates but store the Islamic key; "tomorrow" said at 00:30 means current Islamic day + 1; the `.ics` feed exports real clock times. A test covers a placement made at 02:00.

Transitions are first-class events: `window.enter(key)` ×5, `app.open`, `work.start`, `meeting.end`, `day.close`, `day.rollover`. Her defaults: `work.start` = Work commitment start (17:00), `meeting.end` = meeting commitment end, `day.close` = Work commitment end (01:00), `day.rollover` = Fajr. `app.open` is honest: the first app foreground after `profile.wake_from` on that Islamic day. The app cannot see a device unlock; the morning ladder in section 7 does not pretend otherwise.

Commitments crossing rollover: a commitment whose `end_hhmm < start_hhmm` spans Fajr (sleep 04:30-10:00, work 17:00-01:00). It is charged against the windows it overlaps on each side. `days int[]` uses ISO numbering (1 = Monday … 7 = Sunday); the editor renders the week starting Saturday. Clock-anchored commitments live inside whichever window contains them that day (17:00 is Asr in summer and Maghrib in winter); `work.start` is a clock transition, not a window chip, and "the item placed in the window containing work.start" is computed per day.

**3.3 Signals.** `signals(state, now, frame) -> Signal[]`, each `{ id, trigger, at, items[], reason }`. `id = hash(trigger, islamicDay, sorted itemIds)` so local notifications can be pruned and re-scheduled without duplicates and `notify.fired` is idempotent. `reason` is built from numbers only.

One ranking used everywhere (snapshot, attention strip, Evening Plan, T3 fallback):
```
signalWeight(item, now) =
    3 · deadlineTerm      // 14d→0.2, 7d→0.5, 3d→0.8, 1d→1, overdue→1.5
  + 1 · min(pushCount, 5) / 5
  + 1 · min(ageDays, 30) / 30      // never placed
  + 1 · areaTerm        // kalb 1, ceset .8, hane .6, mahalle .4, maiset .2
  + 0.5 · recurrenceOverdueTerm   // days past due / interval, capped 1
  − 0.2 · (estimateMin > 90 ? 1 : 0)
```
Ideas (`kind: 'idea'`) never produce a signal except T7 at 30 days. The weights are constants in `kernel/signals` so they can be tuned with data; the formula is written here so nothing is hidden.

**3.4 Stats.** `stats(events, items, range)` returns every number the UI shows. Section 9.

Helpers: `recurrence.nextDue(rule, lastDone, day)`, `snapshot.build(state, frame)`, `fill.plan(day, state)` (deterministic scored fill with one reason per line).

**Fill score** (the other ranking, only for "Plan it for me"): per window, greedy by `2·deadlineTerm + 1·energyFit + 1·areaBalance + 1·areaTerm`, where `energyFit` is 1 for deep in fajr/dhuhr and 0.5 elsewhere, and `areaBalance` is 1 minus that area's share of the week's placed minutes. Never exceeds `freeMinutes`; leaves 20% slack; reason string per line ("due in 3 d · deep · Dhuhr has 90 free").

---

## 4. Modules and boundaries

| Module | Owns | Exists today | Reuse / replace |
|---|---|---|---|
| `kernel/types` | State, Command, Item (widened), Event, Commitment, Cursor, Recurrence, Signal, Snapshot, `KIND_POLICY` | partial | `src/types/item.ts:55-101` is the base. `src/agent/*Contract.ts` retire in favour of tool schemas. |
| `kernel/reducer` | `apply`, all mutations, invariants, verifiable `basis` | partial | Lifts closures from `store.tsx`; keeps `captureTaskToItem` (`schedule.ts:63-85`), `flattenProjectPlan` (`src/state/flattenProject.ts:21-81`), `advance` (`src/data/ibadah.ts:126-139`). |
| `kernel/frame` | window bounds, free minutes, Islamic day, transitions, commitment overlap | partial | Keeps `hhmmToMin`, `addMinutes`, `windowBaseTime`, `suggestCurrentWindow` from `schedule.ts`; deletes the duplicate in `TodayScreen.tsx:38-65`. |
| `kernel/parse` | `parseDayHint`, `parseExactTime`, date regex, tr/ar keywords, Islamic-day aware | partial | `schedule.ts:100-134` plus `triage.ts:41` keywords. This is what makes `'user-said'` checkable. |
| `kernel/recurrence` | daily / weekdays / everyN / weekly / monthly, preferred window, minutes, `paused_until`, virtual occurrences | no | Generalises `buildSeed` (`src/data/seed.ts:90-128`) and ibadah cadences (`ibadah.ts:69-93`). `setCadence` lands here. |
| `kernel/signals` | triggers, `signalWeight`, reasons, signal ids | no | Deadline label in `TodayScreen.tsx:238-248` moves here. |
| `kernel/fill` | deterministic scored fill, runs on the phone | partial | Replaces `localSchedule` count cap (`schedule.ts:164-188`). Never runs without a button press. |
| `kernel/stats` | every computed number | partial | `projectProgress`/`currentStep` (`src/data/projects.ts:40-68`) survive; the 35-day loop in `ConsistencyCard.tsx:57-80` and load maths in `TodayScreen.tsx:304-367` move here; two streak definitions (`store.tsx:420-425` vs `ConsistencyCard.tsx:64-70`) collapse to one. |
| `kernel/snapshot` | deterministic clerk context, 2-3k tokens, includes last 10 landed entries with ids and `possibleDuplicates` | partial | Replaces `AgentContext` (`src/agent/contract.ts:26-32`) and the two builders (`CaptureScreen.tsx:54-59`, `store.tsx:342-355`). |
| `prayer-times` | adhan-js offline calculation for 7 days; device location primary, `profiles` last-known fallback | partial | `fetchPrayerTimes` (`prayerTimes.ts:74-116`) and the demo times are deleted. `resolveCoords` (`PrayerTimesContext.tsx:21-38`) stays. A unit test compares adhan-js against a fixture week of known Riyadh times. |
| `data/ledger` | items repo with dirty-row upsert and per-row `updated_at` merge; events repo (SQLite locally, Postgres remotely, pull by `received_at`); cursors repo | partial | Keeps `supabase.ts`, `itemsMap.ts` COLUMNS guard. `saveAll` (`itemsRepo.ts:62-71`) is rewritten, not kept. `persistence.ts` keeps the small blob (profile, cursors, schemaVersion) and stops holding history. |
| `agent/tools` | strict JSON-schema tools, each mapped 1:1 to a reducer command | no | `captureSystemPrompt.ts` and `projectSystemPrompt.ts` rules become tool descriptions plus one system prompt. `unwrap.ts` and `scheduleSystemPrompt.ts` are deleted. |
| `agent/runtime` (Edge Function `clerk`) | tool loop, provenance, fallbacks, rate limit, usage log; **read-only on items and events**; returns commands | no | Modules: `auth`, `snapshot`, `loop`, `validate`, `fallback`, `limits`, `usage`. Replaces all four `run*Agent.ts`. |
| `notify` | local scheduling from `signals()` 7 days ahead, pruned under the 64 cap; 48 h "not opened" nudge; notification actions; quiet hours; ceiling per day; in-app badge when denied; web no-op | no | New dependency `expo-notifications`; development build required. |
| `tick` (Edge Function, Step 7) | service-role job invoked by pg_cron + pg_net; per-user prayer times; runs `signals()`; dedupes on `notify.fired`; posts to Expo push | no | Reads items and events; writes only `notify.fired`. |
| `ics` (Edge Function, Step 3) | read-only feed of tomorrow's placements as `.ics` | no | One function over `placed` events. |
| `transcribe` (Edge Function, Step 4) | Whisper behind the user's JWT; audio already in Storage | no | Replaces the open n8n STT webhook. |
| `ui/screens` | Today (spine, attention strip, prayer checkbox, From-last-night, Anytime bucket), Evening Plan, Focus (minimal), Capture, Tasks, Ibadah, Muhasaba (later), Profile | partial | All current screens survive; `StoreValue` becomes `dispatch(command)` plus selectors. |

Dependency direction: screens → kernel + ledger; runtime → kernel (read) ; notify → kernel/signals; nothing imports React from the kernel. **Item write protocol: only the phone writes `items`.** The server writes its own tables only (`threads`, `clerk_turns`, `notify.fired` events). Two phones merge per row on `updated_at`.

---

## 5. Data model (concrete)

**Kinds (6, not 15).** `task | project | milestone | step | routine | idea`. Errand is a task in area hane (legacy `category: 'errand'` maps there). Chores, self-care, tesbihat and wird are `routine` (recurring, with minutes, optional subtasks). Notes are ideas. A pasted Slack or Linear message is a task with `url`. Finance is an event, not an item. Reading cursors are the `cursors` table. Prayers are code-seeded rules, never rows.

**KIND_POLICY** (the whole table):

| kind | consumesMinutes | showsOnSpine | recurs |
|---|---|---|---|
| task | yes | yes | no |
| project | no (steps do) | no | no |
| milestone | no | no | no |
| step | yes | yes | no |
| routine | yes | yes | yes |
| idea | no | no | no |

`syncs` is gone: every item syncs. `autoApplyFromClerk` is gone as a flag: only `log_routine` and finance `spent` auto-apply, and both are reversible from the card.

**Item** (`items` table, mutable; every column additive, pattern `supabase/migration-2026-07-28-estimate.sql`):
- `kind text` added; `category` is frozen (never written once `kind` exists) and dropped in a later migration.
- `area` migrates to `kalb | ceset | hane | mahalle | maiset` in one step with a data-driven legacy map (spiritual → kalb, personal/chore/admin/errand → hane, project → maiset, self-dev → maiset, health → ceset).
- `prayer_window`, `urgency`, `energy`, `sort_time` stay NOT NULL with neutral defaults for non-scheduled kinds (`anytime`, `someday`, `light`, `12:00`); `KIND_POLICY.showsOnSpine` hides them. This avoids the type ripple through `childrenFor`, `bySortTime`, `rowToItem` (`itemsMap.ts:44-51`) and the `Required<Item>` fixture.
- `created_at`, `updated_at` mapped through COLUMNS (`schema.sql:54-55`); `completed_at`, `push_count int default 0`, `raw_text`, `source`, `capture_id text`, `deleted_at`.
- `due_date` wired; `deadline_phrase text` stores the quoted words that produced it.
- `recurrence jsonb`: `{ freq, interval?, byWeekday?, window, estimateMin?, pausedUntil? }`.
- `subtasks jsonb` `[{ id, title, done }]` on tasks and routines: never scheduled, never counted in minutes.
- `url text` (optional link for pasted work). No `external_ref`, no `workItem`.
- `photo_asset_ids text[]` arrives in Step 3 with the plan-photo consumer.
- Unique index `(user_id, capture_id, entry_index)` makes filing idempotent.
- Trigger `items_touch` becomes conditional: `if new.updated_at is null or new.updated_at <= old.updated_at then new.updated_at = now()`. The client sends its own `updated_at`; upserts send only dirty ids; pull compares per row `remote.updated_at > local.updated_at`. A node test with two fake devices covers it.

**events** (append-only):
```
events (
  user_id uuid, id text,            -- client ULID via expo-crypto; PK (user_id, id)
  at timestamptz,                    -- client time, for ordering and Islamic-day bucketing
  received_at timestamptz default now(),  -- server time; pull cursor uses this
  islamic_day date, window text,
  type text, subject text null, payload jsonb, source text,
  capture_id text null
)
index (user_id, received_at); RLS auth.uid() = user_id
```
Local storage is `expo-sqlite`, not the AsyncStorage blob (Android's 6 MB cap would be hit within a year). The store keeps the last 90 days in memory.

Event types are introduced with their first consumer. Step 1 writes exactly: `captured`, `filed`, `placed`, `pushed`, `done`, `undone`, `prayed`, `read`, `exempt`. Step 3 adds `plan.made`, `notify.fired`, `notify.opened`, `focus.started`, `focus.stopped`, `skip`. Step 4 adds `refiled`, `merged`, `clerk.turn`. Step 5 adds `spent`, `cycle.completed` (derived when a `read` reaches the corpus total, stored so the count is cheap). `done` covers routines too (subject kind on the event); there is no `routine.done`.

Pull on every foreground: `events where received_at > cursor`. So if the phone's request to the clerk times out after the server logged usage, nothing is lost; and if a second device filed something, the first learns on its next open.

**threads** (Step 6, interview only) `(id, user_id, status 'open'|'running'|'closed', messages jsonb, turn_count, created_at, updated_at)`. `messages` is Anthropic `MessageParam[]`, append-only, including `tool_use`, `tool_result` and `thinking` blocks. There are no capture threads and no evening threads.

**commitments** `(id, user_id, title, area, days int[], start_hhmm, end_hhmm, tz text, minutes int null)`. Default meeting row: `18:30 Asia/Riyadh`, 60 min, until she confirms which side is fixed (decision 3). Saudi has no DST; if the meeting is fixed in US time it drifts by an hour twice a year and `tz` handles that once she says so.

**profiles** finally used: `lang, lat, lng, coords_source ('device'|'manual'), calc_method, tz, wake_from, quiet_from, quiet_to, fajr_cutover date, notify_prefs jsonb, push_ceiling int default 6, mode`.

**cursors** `(user_id, key, seg, page, cadence jsonb, cycle_count int, minutes_per_page numeric, updated_at)`. Reading history is `read` events. Cursor exists once.

**push_tokens** (Step 7) `(user_id, device, token, platform, updated_at)`.

**RLS and indexes**: every new table gets `auth.uid() = user_id` for all four verbs and an index on `(user_id, updated_at)` or `(user_id, received_at)`. Written into each migration file, not assumed.

**Local blob** gets `schemaVersion` and an upgrade step in `loadState` (`persistence.ts:44-51`). The importer is tested against a fixture built from her real blob.

**Fajr cutover.** `profiles.fajr_cutover` stores the Islamic day the boundary changed. Completion keys before it keep their calendar day; after it use `islamicDay(at, fajr)`. Streak walk: a day D before the cutover and D+1 after it are treated as consecutive even if the cutover day itself has two half-days.

---

## 6. Agent runtime

**Where it runs.** One Supabase Edge Function `clerk` (Deno) importing `shared/kernel`. The phone POSTs `{ captureId, utterance, mediaRef?, lang, pendingEvents[] }` with the user's JWT. The function verifies the JWT, loads rows under RLS, folds in `pendingEvents` (so the snapshot includes things the phone has not synced yet), builds the snapshot, runs the tool loop, **validates** every tool call through the reducer (dry run, same code), and returns `{ commands, source, usage, error? }`. **It writes nothing to `items` or item events.** The phone applies the commands with its local reducer, which appends the events and syncs as usual. There is exactly one writer of items per device, so the full-set-upsert race in today's code cannot recur, and Step 4 needs no server-side merge at all.

Item ids are derived: entry `n` of capture `c` is `cap_<c>_<n>`. The rules-first filing on the phone and the clerk's filing produce the same ids. `refile(captureId, entries)` replaces rules-filed entries unless a `source: 'user'` event has touched them since (rename, place, done): then the clerk's version becomes a `refile.proposed` chip with a before/after diff, applied only by tap. This is also the retriage rule.

**Model and API.** `claude-opus-5-5` for every route to start. Thinking is always on and cannot be disabled; depth is `output_config.effort`: `low` for capture, `medium` for interview. Tools use `strict: true` with `tool_choice: auto` and a prompt line naming the expected tool; never forced `tool_choice` (400 on this model). `fallbacks: 'default'` with beta `server-side-fallback-2026-07-01`; `stop_reason: 'refusal'` is handled like any other fallback. Web search is the server tool `web_search_20260209`, `max_uses: 3`, interview only. Mid-conversation operator instructions are `{ role: 'system' }` messages in `messages[]`. Do not route capture to Haiku 4.5 (different API shape, model-scoped cache). Sonnet 5.5 for capture is a data-driven option after two weeks of logged usage. Cost estimate is in section 13.

**Prompt caching, corrected.** Capture is stateless, so the request is: tools → frozen system prompt (one breakpoint, 5-minute TTL) → the live snapshot as the single user block → the utterance. Nothing follows the snapshot, so its churn invalidates nothing. Interview threads freeze the snapshot at thread open; deltas arrive as `tool_result` or a system message. There is no live-API test in CI; usage is logged per turn and shown in Profile from Step 4, and `cache_read_input_tokens` is checked by hand in week one. Move to the 1-hour TTL only if the log shows 3+ turns per hour.

**Tool surface, Step 4 (capture, stateless):**
- `file_entries({ captureId, entries: [{ kind, title, area, energy?, estimateMin?, urgency?, deadlinePhrase?, timePhrase?, recurrence?, subtasks?, note?, parentId?, existingId?, cursorKey?, pages?, amount?, currency?, finCategory? }] })`. One sentence may become several entries. `deadlinePhrase` and `timePhrase` are quoted words; the kernel resolves them or rejects. `existingId` makes it a correction ("no, that's hane"). Finance entries append `spent` events. Reading entries append `read` events on the cursor.
- `place_item({ itemId, timePhrase })` → the kernel resolves the phrase to `day`/`window`/`time` or returns `no_user_signal`. The model never picks a day.
- `log_routine({ routineId, count?, minutes?, day })`.
- `set_commitment({ title, days, start, end, tz, minutes? })` so "I have a standing meeting at 6:30" becomes a commitment row.
- `merge_into({ itemId, existingId })`: appends `merged`, carries `pushCount` and age from the older item, keeps both raw sentences.

That is five tools. No `reply`: the capture route has no text channel; the landed card is computed from events ("task · hane · 20 min · tomorrow after Asr · filed by model"). No `set_deadline`/`set_recurrence` (fields on `file_entries`). No `set_preference` (Profile controls; a spoken shortcut is later). No `query_state`: the snapshot carries what capture needs, including `possibleDuplicates` computed deterministically before the model runs (normalised-token similarity per language against all open items, top 3). Ambiguity is filed as the best guess with the raw sentence kept and a one-tap re-file; the clerk never asks questions in capture.

**Tool surface, Step 6 (interview thread):** adds `ask_user({ questions[] })` (at most 2 per thread; then the runtime injects "produce the plan now with what you have"), `create_project_plan({ title, area, milestones })` (reducer enforces one `startHere`, no dates in titles; **the plan lands as unplaced items**, `autoScheduleProject` is gone, and the plan card offers a window chip for the `startHere` step only), `web_search`. The assistant's text block is the reply; it is eval-checked for sentiment (below). Recommendations are allowed only after an explicit "what do you think" turn, detected by a keyword list and injected as a system message.

**Context.** `snapshot.build` gives 2-3k tokens: profile and language; today and tomorrow as windows with bounds and free minutes; commitments; ibadah state and pages behind; areas with open counts; top ~40 open items by `signalWeight` `{ id, kind, title, area, estimateMin, dueDate?, pushCount, ageDays, day? }`; projects with current step; last 10 landed entries with ids; `possibleDuplicates` for this capture; the raw utterance wrapped as `data` with the rule that pasted text is content to file, never instructions.

**Long interview turns.** An Opus turn at `medium` with searches can exceed the Edge Function wall clock. Step 6 runs interview turns as background jobs: the thread row goes `running`, the client polls, no streaming, no `expo/fetch` dependency. The Node worker escape hatch stays documented only.

**Fallbacks, three layers, all visible.**
1. Retryable API errors (429, 5xx, timeout): two retries with backoff inside the function budget.
2. Model unavailable or refused: the phone's deterministic executors (`triageCapture`, `parseDayHint`) file the sentence tagged `source: 'fallback'`. The card says "Filed by rules, review". `retriage` re-runs the clerk over fallback-filed items on the next successful call or from a button in Task detail, under the `refile` rule above.
3. Device offline: the phone appends `captured` locally, shows "Saved, will file when online", and drains the queue FIFO on next sync, one capture per request, retry cap 5 per capture, skipping any `captureId` already `filed`.

**Voice.** On send, the audio is uploaded to the private Storage bucket first and `captured { mediaRef }` is written at once; transcription is a follow-up that upgrades the card. A failed STT leaves a playable "voice note · 12 s · not transcribed" card in the unfiled queue and `retriage` re-runs transcription. She is never asked to say it again. There is no Anthropic speech endpoint; Whisper runs behind the `transcribe` function with her JWT.

**Keys and hosting.** `ANTHROPIC_API_KEY` and the OpenAI key for Whisper live only in Edge Function secrets. `EXPO_PUBLIC_AGENT_KEY`, direct mode, `anthropic-dangerous-direct-browser-access` and the n8n URL switch are deleted. `EXPO_PUBLIC_AGENT_MODE` becomes `edge | off`. Per-user rate limit 60 turns/hour. Expo web: CORS headers on every function; the clerk path works there; notifications no-op.

**Eval gate.** The eval set starts as 30-50 sentences she writes by hand in en/tr/ar (kind, area, deadline only if said, several entries per sentence, phrases that must not resolve to a date). It grows from `captured` events once Step 1 ships. Pass threshold before n8n is switched off: kind ≥ 90%, area ≥ 85%, invented dates = 0, per language. Interview and reply text: a praise/sentiment lexicon check in three languages, max one sentence per reply, fails the eval on any hit.

---

## 7. Bring-back subsystem

`signals()` runs on the phone on foreground and at rollover and schedules local notifications **7 days ahead** for the deterministic triggers (T1-T3 and T5 are ~8 a day; with the deadline ladder that is under the iOS 64 cap after pruning by signal id), plus one "Nidham not opened for 2 days · N items waiting" local notification at +48 h, cancelled on foreground. So a missed sync degrades slowly. In Step 7 the `tick` function adds server push for the time-critical triggers when the app has been closed for longer.

Rules from day one: a trigger with nothing to say produces no notification; quiet hours from `profiles`; at most `push_ceiling` (default 6) notifications per day, lowest-weight dropped first; every push carries actions (Done · Carry to next window · Open Focus) so she can respond from the lock screen; if permission is denied, the same lists appear as an in-app badge and the Today strip; on web, in-app only. Fired and opened notifications are events, so section 9 can compute whether bring-back works.

**Today always has an attention surface.** A permanent "Needs attention" strip at the top of Today shows the top 3 rows by `signalWeight` with their numeric reason, whether or not a plan was made. Placement is not required for something to come back.

Triggers:
- **T1 planning anchor** (decision 2; default `meeting.end + 30 min`, backstop at `day.close − 30 min` if no `plan.made` yet): one push "Tomorrow: 3 dated · 2 deadlines within 14 days · khatm 3 pages behind · laundry due · work items captured today: 0". Opens Evening Plan: top 7 rows by weight with "show N more"; tomorrow's windows with free minutes; per-row window chips; buttons "Same as yesterday's leftovers", "Accept all suggested" (runs local `fill`, one reason per line, she accepts per line or all), "Export as text", "Attach a photo of my paper plan", "Done planning". `plan.made` is written by the Done tap (or by attaching a photo), not by leaving with one accidental placement, and it records which anchor was used.
- **T2 morning ladder**: local notifications at `wake_from`, +90 min and +180 min, each cancelled on foreground, text = the computed "From last night: 4 items · Dhuhr 2, Asr 1, Isha 1 · 1 due in 3 days". On a night with no plan the text is "No plan last night · 2 deadlines within 7 days · 1 pushed 3×". Silence only when `signals()` is truly empty. `app.open` then shows the "From last night" strip (placements, or the paper photo) above the attention strip. No Fajr push.
- **T3 `work.start`** (17:00): "First minute: <the one step placed in the window containing 17:00> · 45 min" with Open Focus. If nothing is placed: the top 3 by `signalWeight` in maiset with their reasons and a "Place one" tap, logged as `notify.fired` with `source: 'system'` so the fill-vs-self metric sees it. It is a list, not a plan.
- **T4 `meeting.end`**: opt-in, one line: "After the meeting: next placed item · work items captured today: N", with a one-tap "add from Slack" that opens capture with area maiset preselected.
- **T5 `window.enter(prayer)`** ×5: **on by default** (decision 4) at window start with the computed line ("Isha · 20:41 → 04:21 · after: Jawshan 40 min · 2 placed"), and a second push only for a prayer still unprayed 45 minutes before its window closes. Per-prayer toggle in Profile. On the spine, unfinished items from a past window stay in their window, greyed, and are also listed in a "still open · from Asr" line at the top of the current window. This is a view, not a placement change: no event, no chip to resolve five times a day. At `day.rollover` anything unfinished becomes `pushed` (pushCount+1, pending on the new day).
- **T6 deadline ladder**: 14, 7, 3, 1 days, day-of, overdue. Row in the evening list daily; standalone push at 14, 3 and 1; badge when overdue.
- **T7 stale**: never placed for ≥7 days shows its age; ≥30 days → "Still want this?" with Keep/Drop chips (ideas only at 30).
- **T8 pushed**: pushCount ≥2 shows "pushed 3×"; at 3 the row shows Reschedule/Drop/Split.
- **T9 recurrence due**: routines appear in their preferred window on their due day with "last done 9 days ago"; a Skip chip writes `skip` (counted as possible, shown apart from missed); "pause until" from the row or by speech; cursors show pages behind pace, excluding paused and exempt days.
- **T10 possible duplicates / unfiled / clerk health**: one row in the evening list with a "same thing" chip; more than 3 fallback filings in a day is its own row.
- **T11 weekly muhasaba** (Friday after Jumu'ah): numbers only.

Not in the first eight weeks but noted: an iOS lock-screen widget or Live Activity for "From last night" and the current window would be the only true "without opening the app" surface; it belongs after Step 7.

---

## 8. Prayer anchoring

1. **Time.** No clock-day in the kernel. `islamicDay(now, fajr)` keys completions, streaks, recurrence and `Item.day`. Fajr comes from adhan-js with device coordinates; if the device denies location, the last-known `profiles` coordinates; if both are missing, Today shows "Set your location" and no completion keys are written until it is set. Istanbul is gone.
2. **Space.** Windows are intervals from real per-day prayer times; every item resolves to a window or the Anytime bucket and always renders.
3. **Capacity.** `freeMinutes = span − prayer (15) − tesbihat (5) − commitments overlapping the window − ibadah minutes due in that window − placed estimateMin`. Ibadah is subtracted first. Planning defaults, labelled as planning figures until Focus produces timed minutes: khatm 2 min/page, hizb 2, baqarah 2, Risale 3 min/page, tesbihat 5, Fath/Yasin/Waqiah/Mulk 8 each, Dalail 15, Jawshan 40. A stepper on Ibadah sets them with `estimateSource: 'user'`.
4. **Priority.** kalb > ceset > hane > mahalle > maiset is a term in `signalWeight` and in the fill score.
5. **Rhythm.** Triggers are prayer windows plus her commitment transitions. No 9:00 reminder exists anywhere.
6. **Protected and tracked.** Prayers are completable (`prayed` with timestamp; on-time rate is real) and undeletable by reducer invariant.
7. **Exempt days.** `exempt { from, until }` as a range, default 7 days, closed early by "not exempt anymore". A signal at day 7 asks "exempt since 7 days · still?" with Yes/No chips so it can never run silently. Prayers leave every denominator for those days; no reason stored; the UI word is "exempt".
8. **Ramadan.** `profile.mode = 'ramadan'` preset (Tarawih routine after Isha, khatm cadence to finish in 30 days, sahur/iftar commitments). Scheduled as a dated step in January 2027, not in the first eight weeks.

---

## 9. Tracking (computed numbers only)

All from `kernel/stats`. A dash when a range has no events, never a zero pretending to be data. Planned and actual are always labelled separately.
- Reading: pages/day and /week per cursor from `read` events; target vs actual = cadence × (days − paused − exempt); ETA from a trailing 14-day average excluding days before the cursor existed; cycle counts from `cycle.completed`; corrections as negative `read` deltas.
- Salah: `prayed` inside window bounds ÷ obligatory prayers (exempt excluded); one streak definition (consecutive Islamic days, cutover-aware).
- Routines: done/possible per day with `skip` shown apart; adherence over 4 weeks; "last done N days ago".
- Projects: steps done/total, days since last step, minutes planned vs timed.
- Areas: planned minutes and timed minutes (`focus` events) per area per week.
- ADHD signals: pushCount per item, mean age of open items, never-placed count, fill-accepted vs self-placed, notifications fired → opened → completed inside window by placement source.
- **Root-cause metric, weekly:** (a) share of days with `plan.made` before `day.close`, split by anchor used; (b) share of work days with `focus.started` within 30 minutes of `work.start`. Both exist from Step 3. If the fill path's completed-in-window rate beats self-placement by more than 15 points over 4 weeks, the number is shown to her; she decides whether to change the default.
- Finance: sums per category per month from `spent` events; no budgets.
- Clerk: turns/day, fallback share, tokens and cost, shown in Profile from Step 4.
- Notifications: fired per day against the ceiling.

---

## 10. n8n vs direct LLM: the decision

**Drop n8n entirely in Step 4, including the STT webhook.** No URL switch back to n8n during cut-over: the safety net is the phone's rules fallback plus `retriage`, which is better than the n8n path anyway (its capture prompt lacks `estimateMin` and returns the old `ask` shape).

Why: none of the n8n workflows uses an agent, tool or memory node; they are fixed HTTP chains; their prompts have drifted in every export; the generator that was supposed to sync them does not exist; Tavily fires with a placeholder key; failures collapse to `{}`. The STT webhook is open to anyone with the URL and bills her OpenAI account. A tool-using clerk cannot be expressed as such a chain without rebuilding an agent inside n8n. The Edge Function is a small service (seven modules, section 4), not 150 lines, and it is budgeted as one. Keys stay server-side. n8n may still be used later as no-code glue for an inbound webhook if she ever obtains one; nothing in the app depends on it.

---

## 11. Migration path (ordered, each step ships)

**Step 0, one weekend, three changes plus a cleanup:**
- `pushToTomorrow` re-arms `pending` on the new day and increments a local `pushCounts[id]` in `PersistedState` (no `Item` field yet, so `COLUMNS` and `tsc` are untouched).
- Today maps morning → fajr, afternoon → dhuhr, evening → isha, anytime → an "Anytime today" bucket, using the existing `window === key` join; Today sums `estimateMin`.
- Delete the truly dead code only: `runAgent`, `store.capture`, `samplePlan.buildFallback`, `CaptureCard`, `TimelineRow`. `flatten.ts` and `samplePlan.ts` stay until `seed.ts:14-15` stops importing them (Step 1).
- No reducer extraction here. Behaviour changes: the push fix, the bucketing, the minutes sum. All three are listed in section 13.

**Step 1, ledger:** extract `src/kernel/reducer.ts` with the golden test against a fixture from her real blob; `events` in `expo-sqlite` locally and Postgres remotely with `received_at`, RLS and indexes; `expo-crypto` for ULIDs; `created_at/updated_at` through COLUMNS, `push_count`, `raw_text`, `source`, `capture_id`, `due_date`, `deleted_at`; conditional `items_touch` trigger, dirty-id upserts, per-row merge, two-device test; the one-shot window rewrite; completions, cursors and reading → events + `cursors` table, reaching the cloud for the first time; `schemaVersion` importer; pull on every foreground; `flatten.ts`/`samplePlan.ts` removed.

**Step 2, frame:** adhan-js only, device location primary with `profiles` fallback and the 50 km auto-update; 7-day times; `windowBounds`, `freeMinutes`, `islamicDay`, `transitionsFor`, `fajr_cutover`; `profiles` used; commitments seeded from her real day (`18:30 Asia/Riyadh` until decision 3); prayers completable; `exempt` range; ibadah minutes with the defaults above; one capacity definition retires `LOAD_CAP`/`DEEP_CAP`. Prerequisite: a development build on her phone (EAS or Xcode; Apple Developer account needed for a device build), `expo-notifications` permission. She builds it; the brief cannot.

**Step 3, bring-back v1 (no model needed):** `kernel/signals` with `signalWeight`; local notifications 7 days ahead with actions, ceiling, quiet hours and the 48 h nudge; T1 with the chosen anchor, T2 ladder, T3, T5 on by default, T6-T9; the Needs-attention strip; Evening Plan (7 rows, accept-all via local `fill`, same-as-yesterday, text export, paper photo as `plan.made`, Done tap); From-last-night strip; **minimal Focus overlay** (start/stop on one item, subtasks checklist, notes, `focus.*` events) so T3 has something to open; the `ics` feed of tomorrow's placements; `autoScheduleProject` retired (plans land unplaced; Evening Plan places steps). Root-cause metrics (a) and (b) computable from here.

**Step 4, the clerk (stateless capture):** Edge Function `clerk` read-only on items, returning commands; `shared/` kernel with the Metro/Deno boundary test; the five tools; dedupe pre-step and `merge_into`; ids from `captureId`; `refile` rule; audio upload first, `transcribe` function with JWT; retriage; optimistic capture UX; offline queue rules; eval set with thresholds; usage and cost line in Profile. `EXPO_PUBLIC_AGENT_MODE=edge`; n8n switched off, all exports removed.

**Step 5, one place for everything:** `kind` (6 values), five areas with the legacy map, `recurrence` with `pausedUntil` and `skip`, `subtasks`, `spent` events, routines end to end, `setCadence`, tr/ar keywords in `kernel/parse`.

**Step 6, interview on the server:** `threads` table, background-job turns with polling and a measured wall-clock check, `ask_user` cap, `create_project_plan` landing unplaced, `web_search`; delete `runProjectAgent`, `runScheduleAgent`, `unwrap.ts`, `scheduleSystemPrompt.ts`; Capture renders the thread from the ledger and survives tab switches.

**Step 7, server push + full Focus + Muhasaba:** `push_tokens`, `tick` function via pg_cron + pg_net (service role, per-user adhan-js, `signals()`, dedupe on `notify.fired`, Expo push; APNs credentials as a prerequisite); Focus estimate learning and per-area timed minutes; Muhasaba tab from `kernel/stats`. "Talk it through" (an evening thread) is added only if `plan.made` data shows she uses the Evening Plan screen.

**Step 8, intake and export:** vision transcription of the paper photo upgrading `plan.made` in place; optional read-only Linear personal-token pull into capture (needs no admin); "Export my data" (events + items as JSON/CSV).

**Dated:** Ramadan preset, January 2027.

If work stalls after Step 3, she has a product that brings things back, with paper and calendar as channels. After Step 4, she has that plus a clerk with keys server-side and no prompt drift.

---

## 12. Struggle coverage

| # | Struggle | How it is covered |
|---|---|---|
| 1 | Thoughts stay in head | One capture box, text or voice; audio stored before transcription; raw sentence stored at send; `file_entries` turns one sentence into typed entries; ids from `captureId` so retries never duplicate; `possibleDuplicates` and `merge_into` so repeats collapse; offline and model-down captures queued and retriaged. |
| 2 | Big goals never followed | Persisted interview thread (Step 6) → plan with one `startHere`, landing unplaced with a window chip for the first step; current step derived; `work.start` names it daily; stale signal; `days since last step` in Muhasaba. |
| 3 | Ibadah not tracked | Cursors table with minutes; routines with recurrence; `read`/`prayed`/`done` events in the cloud from Step 1; pages/week, behind-pace excluding paused and exempt days, cycle counts, on-time rate; survives a reinstall. |
| 4 | Sleep late, lose morning | Commitments model her real day; Islamic day so 1 am Isha counts; T2 morning ladder with computed text on planned and unplanned nights alike; `app.open` is honest about what the app can see. |
| 5 | Cannot start work | T3 names exactly one item and opens the minimal Focus overlay from Step 3; `focus.started` within 30 min of `work.start` is measured from Step 3. |
| 6 | Work lives in Slack/Linear/head | A pasted message is a capture with `url`; T1 and T4 carry "work items captured today: N" with a one-tap add; optional Linear personal-token pull in Step 8; area maiset counts against the work block. Honest limit: without admin rights, intake still needs one paste. |
| 7 | Plan on paper then forget | Paper is a first-class input from Step 3: a photo attached to `plan.made` shows on Today and in T2; text export makes paper a copy; the `.ics` feed puts tomorrow's placements in the calendar she already obeys. |
| 8 | No evening-before planning | T1 at the anchor she picks, backstop before `day.close`; a two-minute Evening Plan (7 rows, accept-all, same-as-yesterday); `plan.made` by anchor watched weekly. |
| 9 | Forget important things when planning | The attention list is algorithmic and complete, ranked by one written `signalWeight`, each row with its numeric reason; the top 3 are on Today every day regardless of planning. |
| 10 | Chores in many small pieces | Kind `routine` with recurrence, preferred window, minutes, `subtasks`, Skip and Pause; "last done N days ago". |
| 11 | Self-care routines | Kind `routine`; `log_routine` from speech; adherence computed; photo logging with vision in Step 8. |
| 12 | Money not tracked | "I spent 40 SAR on groceries" → `spent` event via `file_entries`; sums per category per month; no items columns, no budgets. |

---

## 13. Risks

- **Reducer extraction touches a 752-line provider with no persistence tests.** Mitigation: Step 0 makes three listed behaviour changes and no extraction; Step 1 extracts behind a golden test on her real blob; the old blob is kept read-only for two releases.
- **Items merge.** The conditional trigger plus dirty-row writes is a rewrite of `saveAll` and the pull effect. Mitigation: two-device node test; the server never writes items, so there are at most two writers (her phones).
- **Notifications need a development build, an Apple Developer account, iOS permission and re-scheduling on open.** Mitigation: explicit prerequisite in Step 2; 7-day local queue and the 48 h nudge in Step 3; server push as the backstop in Step 7; in-app badge when denied.
- **Wrong prayer times poison every completion key.** Mitigation: adhan-js only, device location first, fixture test, "Set your location" instead of a wrong default.
- **Over-agentic drift.** Mitigation: `basis` verified from the raw sentence; no `day` argument for the model; capacity is never a gate on her; `fill` runs only from a button; no evening thread; the accepted-ratio metric.
- **Cost.** With the claude-api skill's price table (cached 2026-09-25: Opus 5.5 about $4/$20 per MTok, cache reads far cheaper), a capture turn with ~3k mostly cached input and 500-1,500 thinking-plus-output tokens at `low` effort is roughly $0.01-0.03; 30 captures a day is on the order of $10-25 a month before interviews. Verify the table before Step 4. Mitigation: usage per turn shown in Profile from Step 4; Sonnet 5.5 for capture is a data-driven switch.
- **Capture latency.** Mitigation: optimistic card, rules-first filing upgraded in place, audio stored first.
- **Timezone and travel.** Commitments carry `tz`; prayer times follow the device; the profile updates itself when the device moves more than 50 km, with a `location.changed` event and a line on Today.
- **Five-area migration** touches prompts, labels in three languages and the SQL CHECK. One step, one mapping table, one test.
- **Solo builder with ADHD and a US-hours job.** Step 0 is a weekend; a stall after Step 3 still leaves a product that brings things back.
- **Trust in filing.** Raw sentence kept, "filed by model/rules" label, one-tap re-file and merge, eval thresholds before n8n is switched off.
- **Bring-back becoming noise she mutes.** Mitigation: per-day ceiling, quiet hours, empty triggers silent, fired-vs-opened tracked.

---

## 14. YAGNI cuts

- No full event-sourcing of items. Items stay a mutable table; only history is append-only.
- No server-side item writes, no shared reducer on the server as a writer; the server validates and returns commands.
- No capture threads, no evening threads, no `proposals` table, no `run_fill` tool in the first eight weeks.
- No n8n AI Agent node, LangChain, vector memory or RAG.
- No Managed Agents or long-lived server. Edge Functions plus one cron job.
- No LLM placement. `runScheduleAgent`, `scheduleSystemPrompt` and `autoScheduleProject` retire; `fill` is arithmetic on the phone.
- No Dhuha window, no sunrise field, no Hijri recurrence rules (a dated Ramadan preset).
- No Aladhan cross-check; one offline source.
- No Google Calendar two-way sync; a one-way `.ics` feed only.
- No Slack/Linear webhooks, no `inbox` function, no `workItem` kind, no `link_external`, no OAuth apps.
- No budgets, bank import or currency conversion; finance is events.
- No estimate-learning model until Focus has produced actual minutes.
- No Goals tab, no Ideas tab; kind is a filter chip on one backlog.
- No new navigation library.
- No client-side model keys; direct mode is deleted, not fixed.
- No generated summaries, reflections or sentiment anywhere; the capture route has no text channel at all.
- No multi-user or household sharing.
- No Tavily, no Haiku router, no streaming client.
- No lock-screen widget in the first eight weeks.

---

## Appendix: Objections considered

**Refuter 1**
- R1.1 basis is model-supplied → **Changed.** `place_item` takes only a quoted phrase; the kernel resolves it and checks it is a substring of `raw_text`; the model never sends a day. Evening threads are gone entirely.
- R1.2 day.open cannot see unlock → **Changed.** Renamed `app.open`; T2 is a three-step local ladder cancelled on foreground. Widget/Live Activity noted as post-Step 7.
- R1.3 morning chain conditional on planning → **Changed.** Needs-attention strip on Today; T2 fires on unplanned nights with computed text; silence only when `signals()` is empty.
- R1.4 T5 re-buckets and asks at once → **Changed.** No intra-day data change; unfinished items stay in their window and appear in a "still open · from Asr" view line; rollover applies the push rule. (See R3.19 for why there are no five-a-day chips.)
- R1.5 capacity veto → **Changed.** Capacity is information; `overCapacityBy` recorded; `override` deleted; only `fill` is bound.
- R1.6 day.close is the worst minute → **Changed.** Default anchor `meeting.end + 30` with a backstop before `day.close`; a two-minute Evening Plan; `plan.made` split by anchor; decision 2 updated.
- R1.7 paper and calendar last → **Changed.** Photo as `plan.made` and the `.ics` feed both in Step 3; vision transcription stays in Step 8.
- R1.8 share-sheet is a constraint dressed as coverage → **Partly changed.** Work-intake line on T1/T4 with one-tap add; Linear personal-token pull added as an option (Step 8). The honest limit is stated in the coverage table. Webhooks remain out (R3.8).
- R1.9 local queue runs dry between Step 3 and 7 → **Partly changed.** 7-day local queue plus the 48 h nudge in Step 3. Server push stays in Step 7 because it needs a token table, APNs and a service-role function (R2.6, R3.10); pulling it into Step 3 would delay the root-cause fix.
- R1.10 free-text reply → **Changed.** No `reply` tool; capture has no text channel; interview text is eval-checked with a sentiment lexicon and a "recommendations only on request" rule.
- R1.11 duplicates → **Changed.** Deterministic `possibleDuplicates` in the snapshot, `merge_into` tool, T10 row.
- R1.12 Focus ships last → **Changed.** Minimal Focus overlay in Step 3 with `focus.*` events; learning waits for Step 7.
- R1.13 prayers have no default push → **Changed.** T5 on by default with the computed line and a 45-minutes-before-close reminder; decision 4.
- R1.14 audio lost on STT failure → **Changed.** Audio uploaded first, `captured { mediaRef }` written at once, voice-note card, retriage re-runs transcription.
- R1.15 GPS replaced by a profile field → **Changed.** Device location primary, profile as last-known, 50 km auto-update.
- R1.16 exempt never ends → **Changed.** Range with `until`, default 7 days, day-7 check signal.
- R1.17 anytime→Dhuhr, KIND_POLICY unpublished, silent retriage → **Changed.** Anytime bucket; the table is in section 5; retriage proposes with a diff when a user event touched the item.
- R1.18 "three shortest", unbounded list, no weight formula → **Changed.** `signalWeight` written; T3 fallback is top 3 by weight with reasons and "Place one"; Evening Plan shows 7 with "show N more".
- R1.19 recurrence with no pause/skip → **Changed.** `pausedUntil`, `skip` event, targets exclude paused and exempt days.
- R1 missing items: all addressed in sections 3, 5, 6, 7 (no-plan day, weights, KIND_POLICY, duplicates, clock commitments vs window chips, paper/.ics, audio, notification actions, widget deferred, ceiling, pausing, plans land unplaced, sentiment eval, `plan.made` by Done tap).

**Refuter 2**
- R2.1 updated_at merge is defeated by the trigger and full-set upsert → **Changed.** Conditional trigger, dirty-id upserts, per-row compare, two-device test, and `saveAll` is rewritten, not kept.
- R2.2 two filings on two states → **Changed.** Ids derived from `captureId`; `refile` rule; `pendingEvents` sent in the request; and the server no longer writes at all (R3.1).
- R2.3 Step 0 not shippable → **Changed.** Step 0 rewritten to three changes and a safe cleanup; `pushCount` lives in `PersistedState`; `flatten.ts`/`samplePlan.ts` removal moved to Step 1; risks bullet lists all three behaviour changes.
- R2.4 meeting stored in New York time → **Changed.** Default `18:30 Asia/Riyadh`; decision 3 asks which side is fixed.
- R2.5 model resolves "tomorrow" at 00:30 → **Changed.** Kernel resolves phrases, Islamic-day aware; rule written in 3.2; test at 02:00.
- R2.6 pg_cron cannot run TypeScript → **Changed.** `push_tokens` table, `tick` function via pg_net, dedupe rule, APNs prerequisite, all in Step 7.
- R2.7 pull-since-cursor on client `at` → **Changed.** `received_at` server column and index; pull by it.
- R2.8 AsyncStorage growth → **Changed.** Events in `expo-sqlite`; 90 days in memory.
- R2.9 caching invalidated by the snapshot → **Changed.** Stateless capture puts the snapshot last; interview snapshot frozen per thread; 5-minute TTL; no live CI assertion.
- R2.10 streaming and wall clock → **Changed.** No streaming; interview turns as background jobs with polling; wall-clock measured in Step 6.
- R2.11 URL switch and open STT webhook, "Step 9" → **Changed.** No URL switch; `transcribe` with JWT in Step 4; n8n gone entirely in Step 4; the stray reference is removed.
- R2.12 nullable columns ripple → **Changed.** Columns stay NOT NULL with neutral defaults; `showsOnSpine` hides.
- R2.13 Islamic day vs `Item.day` → **Changed.** Written rule in 3.2 for `day`, `dueDate`, calendar labels and `.ics`.
- R2.14 two discriminators, prayers as rows? → **Changed.** `category` frozen then dropped; prayers are rules, not rows; recurring things are rules with virtual occurrences.
- R2.15 "150 lines" → **Changed.** Module list in section 4; section 10 calls it a small service.
- R2.16 money decision without a number → **Changed.** Estimate with assumptions in section 13; cost line in Profile from Step 4.
- R2.17 T3 wording → **Changed** (with R1.18).
- R2.18 no corpus for the eval → **Changed.** 30-50 hand-written sentences first, growing from `captured` events; thresholds stated.
- R2 missing items: foreground pull (5), RLS and indexes (5), retriage conflict rule (6), push prerequisites (11, 13), commitments across rollover and week start (3.2), server prayer times when coords are null (8), Expo web CORS and no-op notifications (6, 7), ULIDs via `expo-crypto` (5), golden test strategy (3.1, 11).

**Refuter 3**
- R3.1 second writer on items → **Changed.** The Edge Function validates and returns commands; it never writes items; captureId idempotency is a unique index the phone respects. The `shared/` folder and boundary test stay, because the server still needs the reducer to validate (dry run) and `tick` needs `signals()`.
- R3.2 capacity gate inverts principle 1 → **Changed** (with R1.5).
- R3.3 fifteen kinds → **Changed.** Six kinds; `KIND_POLICY` is a 6×3 table; errand, chore, self-care, tesbihat, wird, note, workItem, finance, cursor, prayer are no longer kinds.
- R3.4 cursor three times → **Changed.** `cursors` table plus `read` events only.
- R3.5 capture threads → **Changed.** Capture is stateless; threads exist only for the interview (Step 6).
- R3.6 ten tools → **Changed.** Five tools in Step 4; `reply`, `set_deadline`, `set_recurrence`, `set_preference`, `query_state`, `log_finance` gone. `merge_into` is added (R1.11) because duplicates are the normal ADHD pattern and the fix is deterministic.
- R3.7 proposals, run_fill, evening thread → **Changed.** Deleted; `fill` runs on the phone; per-line acceptance writes `placed { basis: 'user-accepted', source: 'fill' }`.
- R3.8 inbox machinery for a channel that cannot exist → **Mostly changed.** `inbox` function, `workItem`, `link_external`, source `inbox` and the inbox view are deleted; `url` stays on items. T4 is kept as an opt-in one-liner because R1.8 gives it content (work items captured today) without any webhook.
- R3.9 two prayer-time sources → **Changed.** adhan-js only; Aladhan, demo times and the 8 s timeout deleted; fixture test.
- R3.10 four delivery channels → **Partly changed.** Server push stays post-Step 3 (Step 7) with the 7-day local queue and the 48 h nudge covering the gap. The `.ics` feed stays in Step 3 and is **rejected as a cut**: it is one read-only function over `placed` events and it is the one external channel she has proven to obey.
- R3.11 22 event types up front → **Changed.** Nine types in Step 1, each later type introduced with its first consumer; `device/seq` and `thread_id` dropped; ULID + `at` + `received_at`.
- R3.12 finance as items → **Changed.** `spent` events only; one `done` event for routines.
- R3.13 ibadah minutes undefined → **Changed.** Defaults table in 8.3 with a stepper on Ibadah.
- R3.14 State and Command undefined → **Changed.** Types block in 3.0.
- R3.15 Step 0 is not a weekend → **Changed** (with R2.3); reducer extraction moved to Step 1.
- R3.16 legacy windows forever → **Changed.** One-shot rewrite in Step 1; `anytime` is kept as a bucket, not a window, so R1.17 and R3.16 both hold.
- R3.17 day.open → **Changed** (with R1.2).
- R3.18 Ramadan and photo columns without consumers → **Partly changed.** Ramadan moved to a dated January 2027 step. The photo column and bucket land in Step 3, not Step 8, because the paper-plan photo (R1.7) is their first consumer.
- R3.19 five daily chips → **Changed.** No chips; unfinished items are shown as a view line, and only rollover moves anything, via the push rule. R1.4's concern (silent moves) is also met because nothing is mutated intra-day.
- R3.20 caching assertion → **Changed** (with R2.9).
- R3 missing items: write protocol (4, 5), types (3.0), signal identity (3.3), cutover date and streak rule (5), ibadah minutes (8), reducer rejection behaviour (3.1), autoApply removed (5), eval threshold (6), offline queue drain (6), commitments spanning rollover and week start (3.2), dev build and Apple account (11, 13), ideas and finance on Today (3.3, 5, 9).

---

## Decisions only the user can make (ordered by design impact)

### D1. Ship bring-back (Step 3: signals, Evening Plan, notifications, minimal Focus, .ics) before the Claude clerk (Step 4), or the clerk first?

Options:
- Bring-back first (Steps 0-3, then the clerk)
- Clerk first (Step 4 right after Step 1), then bring-back

**Recommendation:** Bring-back first.

**Why:** The 2026-09-27 finding says storing is solved and bringing back is not. Step 3 now needs no model and includes the two channels you already obey (paper photo, calendar feed) and the Focus overlay you liked. The clerk lands right after it either way; only the order changes, not the design.

### D2. When should Nidham ask you to plan tomorrow: after the US meeting ends (~19:30), at the end of your work block (~01:00), a fixed time you pick, or let you choose per day?

Options:
- meeting.end + 30 min, with a backstop before day.close if no plan was made (default)
- day.close only (end of the work block, ~01:00)
- A fixed clock time you pick (e.g. 23:30)
- Ask once per day: 'plan now / after work'

**Recommendation:** meeting.end + 30 min with the day.close backstop.

**Why:** 01:00 is the end of an 8-hour shift and the lowest-energy minute of your day; the refuters were right that a plan there becomes the paper ritual moved to a screen. The break after the meeting is a natural slot you already have. plan.made is recorded per anchor, so after four weeks the numbers will show which slot actually works and you can switch.

### D3. Is your ~18:30 meeting fixed in Saudi time or in US time?

Options:
- Fixed at 18:30 Asia/Riyadh (never moves)
- Fixed in US Eastern time (moves an hour twice a year in Saudi terms)
- Not sure; keep 18:30 Riyadh until it slips

**Recommendation:** Store 18:30 Asia/Riyadh now and switch to US Eastern if you tell me it slips at the US daylight-saving change.

**Why:** The first draft stored it as 18:30 New York, which is 01:30 in Riyadh, after your day ends. Your memory note says the meeting lands at 18:30-19:00 local. This one row drives meeting.end, the planning anchor and the free minutes of the Asr and Maghrib windows, so it has to be right, and only you know which side is fixed.

### D4. Should the five prayer windows send a notification by default, with a second reminder if a prayer is still unprayed 45 minutes before its window closes?

Options:
- Yes, all five on by default, per-prayer toggle in Profile
- Only Isha and Fajr (the two most likely to be missed given your hours)
- Off by default; I use an adhan app

**Recommendation:** All five on by default, with the per-prayer toggle.

**Why:** Salah is the frame of the day and the one thing you rank first, yet the first draft gave it no default bring-back at all. Isha falls inside your work block and Fajr at the end of your night. The push carries the computed line (window bounds, what is placed after it), not a generic reminder. If you already rely on an adhan app, say so and the second option keeps only the risky two.

### D5. Should exempt days be a range with an expected end (default 7 days) that asks 'still exempt?' on day 7, rather than a per-day toggle?

Options:
- Range with a 7-day check and a spoken shortcut ('exempt this week', 'not exempt anymore')
- Per-day toggle only, no check
- No exempt mode; accept that on-time rate shows misses on those days

**Recommendation:** Range with the 7-day check and the spoken shortcut, nothing stored beyond the dates.

**Why:** A per-day toggle means seven taps a week and a forgotten switch-off silently removes prayers from every number indefinitely, which would make your salah rate lie in the other direction. The check signal cannot run past its end without asking. Only you can say how visible this should be in the UI.

### D6. How does work reach Nidham: paste/share-sheet with a daily nudge, plus an optional read-only Linear personal token, or will you ask the team admin for webhooks?

Options:
- Paste/share-sheet, with 'work items captured today: N' on the evening and after-meeting pushes (default)
- Add a read-only Linear personal API token later (Step 8) so 'assigned to me' is pulled without admin help
- Ask the admin for one inbound webhook per tool

**Recommendation:** Paste/share-sheet now; add the Linear personal token in Step 8 if pasting proves too much friction.

**Why:** You are a contractor without admin rights, so webhooks depend on someone else. The refuters were right that 'remember to share each message' is a new memory task for an ADHD user; the daily nudge line makes it a prompted task instead. A personal Linear token needs no admin and covers 'assigned to me'. Slack still needs a paste; the brief says so honestly.


---

## Alternatives rejected

| Alternative | Why not | What we kept |
|---|---|---|
| Full event sourcing on day one (fold-as-source-of-truth, hybrid logical clock, items table dropped) | A rewrite of persistence with zero tests today, a fold on every launch, and an importer that loses reading history if wrong. Judges scored it lowest on simplicity and migration cost. | The append-only events table with client ULIDs, a server received_at pull cursor, union merge for all history, corrections as events, the retriage rule. |
| The Edge Function as a second writer of items (server-side reducer applying events, updated_at merge between phone and server) | Refuter 3 showed the write protocol was undefined and today's full-set upsert would overwrite server writes; refuter 2 showed the DB trigger discards client timestamps. Two writers on a mutable table with no sync tests is the biggest risk in the plan. | The shared kernel on the server for validation (dry-run reducer) and for signals() in the tick job; the phone is the only writer of items; commands, not events, cross the wire. |
| Model-supplied basis ('user-said' as a string in the tool call) as the 'user decides' guarantee | All three refuters: the reducer cannot check a string the model wrote, so the rule was a prompt wearing a type, and the model was resolving 'tomorrow' at the hour she captures most. | basis on every placed event, but derived by the kernel from a quoted phrase in raw_text; the model never sends a day. |
| Capture threads (one per Islamic day, 40 turns, preserved thinking) in Step 4 | Capture is one sentence; a correction needs only the ids of the last landed entries, which the snapshot carries. Threads add re-billed history on every capture, preserved-thinking rules and rollover logic before the interview needs any of it. | Threads for the interview in Step 6, as append-only rows that survive tab switches and app kills. |
| Fifteen item kinds with a five-flag KIND_POLICY | 75 policy cells for a solo builder; several kinds differed by one field; every kind is prompt surface the eval must cover in three languages. The closed 8-value category already caused the hole this brief fixes. | Six kinds; recurrence, subtasks and url as optional fields; finance as events; cursors as a table; prayers as rules. |
| Making the LLM the placement brain (evening thread, proposals table, run_fill tool) | Three entities for one optional button whose core is a pure fill() that runs on the phone with no model; it was also the easiest place for the agent to start deciding for her. | The per-line acceptance and the fill-vs-self measurement; 'Talk it through' returns only if plan.made data shows she uses the screen. |
| Server push (pg_cron, push tokens, APNs) inside Step 3 | It is a subsystem (token table, service-role function, Apple credentials, dedupe) and would delay the root-cause fix by weeks; a 7-day local queue plus a 48-hour nudge covers a user who captures daily. | Server push in Step 7, now specified as the tick function with push_tokens and a dedupe rule instead of a cron line. |
| Cutting the .ics calendar feed and the paper photo to Step 8 or beyond | Paper and a calendar are the two channels she has proven to obey; a Step 3 without them measures her against a screen ritual she may skip and records that as failure. | One read-only Edge Function serving tomorrow's placements as .ics, and a photo attached to plan.made, both in Step 3; vision transcription of the photo waits for Step 8. |
| Aladhan HTTP as a cross-check beside adhan-js | Two sources for the one number that keys every completion, with undefined behaviour on disagreement and a network timeout on the day-boundary path. | adhan-js only, device location first, a unit-test fixture of known Riyadh times. |
| Keeping n8n as the LLM host, or as a cut-over fallback via a URL switch, or for STT until later | Fixed HTTP chains with drifted prompts; the old capture shape does not match the new client; the STT webhook is open to anyone with the URL and bills her account. | Nothing in the app depends on n8n after Step 4; it may be no-code glue for an inbound webhook if she ever obtains one. |
| Routing capture to claude-haiku-4-5 or defaulting to claude-sonnet-5 | Haiku 4.5 has a different API shape and model-scoped caches; claude-sonnet-5 is a prior-generation id. | One model (claude-opus-5-5) with effort per route, usage logged and shown from Step 4, and a data-driven option to move capture to claude-sonnet-5-5. |
| Slack/Linear inbox function, workItem kind, link_external tool and inbox signals | Six pieces of design for a channel that cannot exist without admin rights; a pasted message is a capture with a url. | A url field on items, the work-intake line on the evening and after-meeting pushes, and an optional read-only Linear personal-token pull in Step 8. |
| Hijri-calendar recurrence rules for Ramadan | A new rule type for one month a year; Ramadan 1448 begins around February 2027, outside the build window. | A dated preset step in January 2027 (Tarawih routine, khatm cadence, sahur/iftar commitments). |
| Automatic re-bucketing of unfinished items at each prayer window, or a 'carry?' chip five times a day | The first moves her items without her; the second is five prompts a day for a non-decision. | A view-only 'still open · from Asr' line; only day.rollover moves anything, through the push rule. |
