# Nidham roadmap

The one place that says what we're building now, what's next, and what is parked.
Every plan and spec under `docs/` is reference material. If one of them disagrees with this file, this file wins.

**Last updated:** 2026-12-21

## Three rules

1. **One thing in Now per session.** Since 2026-12-09 independent items may run at once, each in
   its own Claude Code session and branch, as long as they touch different files. Sessions do not
   edit this file; the main session updates it when their branch is merged, by Aminat's word.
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
column migrations were never run; fixed 2026-12-09. The day flips at midnight; the Hijri date on screen is Umm al-Qura with a ±1 day shift, while
prayer times follow Diyanet (they differ on 60 days of 2026; item 7 fixes it).

## Done

- **1. Safety net** (2026-12-08, `d2d08bd`). `backup.test.ts` passes.
- **Risale-i Nur part of the daily wird, with the reading timer** (2026-12-09). `ibadah.test.ts` and
  `focusLog.test.ts` pass. The timer is item 5's focus log, first used here.
- **2. Daily wird** (2026-12-09). `wird.test.ts` passes. Her answers of 2026-12-09: Qur'an 10 pages a
  day; Mülk daily and Fetih in the Hizb round; tahajjud du'a p. 228–233; Cevşen counted in parts.
  The Hizb round starts on Monday (my default, hers to change). Fath, Baqarah and the old 14-day
  Hizb cycle are off the screen; their history stays saved.
- **2b. Readings and ticks in the cloud** (2026-12-09, `0343c63`). `dayState.test.ts` passes; the
  `user_state` table is live and a tick on the web reached the cloud and back. Still to see: the
  same on her phone.
- **5. Timer on every reading, tick and task** (2026-12-09, asked: "every ibadah is a task, every
  task needs logging"). Start on the Qur'an and Cevşen cards, a play button on every wird tick, and
  "Start timer" in task detail (project steps open it too). One focus screen for all; Stop asks pages
  or parts for a reading, Done / Not finished for a tick or a task. `focusLog.test.ts` passes.
- **Risale page counts** (2026-12-12, `9e2951e`). All 13 books match the risaleoku.com reader,
  5,461 pages in all (her plan "Risalem II" says 5,228; not yet explained). `ibadah.test.ts` checks
  the total. Kastamonu ends at p. 254, not 268.
- **3. Prayer times on the phone** (2026-12-12, `ba220c1`). adhan-js replaces the Aladhan website;
  Hijri calendar, method and Asr rule are separate settings; no default city (device location, or
  ask). `prayerTimes.test.ts` passes: every day of 2026 for Madinah, her city, is within 1 minute
  of Diyanet's Medine table. Still to see on her phone: the location prompt and Profile's place name.
- **Nidham on the phone** (built 2026-11-15 on branch `nidham-claude-account-dd9393ee`, brought here
  2026-12-09): `npm run apk`, and a reminder 15 minutes before each prayer. `reminders.test.ts` passes.
  Still to see: one reminder arriving on her phone with the app closed.

## Now

**Order, decided 2026-12-21.** Aminat asked for a planner, a LaunchGood log, her 90-day plan and
tester readiness in one go, and to build them one by one. Nidham now replaces Sunsama for the
week (her answer 2026-12-21), so the week board leaves Not now. Build in this order:

1. **11. Tester readiness** (below, in progress).
2. **12. 90-day plan.** Her words: "I always forget to work on it." Risale from Kastamonu
   Lâhikası p. 238; Ummah Accelerator weeks from 16 Dec with a daily outreach count and
   check-ins on 14 Jan, 13 Feb and 15 Mar; daily blocks for MIN, the influencer checker,
   LaunchGood and Nidham that come back on Today until done (built on Rhythms, item 10). All seed data.
3. **13. Time log: where my hours really go** (her words 2026-12-21: "analyse on what really I am
   spending my time and how I can improve my life"). First part built with item 12: ▶ on every work
   block on Today, minutes shown on the row, every timer session saved in `user_state`. Still to
   build: a weekly view of hours per block and area. Analytics later, on the same saved sessions.
4. **14. Easier Cevşen and Qur'an tracking** (asked 2026-12-21: "not quite interactive, it just
   adds pages"). Tap-first instead of typing numbers. Mockup on a Claude Design canvas first.
   Includes drag and drop for the Risale book order and marking books read (asked 2026-12-21;
   today it is ↑ ↓ and a tap). Needs a drag library (react-native-gesture-handler + reanimated),
   so a new APK.
5. **6. The Islamic day**, then **8. Planning between prayers** grown into the daily planner:
   the five prayers as milestones, an hour-by-hour view, simple and tap-first (ADHD).
6. **15. Week and month views**, Maghrib to Maghrib, prayers as rows (earlier layouts:
   https://claude.ai/artifact/TwjNEhJSJoGAzekYpGPJRq).

Items 9, 6a, 4 and 7 below keep their place after these unless she moves them.

**11. Tester readiness (asked 2026-12-21).** Built on branch `tester-readiness`:
`supabase/migration-2026-12-21-lock-functions.sql` stops anyone calling `handle_new_user` and
`rls_auto_enable` over the API (both stay working as triggers) and pins `touch_updated_at`'s
search path; "My readings" in Profile lets each person turn readings on or off and set Risale and
Qur'an pages a day (synced in `user_state`); a new person starts Risale at the first book's opening
and sets their own spot with "Change position". The profile row on sign-up already worked live
(2 users, 2 profiles on 2026-12-21).
Done when: `readingsSetup.test.ts` passes; the migration is run (with her OK) and the Supabase
security advisor shows no SECURITY DEFINER warnings; leaked-password protection is on (she turns it
on in the dashboard: Authentication → Sign In / Providers → Email); a test sign-up gets a profile row.


**Waiting (2026-12-12):** 6a is built on branch `claude/say-it-logs-it-af14d7` and waits for item 9,
because it needs the AI.

**10. Rhythms v1 (asked 2026-12-12, moved to Now 2026-12-13).** Root cause: chores, personal
care, suhba and Friday nights repeat, but Nidham only holds one-off tasks she remembers to type,
so the prep happens late or at random. v1: recurring items, either on set weekdays (prep before an
anchor: clothes and shoes the day before suhba, a nap on Thursday before Friday night) or every N
days since last done (nails, laundry, shoes), each in a prayer window. They show on Today on the
day they are due and stay until done. Her list is seed data she can edit, not code. Holy nights
(Miraj 4 Jan evening, Berat, Qadr) come after 6 and 7.
Done when: her seed list shows on the right days in a test week; a cycle item reappears N days
after it was done; a missed item stays on Today until done; she can add, edit and remove one on
the web app.

**9. AI without n8n (decided 2026-12-09).** Her n8n cloud trial ended, so voice and capture AI
are both dead (404). One Supabase Edge Function replaces n8n: the app sends the prompt, the
function adds the key and calls an OpenAI-style model API. Provider and model are settings, not
code, so a cheaper model (Kimi) or later her own server is a settings change. The key lives in
Supabase secrets, never in the app; she creates it and sets it herself.
Done when: capture, schedule and voice tests pass against the new call; 10 real sentences
(English, Turkish, Arabic, with prayer names) give the right entries through the live function;
a 10-second voice clip comes back as text; the APK bundle contains no model key.

**6a. "Say it, Nidham logs it" (decided 2026-12-09).** The capture box, typed or spoken,
understands log sentences ("Risale 30 pages in 25 minutes, Yasin done, Cevşen 40") and writes them
into the same log as the timer, with an Undo. The AI does the bookkeeping; she still says what she
did. The prompt and contract live in the app (`src/agent/captureContract.ts`,
`captureSystemPrompt.ts`); n8n only passes them on. Next after it, in her ranking: Done/Start
buttons on the prayer reminders (with item 4), then an evening check-in of what is not logged.
Done when: `runCaptureAgent.test.ts` passes — a log sentence becomes the right entries (pages for
Risale and the Qur'an, parts for Cevşen, ticks for the rest, minutes when said) and a task
sentence still becomes a task — and Undo removes exactly what was logged.

**4. Wird reminders.** At its prayer, each wird item sends a phone reminder with today's pages
("Hizbü'l-Hakaik p. 87–108"). Only the wird; other notifications stay parked. Android build.
Done when: `reminders.test.ts` passes — for any day, the schedule has one reminder per wird item at
its prayer's time — and Aminat has seen them arrive on her phone for one full day.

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

- Group hatm tracking (asked 2026-12-14). Rajab + Sha'ban group hatm: the group reads 10 pages
  a day starting at Juz 14 (1 Rajab = 10 Dec 2026) and wraps round to Juz 13 by 30 Sha'ban; each
  10-page portion is split in two, and she reads the second 5 pages (day n: Turkish mushaf pages
  261+10(n-1)+5 to +9; Madina mushaf one page later). Today card with tick and timer, an
  "excused" day (period) that someone covers or she makes up, mushaf switch (Turkish/Madina),
  all as seed data. Decided 2026-12-14: the group tracker is its own project (separate website,
  new Supabase project, email sign-in, her group's Rajab-Sha'ban hatm first). Nidham's part, later:
  a Today card that reads her pages from it. Rules: Turkish mushaf ends at p. 604, the reader of
  the last portion also reads the leftover pages; if Sha'ban ends on day 29, the leftover portion
  is read on the last day; an excused day is made up later by her, not her partner.
- Time log (asked 2026-12-12): every timer session goes to the cloud, not only the device, plus
  one-tap or Shortcut "doing: X"; later a weekly view of where the hours went by area.
- Each person's own Risale-i Nur book order (asked 2026-12-21). Today the 13-book order is hers
  for everyone; pages a day and the starting spot are per person (item 11).
- Learning task estimates from the focus log (the estimator). Designed and parked:
  `docs/decisions/0007-estimate-cap.md`, `docs/superpowers/specs/2026-10-19-estimate-learner-design.md`, `src/types/focus.ts`
- "I'm stuck" (asked 2026-12-09, a day she couldn't start work): she says the mess, Nidham
  answers with one 2-minute first step and a few timed blocks until the next prayer or meeting,
  parks the rest, and starts the timer on step 1. Uses capture (6a), the timer (5) and prayer
  times (3). Candidate to replace the evening planning agent.
- Auto-planning ("Plan it for me"), the scheduling brain's fill score, re-flow at prayers
- Carry-over at the day change, and the "pushed 2×" counter
- Repeating chores and routines
- Life-area rename (Deen, Body, Home, People, Work & money), and where money lives
- Muhasaba analytics
- A voice agent that acts for you
- ADHD coach for young users (stated 2026-12-09): agentic and voice-first, helps them start and
  follow through. "I'm stuck" above is its first piece. Stays inside Nidham (her choice
  2026-12-09; not a BuildGood entry).
- An MCP server for AI agents
- Local or private models: training her own and serving them in a private cloud (raised
  2026-12-09). Item 9 keeps the door open: pointing the function at her own server is a settings change.
- Notifications other than the wird reminders
- Syncing readings, ticks and timer sessions across devices (she asked for cloud sync 2026-12-08;
  today only tasks sync, the rest has a daily cloud backup)
- Money tracking
