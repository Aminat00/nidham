# Nidham roadmap

The one place that says what we're building now, what's next, and what is parked.
Every plan and spec under `docs/` is reference material. If one of them disagrees with this file, this file wins.

**Last updated:** 2026-12-09

## Three rules

1. **One thing in Now.** Finish it before starting the next.
2. **Done means proven.** An item is done only when the test on its "Done when" line passes and the work is committed.
3. **New ideas go to Not now first.** They move up only by a decision written here.

## Decisions this rests on (2026-11-02)

- **The day runs from Maghrib to the next Maghrib.** This replaces R14 (Fajr to Fajr) in the October design.
- **The Hijri calendar is a setting.** Diyanet by default for Aminat; Umm al-Qura; a ±1 day adjustment for moon-sighting countries.
- **Work deadlines stay Gregorian.** Sunset never moves a "due Monday".
- **Iteration 1 is the spiritual foundation. Iteration 2 is projects.**
- **Deen is number one (2026-12-08).** Work and dealings with people count as ibadah too, and
  come after it. The app's first job is to get the daily wird read: Risale-i Nur 50 pages a
  day, Cevşen in full every day, and portions of the Qur'an, Delâil-i Nur and Hizbü'l-Hakaik
  read in repeating rounds.
- **Sunsama plans the week for now (2026-12-08).** Nidham's job is the wird, done well enough
  that Aminat uses it every day. The desktop week board goes back to Not now.
- **What Nidham is for, in her words (2026-12-08):** logging, Risale-i Nur reading, prayer
  times, then capturing thoughts.
- When older docs disagree with each other: this file wins, then the October design
  (`docs/superpowers/specs/2026-10-01-nidham-system-design.md`) with its annex
  (`docs/superpowers/brainstorm/2026-09-30-architecture-brief-draft.md`), then everything older.

## Where we are

**Built:** capture (type or speak, the AI files it), the Tasks backlog, task detail with a
Gregorian/Hijri month calendar, the project interview with milestones and steps, minute
estimates on tasks, the Ibadah tab (Risale page by page across the books, Qur'an khatm, the
Hizb cycle, daily Qur'an and awrād ticks, a 35-day consistency view), cloud copy in Supabase. Pushed tasks come back the next day (fixed 2026-11-02, `c92f0dd`).
Safety net (2026-12-08): a copy of all saved data once a day when the app opens and on "Back up now"
in Profile, 7 kept on the phone, one per day in Supabase `backups`. Risale-i Nur today (2026-12-09):
50 pages a day through her 13-book plan ("Risalem II" on risaleoku.com, Kastamonu first), from page X
to page Y, a reading timer that opens a full-screen focus view, minutes per page from timed readings,
"Log pages" for reading done without the timer, "Change position", and "Capture a thought" inside the
focus view (files a line to the Tasks backlog without leaving the reading). Daily wird (2026-12-09):
Qur'an 10 pages a day with "Change position", Cevşen counted in parts (100 a day), and ticks with
today's pages for Yasin, Waqiah, Mülk, Delâil-i Nur, the tahajjud du'a and the weekly Hizbü'l-Hakaik
round (`src/data/wird.ts`).

**Not right yet:** timer sessions live on each device (plus the daily backup copy); ticks,
readings and positions sync through `user_state` since 2026-12-09. Task sync was broken from 2026-07-24 to 2026-12-09 because two
column migrations were never run; fixed 2026-12-09. The day flips at midnight; prayer times come from a website with Istanbul
as the fallback city; the date on screen follows the Saudi calendar while prayer times follow
Diyanet.

## Done

- **1. Safety net** (2026-12-08, `d2d08bd`). `backup.test.ts` passes.
- **Risale-i Nur part of the daily wird, with the reading timer** (2026-12-09). `ibadah.test.ts` and
  `focusLog.test.ts` pass. The timer is item 5's focus log, first used here.
- **2. Daily wird** (2026-12-09). `wird.test.ts` passes. Her answers of 2026-12-09: Qur'an 10 pages a
  day; Mülk daily and Fetih in the Hizb round; tahajjud du'a p. 228–233; Cevşen counted in parts.
  The Hizb round starts on Monday (my default, hers to change). Fath, Baqarah and the old 14-day
  Hizb cycle are off the screen; their history stays saved.
- **Nidham on the phone** (built 2026-11-15 on branch `nidham-claude-account-dd9393ee`, brought here
  2026-12-09): `npm run apk`, and a reminder 15 minutes before each prayer. `reminders.test.ts` passes.
  Still to see: one reminder arriving on her phone with the app closed.

## Now

**2b. Readings and ticks in the cloud.** Left over from the 2026-11-15 branch
(`nidham-claude-account-dd9393ee`, commit `2923f18`): ticks, readings and positions copied to
Supabase (`user_state` table) and merged on sign-in, so a new phone or an uninstall loses nothing.
Built 2026-12-09: brought over, migration run, a tick on the web reached the cloud and back.
Still to see: the same on her phone. Its Ibadah list commits are replaced by
item 2. Risale page counts: Kastamonu Lâhikası (268) matches risaleoku.com; the other 12 are not
checked yet (her plan says 5,228 pages in all, `src/data/ibadah.ts` adds up to 5,400).
Done when: `dayState.test.ts` passes — ticks from both sides are kept, reading entries from both
sides are kept once, a position comes from whichever side logged last — and a tick made on the web
shows on the phone.

**3. Prayer times on the phone.** Before the reminders, because a reminder is only as right as its prayer time. `adhan-js` replaces the Aladhan website. Three separate
settings: Hijri calendar, prayer-time method, Asr rule (Hanafi or standard). No default city:
use the device location, or ask.
Done when: `prayerTimes.test.ts` passes — a year of times for Aminat's city matches Diyanet's
published table within 2 minutes.

**4. Wird reminders.** At its prayer, each wird item sends a phone reminder with today's pages
("Hizbü'l-Hakaik p. 87–108"). Only the wird; other notifications stay parked. Android build.
Done when: `reminders.test.ts` passes — for any day, the schedule has one reminder per wird item at
its prayer's time — and Aminat has seen them arrive on her phone for one full day.

**5. Reading timer for the other wird items (the focus log).** Built for Risale-i Nur on 2026-12-09.
 Start, focus, stop on a wird item; the app
saves the minutes and the pages. That gives her real minutes per page, so the day's plan shows
honest time. Follows ADR 0007: the timer never stops at the estimate, and a stop before the
portion is done is saved as "at least X minutes". Shape: `src/types/focus.ts`. Tasks use the same
log next.
Done when: `focus.test.ts` passes — a session past its estimate is saved in full; a session
stopped before the portion is done is saved as a lower bound; minutes per page comes from
finished sessions only.

**6. The Islamic day.** One function, `islamicDayOf(time)`, used everywhere. Today starts at
Maghrib, then Isha, Fajr, Dhuhr, Asr. A switch date keeps every tick, streak and reading log
from before it on its old day. Write it up as ADR 0008 and amend R14 in the October design.
Done when: `islamicDay.test.ts` passes — the first Tarawih belongs to Ramadan 1; a 21:00 tick
belongs to the next Gregorian date's Islamic day; a 00:30 tick belongs to the same Islamic day
as the evening before; every moment maps to exactly one day (`fast-check`); totals from before
the switch date are unchanged.

**7. Hijri calendar setting.** Diyanet (default), Umm al-Qura, and a ±1 day adjustment. Each
calendar is stored as a list of month-start dates. First confirm, from Diyanet's own sources,
that Diyanet publishes its months in advance.
Done when: `hijri.test.ts` passes — every month start for 1447 and 1448 matches Diyanet's
published list and the official Umm al-Qura calendar exactly.

**8. Planning between prayers.** Today shows the windows between prayers, each with its free
minutes. A chore can be placed in a window. One-off chores only (builds on October design, Step 0).
Done when: `windows.test.ts` passes — windows plus prayers add up to the full day, to the
minute, for 365 days; a placed chore shows in its window and its minutes leave that window's free time.

## Iteration 2 — projects

- Projects and breaking them into tasks, placed into the prayer windows from iteration 1.

## Not now (parked on purpose)

- Desktop week board (prayer windows as rows, days as columns, Maghrib to Maghrib). Parked
  2026-12-08: Sunsama covers week planning for now. Layouts canvas: https://claude.ai/artifact/TwjNEhJSJoGAzekYpGPJRq
- Learning task estimates from the focus log (the estimator). Designed and parked:
  `docs/decisions/0007-estimate-cap.md`, `docs/superpowers/specs/2026-10-19-estimate-learner-design.md`, `src/types/focus.ts`
- Auto-planning ("Plan it for me"), the scheduling brain's fill score, re-flow at prayers
- Carry-over at the day change, and the "pushed 2×" counter
- Repeating chores and routines
- Life-area rename (Deen, Body, Home, People, Work & money), and where money lives
- Muhasaba analytics
- A voice agent that acts for you
- An MCP server for AI agents
- Moving the AI from n8n to a server function (the "secretary")
- Notifications other than the wird reminders
- Syncing readings, ticks and timer sessions across devices (she asked for cloud sync 2026-12-08;
  today only tasks sync, the rest has a daily cloud backup)
- Money tracking
