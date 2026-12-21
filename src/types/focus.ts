/**
 * Nidham — the focus log.
 *
 * The focus timer is the brain's only sensor (scheduling-brain spec §6). Everything the
 * estimate learner ever knows comes out of this log, so the log has to be right the first
 * time: a field that was not written when `play` was pressed cannot be filled in later.
 * This file is the v2 shape. The v1 sketch in §6 was
 * `{ id, itemId, start, end?, minutes? }` — enough to show a stopwatch, not enough to
 * learn from. Each addition below carries the failure mode it prevents.
 *
 * First used by the Risale reading timer (2026-12-08); the logic lives in
 * `src/state/focusLog.ts`. Pausing is not built yet, so `pausedMs` and `interruptions`
 * are written as 0.
 *
 * ## The running-entry convention (borrowed from Toggl Track API v9 `time_entries`)
 *
 * Toggl's time-entry shape has one property worth copying exactly: a **running** entry is
 * identified by the *absence of a stop time*, and its elapsed time is always derived from
 * its start, never accumulated by the client. (Toggl encodes this by storing `stop: null`
 * and a negative `duration` equal to minus the start's Unix seconds. Nidham keeps the
 * idea and drops the trick: `stoppedAt` is explicitly `null` while running.)
 *
 * Concretely, for Nidham:
 *
 * - A session is running when `stoppedAt` is `null` or absent. There is no `isRunning`
 *   flag. A flag and a timestamp can disagree after a crash; one field cannot.
 * - At most one session may be running at a time, across all items.
 * - Elapsed is **computed on read**: `Date.now() - Date.parse(startedAt) - pausedMs`.
 *   It is never summed up by a `setInterval`. A JS interval stops when the app is
 *   backgrounded, when the phone sleeps, and forever when the process is force-quit — and
 *   the minutes it loses are lost silently, which is the worst kind of wrong. Deriving
 *   from the stored `startedAt` means a force-quit costs nothing: the row is already on
 *   disk and the next read recovers the true elapsed time.
 * - A ticking display may use an interval, but only to re-render. The number it shows is
 *   recomputed from `startedAt` each tick, never incremented.
 * - The wall clock can jump (travel, NTP, a manual change). Elapsed that comes back
 *   negative, or longer than a day, is a data error: report it, do not render it as time
 *   worked.
 *
 * ## What is deliberately not snapshotted
 *
 * The learner's bucket key is `(area, energy)` read off the `Item` at learn time, not
 * copied onto the session. Those two fields are edited by hand and rarely, and the pending
 * `area` cleanup (spec §7) is a deterministic remap that can be replayed over old rows.
 * `estimateMin` is different in kind: the learner itself rewrites it, so it changes
 * without anyone touching the item — which is why that one *is* snapshotted below. If
 * `area` or `energy` ever start moving often, snapshot them the same way.
 */
import type { Window } from './item';

/**
 * How a session ended, as it was true *at stop time*.
 *
 * - `completed` — the item was finished in this session. Its summed minutes are a real
 *   measurement.
 * - `abandoned` — the timer stopped with the item still open. Its minutes are a **lower
 *   bound**, not a duration.
 */
export type FocusOutcome = 'completed' | 'abandoned';

export interface FocusSession {
  id: string;
  /** The `Item` worked on. Any item qualifies, including prayers and ibadah (spec §6). */
  itemId: string;

  /**
   * ISO timestamp of `play`. The single source of truth for elapsed time — see the
   * running-entry convention above. Never recomputed, never rounded.
   */
  startedAt: string;

  /**
   * ISO timestamp of `stop`. **Absent or `null` means the session is running.** That
   * absence is the only running-state marker; do not add a boolean beside it.
   */
  stoppedAt?: string | null;

  /**
   * Focused minutes, written once when the session stops: wall elapsed minus `pausedMs`,
   * rounded. Absent while running (derive it instead). Replaces v1's `minutes`, and the
   * name says what it excludes. An item's `actualMin` is the SUM of this field over all
   * its sessions, across every window and every day it was worked in (spec §11.2).
   */
  focusedMin?: number | null;

  /**
   * The item's `estimateMin` as it stood when `play` was pressed.
   *
   * Why it must be captured now: the learner's whole input is the ratio
   * `actual / estimate`, and the learner *rewrites* `estimateMin` as it learns. The user
   * can also edit it at any time. The moment either happens, every historical ratio
   * computed against the item's current estimate is wrong — and there is no way to
   * reconstruct what the estimate was at the time, because nothing else records it. Miss
   * this field and the log is unusable for learning no matter how many sessions it holds.
   *
   * `null` is legitimate: the item had no estimate. Such sessions still measure real time
   * for Muḥāsaba, they just produce no ratio. Range-check with `sanitizeEstimateMin`
   * before storing; do not re-check downstream.
   */
  estimateAtStart?: number | null;

  /**
   * Whether `estimateAtStart` was the agent's guess or the user's own, at `play` time.
   *
   * Same failure mode as above, one level up: `Item.estimateSource` also mutates, so after
   * the fact you cannot tell whether the number you divided by was a guess the learner is
   * allowed to correct or a figure the user set deliberately (which §6 says is never
   * scaled). Without this, the learner cannot filter its own training set.
   */
  estimateSourceAtStart?: 'agent' | 'user';

  /**
   * How the session ended. Absent while running.
   *
   * Why it must be captured now, when `Item.status` already exists: `status` is *current*
   * state and it keeps changing. An item can be ticked done days later with no timer
   * running, be reopened, or be completed outside the timer entirely. Read at learn time,
   * `status` cannot tell you whether the timed minutes actually covered the finish.
   *
   * Why it matters that much: an abandoned session on an unfinished task is
   * **right-censored** data. It means "took *more than* 30 minutes", not "took 30
   * minutes". Summing censored sessions as though they were complete biases every learned
   * estimate downward. Lower estimates produce tighter planned days, tighter days produce
   * more overruns, overruns produce more abandonment — a loop that reinforces itself and
   * looks, from the outside, like the app simply being bad at estimating. The learner must
   * exclude censored observations from its median and keep them as lower bounds, and this
   * field is the only thing that lets it tell the two apart.
   *
   * An item with no timed session at all yields no observation. That is not a zero.
   */
  outcome?: FocusOutcome;

  /**
   * Pages read in this session, for readings (Risale, Qur'an, Hizb). Written at stop.
   * Minutes per page = Σ focusedMin / Σ pages over finished sessions, so each session is a
   * real measurement on its own, even when the day's portion is still open.
   */
  pages?: number | null;

  /**
   * Accumulated paused milliseconds. `0` when the session was never paused.
   *
   * Why: elapsed is not the same as focused. The 15-minute pre-prayer stop pauses the
   * timer (system design R2), so a session spanning Maghrib has the prayer sitting inside
   * its wall-clock span. Learning on wall-clock time through pauses teaches noise, and
   * worse, it teaches it as if it were task duration. Not reconstructible after the fact:
   * nothing else records when the app was paused.
   */
  pausedMs: number;

  /** One line on what was worked on, typed at stop ("PR review #123"). For the time log. */
  note?: string | null;

  /**
   * Number of pause/resume cycles in this session.
   *
   * Why: two sessions with the same `focusedMin` and 0 versus 7 interruptions are not the
   * same observation. The count is what later distinguishes "this bucket's estimates are
   * wrong" from "this bucket's work keeps getting interrupted" — two problems with
   * completely different fixes. Individual pauses are not stored; if per-pause timing is
   * ever needed, add `pauses: Array<{ at: string; ms: number }>` and derive both this
   * count and `pausedMs` from it.
   */
  interruptions: number;

  /**
   * The prayer window the session ran in, captured at `play` time.
   *
   * Why it cannot be recomputed: windows are anchored to prayer times, which move daily
   * with the sun, and past days' prayer times are not stored. A 06:40 start may be the
   * Fajr window or the morning window depending on that day's Fajr. Without this field the
   * window is simply unknowable later.
   *
   * Why it is worth having: it lets the system learn that deep work after Fajr runs faster
   * than the same deep work after Isha. The `(area, energy)` bucket cannot express that —
   * both sessions land in the same bucket and the difference averages away.
   */
  window: Window;

  /**
   * The Nidham day key (ISO date) the session belongs to, captured at `play` time.
   *
   * Why it cannot be derived from `startedAt`: the day runs Fajr to Fajr (system design
   * R14), so deciding which day a 00:30 session belongs to needs that day's Fajr time —
   * which, again, is not stored for past days. Calendar-date arithmetic on the timestamp
   * gives the wrong day for every late-night session.
   */
  day: string;
}
