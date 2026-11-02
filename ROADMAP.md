# Nidham roadmap

The one place that says what we're building now, what's next, and what is parked.
Every plan and spec under `docs/` is reference material. If one of them disagrees with this file, this file wins.

**Last updated:** 2026-11-02

## Three rules

1. **One thing in Now.** Finish it before starting the next.
2. **Done means proven.** An item is done only when the test on its "Done when" line passes and the work is committed.
3. **New ideas go to Not now first.** They move up only by a decision written here.

## Decisions this rests on (2026-11-02)

- **The day runs from Maghrib to the next Maghrib.** This replaces R14 (Fajr to Fajr) in the October design.
- **The Hijri calendar is a setting.** Diyanet by default for Aminat; Umm al-Qura; a ±1 day adjustment for moon-sighting countries.
- **Work deadlines stay Gregorian.** Sunset never moves a "due Monday".
- **Iteration 1 is the spiritual foundation. Iteration 2 is projects.**
- When older docs disagree with each other: this file wins, then the October design
  (`docs/superpowers/specs/2026-10-01-nidham-system-design.md`) with its annex
  (`docs/superpowers/brainstorm/2026-09-30-architecture-brief-draft.md`), then everything older.

## Where we are

**Built:** capture (type or speak, the AI files it), the Tasks backlog, task detail with a
Gregorian/Hijri month calendar, the project interview with milestones and steps, minute
estimates on tasks, the Ibadah tab (Risale page by page across the books, Qur'an khatm, the
Hizb cycle, daily Qur'an and awrād ticks, a 35-day consistency view), cloud copy in Supabase. Pushed tasks come back the next day (fixed 2026-11-02, `c92f0dd`).

**Not right yet:** the day flips at midnight; prayer times come from a website with Istanbul
as the fallback city; the date on screen follows the Saudi calendar while prayer times follow
Diyanet.

## Now

**2. Safety net.** A "copy my data" export before anything touches saved dates (October design, Step 1a).
Done when: `backup.test.ts` passes — an export of the saved data re-imports with the same
item, tick and reading-log counts.

## Next — iteration 1: the spiritual foundation (in order)

**3. The Islamic day.** One function, `islamicDayOf(time)`, used everywhere. Today starts at
Maghrib, then Isha, Fajr, Dhuhr, Asr. A switch date keeps every tick, streak and reading log
from before it on its old day. Write it up as ADR 0008 and amend R14 in the October design.
Done when: `islamicDay.test.ts` passes — the first Tarawih belongs to Ramadan 1; a 21:00 tick
belongs to the next Gregorian date's Islamic day; a 00:30 tick belongs to the same Islamic day
as the evening before; every moment maps to exactly one day (`fast-check`); totals from before
the switch date are unchanged.

**4. Hijri calendar setting.** Diyanet (default), Umm al-Qura, and a ±1 day adjustment. Each
calendar is stored as a list of month-start dates. First confirm, from Diyanet's own sources,
that Diyanet publishes its months in advance.
Done when: `hijri.test.ts` passes — every month start for 1447 and 1448 matches Diyanet's
published list and the official Umm al-Qura calendar exactly.

**5. Prayer times on the phone.** `adhan-js` replaces the Aladhan website. Three separate
settings: Hijri calendar, prayer-time method, Asr rule (Hanafi or standard). No default city:
use the device location, or ask.
Done when: `prayerTimes.test.ts` passes — a year of times for Aminat's city matches Diyanet's
published table within 2 minutes.

**6. Planning between prayers.** Today shows the windows between prayers, each with its free
minutes. A chore can be placed in a window. One-off chores only (builds on October design, Step 0).
Done when: `windows.test.ts` passes — windows plus prayers add up to the full day, to the
minute, for 365 days; a placed chore shows in its window and its minutes leave that window's free time.

**7. Ibadah trackers check.** Keep what's built. Ask Aminat how she reads Jawshan and
Hizbü'l-Hakaik, and set the tracking unit to match. Check the Risale page counts in
`src/data/ibadah.ts` against the printed books (the code lists 15 books; she said 14).
Done when: Aminat has signed off the units and page counts, and `ibadah.test.ts` covers
book-to-book roll-over in `advance()`.

## Iteration 2 — projects

- Projects and breaking them into tasks, placed into the prayer windows from iteration 1.

## Not now (parked on purpose)

- Focus timer and learning how long tasks take. Designed and parked:
  `docs/decisions/0007-estimate-cap.md`, `docs/superpowers/specs/2026-10-19-estimate-learner-design.md`, `src/types/focus.ts`
- Auto-planning ("Plan it for me"), the scheduling brain's fill score, re-flow at prayers
- Carry-over at the day change, and the "pushed 2×" counter
- Repeating chores and routines
- Life-area rename (Deen, Body, Home, People, Work & money), and where money lives
- Muhasaba analytics
- A voice agent that acts for you
- An MCP server for AI agents
- Web version, Sunsama-style calendar board, drag and drop, kanban board
- Moving the AI from n8n to a server function (the "secretary")
- Notifications
- Money tracking
