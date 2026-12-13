# Nidham — the system design

> **Roadmap (2026-11-02).** What's being built is tracked in [ROADMAP.md](../../../ROADMAP.md). This design is still the main reference, with one change: the day now runs from Maghrib to the next Maghrib, which replaces R14 (Fajr to Fajr). The build steps below are re-ordered in the roadmap.

**Date:** 2026-10-01 (revision 2, after a five-lens review) · **Status:** design spec, approved in conversation, awaiting her written review
**Branch:** `phase-a-brain-fuel` · **How the app works today:** `docs/nidham-system.md`
**Technical annex:** `docs/superpowers/brainstorm/2026-09-30-architecture-brief-draft.md`. It holds the engineer-level detail: how data is stored, what the AI is allowed to do, when reminders fire, how old data is moved over. Where this document and the annex disagree, **this document wins**. Section 12 lists every place it overrides the annex, and maps the annex's step numbers to the ones here.

This document is written in plain language on purpose. It is the contract. Sections 7 and 8 are the only ones written for the builder; everything else is for Aminat.

---

## Words used in this document

- **Stretch** — the gap between two prayers. There are five: Fajr→Dhuhr, Dhuhr→Asr, Asr→Maghrib, Maghrib→Isha, Isha→next Fajr. Every item on Today sits in one stretch, or in "Anytime today".
- **Valid time** of a prayer — the time in which that prayer may still be prayed. It is not the same as the stretch. Fajr's valid time ends at sunrise; Isha's ends at Islamic midnight (halfway between Maghrib and Fajr). The others end when the next prayer starts.
- **Prayer day** — Nidham's day runs from Fajr to the next Fajr, not midnight to midnight.
- **Placed / unplaced** — to place an item is to put it in one stretch on one day. An unplaced item has no day yet; it waits in the second brain.
- **Tick** — marking a prayer, task or reading as done.
- **Diary line** — one written fact with a time: "prayed Asr 15:42", "spent 180 on groceries". Written once, never edited or deleted; a mistake is fixed by adding a correcting line.
- **Bookmark** (the annex calls it a cursor) — where she is in something long: page 120 of a 172-page book, lesson 13 of 40, and how fast she moves through it.
- **Fixed block** (the annex calls it a commitment) — a block of time that is already taken: a work block, a standing meeting, sleep, the Fajr reading time.
- **The secretary** — the one AI piece. It files what she says. It runs on the server, never on the phone.
- **The rules backup** — simple word-matching on the phone that files a sentence as one plain task when the AI cannot be reached.
- **The switch date** — the day the app changes from midnight days to Fajr days. Ticks before it keep their old day.

---

## 1. The problem Nidham solves

Nidham exists so that salah is the first thing in the day and everything else is arranged around it. Work, chores, money, self-care and projects all serve the spiritual life. Time is used well, and nothing important is lost because it was forgotten.

For a brain with ADHD, four functions do not run by themselves. Nidham stands in for them:

1. **Holding** a thought until it can be acted on.
2. **Bringing it back** at the right moment.
3. **Sizing** a thing: how long it takes, how much it costs.
4. **Starting.**

Every feature in Nidham must be a crutch for one of these four. If a feature does not map to one of them, it is cut.

The app today (see `docs/nidham-system.md`) is a good notebook. It holds things well. It does nothing for bringing back. It sizes things only in minutes, never in money. Its "AI" is four separate questions sent to a server (clean this sentence, make a plan, pick days, turn voice into text), each answered once with no memory of the others. The worship history, the most precious data, lives only on the phone.

---

## 2. Aminat's day, stored as data

| Fact | Value today | Where it lives |
|---|---|---|
| Wake | before Fajr | settings (Profile) |
| Reading time | from 15 minutes after Fajr until work starts: Qur'an and Risale-i Nur | a fixed block (so no plan can take that time) |
| Reading targets at Fajr | N pages Qur'an, M pages Risale (she sets N and M) | bookmarks |
| Reading positions | Risale: Muhakemat p.120; khatm, Hizb, al-Baqarah at their current pages | bookmarks |
| Work block A | 08:00–16:00 | fixed block, kind "work" |
| Work block B | 08:00–14:00 plus 16:00–20:00, on days with an evening meeting | fixed block, kind "work", applies on meeting days |
| Work days | **to confirm:** Sunday–Thursday (Saudi) or Monday–Friday (US team) | on each work block |
| Meetings | evening, US team; one row per standing meeting, stored in Riyadh time until she says the time is fixed in US time | fixed blocks, kind "meeting" |
| Sleep | early; usual sleep time she sets | settings |
| Location | Saudi Arabia, from the phone's GPS | settings (last known) |
| Prayer calculation method | **to confirm:** the app today defaults to Diyanet (Turkey); the Saudi official method is Umm al-Qura | settings |
| Asr method | **to confirm:** standard or Hanafi | settings |
| Attends Jumu'ah at the mosque | **to confirm**, default no | settings |
| Week start / weekend | Sunday / Friday–Saturday | settings |

**Rule R11 (values are data, never code).** Nothing about Aminat lives in the code. The first time the app starts, it fills every row above with her values, and she can change any of them in Profile. When a second person joins, onboarding is a screen that fills these same rows.

Seven things in today's code break this rule and move to data in Step 1: the Risale starting position and the reading paces (`src/data/ibadah.ts`), the Istanbul location the app silently uses when it has no GPS (`src/data/prayerTimes.ts`), the Diyanet default method (same file), the made-up demo prayer and tesbihat times (`src/data/demo.ts`, `src/data/seed.ts`), the demo user name "Yusuf" (`src/data/demo.ts`), and the minutes a prayer, tesbihat and each reading are assumed to take (the annex puts them in code).

---

## 3. The four parts

### 3.1 The diary
Every fact gets one line with a time stamp, and lines are never erased: "captured this", "filed it as a chore", "placed it after Asr tomorrow", "carried it to today", "prayed Asr at 15:42", "read 5 pages of Risale", "spent 180 on groceries", "salary came in". Items (tasks, projects, routines, ideas) stay editable rows; the diary is the history next to them.

What it gives her: "carried 4 times", "logged 9 days ago", "read 32 pages this week", "600 on groceries this month". All counted, never guessed. The diary syncs to the cloud, so worship and reading history survive a lost phone.

Where it runs: on the phone (a small database inside the app) and in the cloud (Supabase, the online service that keeps a copy). Only the phone can add or change items. The cloud copy can look at them but never changes them.

### 3.2 The prayer clock
The day runs from Fajr to the next Fajr. It is split into the five stretches. Every item on Today sits in one of them, or in "Anytime today".

Each prayer also has its valid time (see the word list). Nidham tracks both: the stretch is where things are placed; the valid time is what "prayed on time" means.

**Free minutes.** For each stretch, the clock knows how many minutes are really free. Two numbers, because her work tasks belong *inside* the work block, not around it:

- **Personal free minutes** = stretch length − prayer and tesbihat (20) − the 15-minute stop before the next prayer − sleep − every fixed block that overlaps the stretch − reading due in it − personal items already placed.
- **Work free minutes** = the minutes of the work block that fall in this stretch − work items already placed there.

Example, the Dhuhr stretch on a work day (Dhuhr 11:45 → Asr 15:05, 200 minutes): personal free = 200 − 20 − 15 − 200 (work block covers it all) = 0; work free = 200 − 90 (two Linear tickets placed) = 110. Today shows "Dhuhr · work 110 free · 2 placed". Prayer and reading are always taken out first, so work can never squeeze them. The Fajr reading time is a fixed block too, so "Plan it for me" can never fill it with chores.

Prayer times are calculated on the phone, offline, from her GPS position, using a small piece of code (adhan-js) that does the sun-angle math and also gives sunrise and Islamic midnight. No internet needed. If the phone has no location yet, Today says "Set your location" and nothing is filed under a wrong day. Tahajjud and Witr are night rows inside the Isha stretch and belong to the day that began at the previous Fajr. The Hijri date shown on Today is the Hijri date of that day's Fajr; Nidham knows the Hijri day actually turns at Maghrib and uses that only in the Ramadan preset later.

### 3.3 The doorbell
A short, readable list of rules that decides what comes back to her and when. It is not AI. Every line it sends carries numbers, never feelings.

| When | What she sees | Buttons |
|---|---|---|
| 15 minutes before each prayer (R2) | "Asr in 15 min · stop · after: Qur'an 1 page · Risale 1 page · 2 placed." The focus timer pauses. If a meeting overlaps the prayer time: "Maghrib 17:40 · in meeting until 18:00." | Log pages |
| 30 minutes before a prayer's valid time ends, if it is not ticked | "Fajr not yet prayed · time ends 05:52." (Fajr: before sunrise. Isha: before Islamic midnight.) | Prayed |
| At wake-up time, then 90 minutes later, then 3 hours later; stops as soon as she opens the app | "From last night: 4 placed · Dhuhr 2, Asr 1, Isha 1 · visa in 12 days." Or on a night with no plan: "No plan last night · 2 deadlines this week · 1 carried 3×." It shows the plan for the day that is starting, even though the clock has not reached Fajr yet. | Open |
| When a work block starts | "First thing: Draft the visa letter · 45 min." The item is the earliest work item placed inside this work block, or the project's next step if it is placed here. If nothing is placed: the three most pressing work items with their reasons, and she picks one. | Start focus · Place one |
| When the last work block or meeting of the day ends (R13). If that moment never comes, for example on a day off, 10 minutes after Maghrib. Last resort: one hour before usual sleep. Never inside a 15-minute stop. | "Plan tomorrow? 3 dated · visa in 12 days · laundry due · khatm 3 pages behind." Opens the two-minute Evening Plan. | Plan now · After Maghrib · After Isha |
| 14, 7, 3 and 1 days before a deadline, and on the day | "Visa renewal · 3 days." | Open |
| An item carried 3 times | The row shows "carried 3×". | Reschedule · Drop · Split |
| An idea untouched for 30 days | "Still want this?" | Keep · Drop |
| A routine on its due day | In its usual stretch: "Laundry · last done 9 days ago." | Done · Skip |
| Items filed by the rules backup or voice notes not yet transcribed | One line in the evening list and in Needs attention: "3 to review." | Open |
| Friday, when Dhuhr (or Jumu'ah) is ticked, or at Asr if not (from Step 6) | The weekly picture: minutes per area, what got nothing. | Open |
| App not opened for 48 hours | "N things waiting." | Open |

**Limits.** The salah lines (the 15-minute stop and "not yet prayed") and the wake-up line are the frame of the day: they are always sent, they ignore quiet hours, and only the per-prayer switches in Profile can silence them. Everything else counts toward a ceiling of six a day. When more than six qualify, Nidham drops in this order, last first: weekly picture, idea check, carried 3×, routine due, first thing, plan tomorrow, deadline on the day. Nidham sends nothing when there is nothing to say. A normal day is about 8 to 10 notifications, most of them the five salah stops she asked for.

**Today always has an attention band.** A "Needs attention" band at the top of Today shows the top three items with the number behind each one, plan or no plan. The ranking is written in section 8.

### 3.4 The secretary
The one AI piece. She talks, it files. It reads stories, not commands: "Today I did the laundry and read five pages, I spent 180 on groceries, and I need to call the dentist next week." It splits that into piles:

- things that **happened** → diary lines (did laundry, read 5 pages, spent 180)
- things to **do** → tasks (call the dentist, due next week)
- things she **wants** → ideas with a price (toothbrush, 250)
- things she is **wondering about** → ideas without a price
- a **big goal** ("I want to start an AI business") → it starts the project interview

It then shows one short card: "Logged 3 · 1 task · 0 wants." It never interrupts with a question while she is talking; it files its best guess and she corrects afterwards by tapping or by saying "no, that was 45."

Three hard rules built into the app itself, not just written as instructions to the AI (an instruction the AI can ignore; a rule in the app it cannot):

1. **It never picks a day.** It may only repeat the words she used. The app turns those words into a date. "Tomorrow", "Thursday", "after Asr" place the item. "Next week", "this month", "soon" set a due range and leave the item unplaced; it shows as "due next week" in Needs attention and in the Evening Plan until she places it. No words, no date.
2. **It never invents an amount.** A price or a sum must appear as digits in her sentence.
3. **It never places anything on her day**, except through "Plan it for me", which she presses. "Plan it for me" is arithmetic on the phone, not the AI.

It may create a fixed block when she describes one ("I have a standing meeting at 6:30 on Tuesdays"), shown as a card she can undo.

Where it runs, in plain terms:
- The secretary is one small program on the server, next to the database (Supabase calls this an "edge function"). A clerk in the back office, not on her phone.
- The secret passwords that let Nidham talk to the AI live only there, never on the phone.
- The phone sends her sentence plus a short picture of what she has open. The clerk answers with a list of instructions ("add task: call dentist, due next week", "log: spent 180 on groceries"). The phone carries them out and writes the diary lines.
- If the AI service is down **or the phone is offline**, the two cases look the same to her: the rules backup files the sentence now as one plain task marked "filed by rules, review", and the secretary refiles it properly on the next successful call. The rules backup cannot split a story, log money or log pages; the raw sentence is kept so nothing is lost.
- A voice note is saved as audio first, before it is turned into text, so a failed conversion never loses the thought. Voice-to-text also moves to the server in Step 2, behind her login.

---

## 4. What she can do

- **Capture in one tap.** Open the app, press the button, type or speak. Two seconds. It lands sorted.
- **Talk in stories.** A whole paragraph of "I did, I spent, I need, I want" becomes facts, tasks and wants.
- **Money by saying it.** "Spent 180 on groceries." "Paid 2,000 for the visa." "Salary came in." Nidham keeps the books: this month's income, what went out by category, what big costs are coming (visa, rent, border trip), what is free. The wishlist shows each want's price next to "free this month". After two full months it shows her usual spend per category, counted, not set by hand. (R6)
- **Find a half-remembered thing.** "What was that software I wanted to sign up for?" searches every sentence she ever said, on the phone, even offline. (R7)
- **See Today around the prayers.** Five stretches, prayer times, the tasks and reading between them. Everything placed shows somewhere. (R1)
- **Read in bites.** A Fajr reading target that spreads its leftover across the rest of the day, in proportion to the time she actually has. (R3)
- **Follow a big project daily.** "I want to start an AI business" → a short interview → a roadmap of milestones and small steps with one "start here". The next step is ranked into Needs attention every day, and "AI business: 5 days since last step" appears when it stalls. (R4)
- **Track courses like reading.** "Lesson 13 of 40" is the same shape as "page 120 of 172". Weekly progress and a finish date at her pace, for each course. (R5)
- **Plan tomorrow in two minutes.** Seven rows with reasons, tomorrow's stretches with free minutes, which work block tomorrow uses (one tap to flip it), tap where things go. Or "Plan it for me" (one reason per line, change any), or snap a photo of the paper plan.
- **Start.** One item, one timer, its subtasks and notes, nothing else on screen.
- **See the whole life weekly.** Minutes per area (deen, body, home, people, work and money), what got zero, pages read, prayers on time and late, project steps done.

---

## 5. Rules decided in this conversation

- **R1 · Everything between two prayers shows there.** Today draws every placed item in its stretch. The current code hides anything placed under "morning", "afternoon", "evening" or "anytime". Step 0 fixes the screen (morning → Fajr stretch, afternoon → Dhuhr, evening → Isha, anytime → a visible "Anytime today" section). Step 1 rewrites the saved data once, so the old labels disappear.
- **R2 · Stop before salah.** 15 minutes before each prayer: a reminder to stop and prepare, carrying what comes after the prayer (reading share, placed items) and a "Log pages" button. The focus timer pauses at the adhan. On by default for all five, with a per-prayer switch in Profile. These lines ignore quiet hours and the daily ceiling.
- **R3 · Reading targets spread their leftover.** She sets a Fajr target once (for example 6 pages Qur'an, 4 pages Risale). Whatever is not read by the time a stretch starts is divided over the stretches still left today, in proportion to each stretch's personal free minutes, counting the Isha stretch only until her usual sleep time, and skipping any stretch with fewer than 10 free minutes. Shares round up; the last stretch takes the rest; reading more than a share empties the later ones. Only logged pages count. Leftover is **not** added to tomorrow's target; the bookmark's "pages behind pace" already tells the truth without piling up debt. This is a switch per reading bookmark, on by default for Qur'an and Risale, never for courses. She wrote the rule; the app carries it out. This is the one change Nidham may make during the day without asking.
- **R4 · The project's next step comes back daily.** For every active project, the next undone step gets a bonus in the Needs-attention ranking until she places it; the "first thing" line at work start names it when it is placed in that block. "N days since last step" appears after 5 days.
- **R5 · Courses are bookmarks.** A course is "lesson N of M" with a weekly pace, tracked by the same code as the Qur'an khatm. Courses do not spread (R3 is for daily reading only).
- **R6 · Money is a second resource, same engine as time.** Free money this month = expected income − obligations due before the next pay day − what she already spent since the last pay day. Example: salary 9,000 on the 1st; visa 2,000 due on the 20th; spent 1,400 so far → free 5,600. She tells Nidham her salary once ("I get 9,000 on the 1st"); Nidham assumes it until she says otherwise. Obligations are tasks with an amount and a deadline (visa, rent, border trips); "paid 2,000 for the visa" marks that obligation done and logs the spend, never both as separate costs. Wants are ideas with a price. There are no manual budgets. After two full months the usual spend per category (average of the two) is shown, and she may set a spoken limit ("keep eating out under 300") if she wants one.
- **R7 · Find.** Search over every raw sentence she ever said, on the phone. First version finds the exact words she typed. Later the AI can also match things she described differently ("that dentist thing" finds "call Dr. Hamid").
- **R8 · The secretary never asks during capture.** It files its best guess with the raw sentence kept, and she corrects by tap or by a follow-up sentence.
- **R9 · The model never picks a day or an amount.** Dates, deadlines and sums come only from her quoted words, resolved by the app. Day words place; range words ("next week") set a due range only.
- **R10 · Unfinished things carry over by themselves; nothing hides.** At Fajr, every placed item still open moves to the new day's "Anytime today" section, and its carried count goes up by one. "Carry to next stretch" during the day is her tap and does not count. The row shows "carried 3×" from the third time.
- **R11 · Values are data.** See section 2.
- **R12 · No fluffy copy.** Every surface shows computed facts or nothing. No encouragement, no "you did great", no generated summaries.
- **R13 · Plan tomorrow when the work day ends.** The anchor is the end of the last work block or meeting that day; on a day with neither, 10 minutes after Maghrib; last resort one hour before usual sleep. It never fires inside a 15-minute stop. The push offers "Plan now · After Maghrib · After Isha". Nidham notes which moment actually got her to plan, so after four weeks the numbers show which one works for her. The Evening Plan places items on the day that starts at the next Fajr.
- **R14 · The day is Fajr to Fajr.** Completions, streaks and "today" use the prayer day. A tick at 00:30 belongs to the day that started at the previous Fajr. "Prayed on time" means inside the prayer's valid time, not inside the stretch; a late prayer is still ticked and counted as late, never hidden. Opening the app in the hour before Fajr already shows the coming day.

---

## 6. What Nidham never does

- It never plans her day unless she presses "Plan it for me."
- It never invents a date, a deadline, a price, or an amount.
- It never sends encouragement or sentiment.
- It never knows about money or events she did not mention. It can only make mentioning them fast.
- It never recovers a name she never said. (It can find anything she did say.)
- It never deletes or moves a prayer. On a travel day she can mark "travelling", and Dhuhr with Asr, Maghrib with Isha share one valid time for the reminders and the counts; nothing is hidden.
- It never sends her exempt days anywhere: they stay on the phone, never reach the cloud or the secretary, and Today's prayer rows show nothing on those days.

---

## 7. The data (for the builder)

**Items**, one editable row each. Six kinds: `task`, `project`, `milestone`, `step`, `routine` (chores, self-care, tesbihat, awrad; recurring, with minutes), `idea` (notes and wants; a want is an idea with a price).

Columns: id · kind · title · area · raw text · capture id · source (her, secretary, rules, system, import) · created at · updated at · completed at · deleted at · status (open, done) · carried count · deadline · deadline words · due range · day (prayer day) · stretch · exact time (optional) · minutes · minutes source (agent, user) · amount · currency · money category · recurrence · paused until · subtasks · link · parent · order · start here · energy (optional, read only by "Plan it for me"). The old `urgency` and `category` columns are frozen in Step 1 and dropped later. `prayer_window`, `energy`, `sort_time` stay filled with neutral defaults so nothing else has to change.

**Life areas**, five, from the innermost duty outward: `kalb` (deen), `ceset` (body and self-care), `hane` (home, chores, admin), `mahalle` (people, family), `maiset` (work and money). Display labels: en "Deen · Body · Home · People · Work & money"; tr "Kalp · Beden · Hane · Mahalle · Maişet"; ar "قلب · بدن · بيت · حيّ · معيشة". A project belongs to one of the five; there is no separate "project" area. Old values map once: spiritual → kalb; personal, chore, admin, errand → hane; self-dev, project → maiset. **To confirm with her:** the word for body ("ceset" or "beden"), and whether family is home or people.

**Diary lines**, written once: id · time · prayer day · stretch · type · subject (item, bookmark, prayer, capture) · details · source · capture id · replaces (the line this one corrects; sums skip replaced lines). Types in Step 1: captured, filed, placed, carried, done, undone, prayed (with tick time and on-time or late), read (bookmark, from, to), exempt (phone only). Step 2 adds spent (amount, currency, category, obligation), income, refiled, merged. Step 3 adds plan made, notification fired, notification opened, focus started, focus paused, focus stopped, skipped, dropped, kept, location changed. Imported history from the old app gets time 12:00 of its day, source "import", counts for streaks, never for on-time.

**Bookmarks** (`cursors`): key · title · unit (page, lesson) · segments (name and total; Risale has 15 books, a course has 1) · position (segment, place) · pace (per day or per week) · minutes per unit · Fajr target · spread switch · paused until · cycle days (Hizb) · cycle count. Seeded: Risale-i Nur, Qur'an khatm, Hizb, al-Baqarah. Any course she names is added as a row.

**Fixed blocks** (`commitments`): title · kind (work, meeting, sleep, reading, other) · area · applies when (always, meeting days, no-meeting days) · weekdays · start · end · time zone · minutes. A day is a meeting day when any meeting row falls on it. A block may cross Fajr. Work start = earliest work block that applies today; day close = latest work or meeting block that applies today.

**Settings** (`profiles`): display name · language · last known location · calculation method (adhan-js name; the old Aladhan id is mapped once: 13 → Turkey, 4 → UmmAlQura, 3 → MuslimWorldLeague) · Asr method · time zone · wake time · usual sleep time · quiet hours · per-prayer stop switches · Isha valid-time end (midnight or Fajr) · attends Jumu'ah · week start · weekend days · Hijri adjustment (−1, 0, +1) · prayer minutes (15) · tesbihat minutes (5) · switch date · currency · expected monthly income and pay day · spoken spend limits · notification ceiling (6) · calendar-feed secret · travelling flag. Exempt-days range lives on the phone only.

**Server-side only**: usage lines per secretary call (tokens, cost); interview threads (Step 4); push tokens (Step 6); a private storage bucket for audio and plan photos; a local outbox for sentences typed offline.

**Prayers** are built into the app. They are not entries in her list, so nothing can edit, move or delete them. The prayer-times record holds seven times: Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha, Islamic midnight.

One phone is assumed for now. A second device needs a per-row merge; it is listed in the annex and not built until it is real.

---

## 8. The formulas (for the builder)

- **Needs-attention ranking** (also the Evening Plan's seven rows): the annex's weight in §3.3 (deadline closeness, carried count, age, area with inner circle first, overdue routine, long items slightly down) plus 1 for an item that is the next undone step of an active project, plus 1 for an item with a due range that has started. Every row shows the reason that scored highest.
- **Reading spread (R3)**: at each stretch start, remaining = target − logged today. Eligible stretches = this one and the later ones whose start is before usual sleep time and whose personal free minutes ≥ 10. Share = remaining × (this stretch's free minutes ÷ sum of eligible free minutes), rounded up; the last eligible stretch takes whatever is left. Zero when remaining is zero, the bookmark is paused, or the day is exempt (Qur'an bookmarks pause automatically on exempt days; Risale continues). Free minutes subtract share × minutes per unit.
- **Free minutes**: as written in 3.2, personal and work separately. Items without minutes count 0 and the day line adds "N without an estimate".
- **Free money**: as written in R6. Month = pay day to pay day. Usual spend per category = average of the last two full months, shown only when both have at least one line.
- **"Plan it for me"**: the annex's fill score (§3.3), bound by free minutes per kind (work items into work free minutes, everything else into personal), leaves 20% slack, one reason per line, never touches the reading block.
- **Learned estimates (Step 6)**: median of the last five timed runs of items with the same kind and area; never overwrites a minute count she set.
- **"Days since last step"** = days since the latest done line on any step of the project, else since the project was created. **"Untouched"** = no diary line with that item in 30 days.

---

## 9. Where the thinking runs, and what happens to n8n

- **Rules** (prayer clock, doorbell, reading spread, free minutes, "Plan it for me", all counting) run on the phone as ordinary code, no AI involved, with automatic checks that prove each rule does what this document says.
- **The secretary** runs as the small server-side program from 3.4. The AI passwords stay there. In Step 2 it reads nothing from the database: the phone sends it the picture it needs (settings, the open items that matter most, projects with their current step, bookmarks, the last ten things filed, possible duplicates). It hands back instructions; the phone carries them out. The phone calls it through Supabase's own function call, so no new web address is needed.
- **n8n is taken out of the heart of the app.** Today's n8n recipes are rigid step-by-step scripts: they cannot remember the previous sentence, cannot look anything up, and the instructions they give the AI no longer match what the app expects back. Worse, the voice-note address is public: anyone who knows it can send audio and run up her bill. From Step 2, capture and voice-to-text no longer go through n8n; the capture, scheduling and "direct" code paths are deleted. The one n8n recipe keeps one job until Step 4: the project interview, reached through the same web address it uses today (the app already has a separate setting for it, `EXPO_PUBLIC_PROJECT_AGENT_URL`). After Step 4 nothing in the app needs n8n. It stays around as an optional side door for things that start in other apps (a forwarded receipt email, a Linear ticket), if that ever becomes possible.
- **Before n8n capture is switched off**, the secretary must pass a test set of 30 to 50 sentences she writes in English, Turkish and Arabic: right kind 90% of the time, right area 85%, invented dates zero.

---

## 10. Build order

Each step is usable on its own. If work stops after any step, she has something that works.

| Step | What is built | What she can use when it is done |
|---|---|---|
| **0 · one weekend** | Today shows everything between prayers (R1, screen only). Unfinished items carry over at the day change with a count kept in the phone's saved data (R10). The "how full is today" number adds up real minutes. The code that placed project steps on days by itself is deleted, along with the unused scheduling agent, so plans land unplaced from here on. The Istanbul default is removed. | Today finally shows what she placed; nothing vanishes; nothing is placed for her. |
| **1a · safety net** | A developer-only "copy my data" button that writes the phone's saved data to a file. The one big file that holds all the app's logic today (752 lines, no automatic checks) is split in two: the rules, which get checks, and the screens, which only display. The new code is run against the copy of her real data and must give the same answers. No behaviour change. | Nothing visible. The ground is safe to build on. |
| **1b · the item columns** | Items gain kind, the five areas (with the one-time mapping), raw sentence, created-at, carried count, deadline, due range, amount and currency. Saved items under the old labels are rewritten once (R1). | Items carry their history. |
| **1c · the diary** | Diary lines on the phone and in the cloud. Worship and reading history reach the cloud for the first time, imported from the old saved data. | History is safe. "Carried 3×", "logged 9 days ago" appear. |
| **1d · her settings** | Settings, fixed blocks and bookmarks become real rows filled with her values (R11), with a Profile editor. Days are still midnight days in this step. | Her day lives in Profile, not in code. |
| **2 · the secretary** | The server-side secretary, powered by Claude. Capture, stories, money by saying it, find (R6–R9). Voice saved before transcription; voice-to-text moves behind her login; the public n8n voice address is deleted. The rules backup and the offline waiting line. Usage and cost line in Profile. Capture leaves n8n after the test set passes. Placing by her words uses today's online prayer times until Step 3. | She talks in sentences. The money picture exists. She can find old thoughts. |
| **3a · the prayer clock** | Prayer times, sunrise and Islamic midnight calculated on the phone from GPS, no internet. The day becomes Fajr to Fajr (R14) with a switch date, so old ticks keep their day and no streak breaks. Stretches with free minutes, personal and work. The fixed-block editor with the two work blocks and the reading block. Prayers ticked with "on time" or "late". Exempt days (phone only). | The day on screen is her real day. |
| **3b · the doorbell on screen** | The Needs-attention band, the reading spread (R3), the Evening Plan with "Plan it for me", "first thing", the wake-up line, the simple focus timer. All as on-screen surfaces first. | The app has an opinion about what matters, with numbers. |
| **3c · notifications** | The doorbell lines as real notifications with buttons, the ceiling and the drop order, the 15-minute stop (R2), the "not yet prayed" line. A calendar link (with a secret in it) that shows tomorrow's placed items in her phone's calendar. A photo of the paper plan attached to the day. This step needs a proper version of the app installed on her phone (the Expo Go preview cannot show notifications) and an Apple developer account. She does this part herself. | The app comes to her. |
| **4 · the project roadmap** | The interview moves to the server-side secretary and keeps going if she switches apps halfway. Plans land unplaced; the next step is ranked into Needs attention daily (R4). Courses as bookmarks (R5). n8n fully off; the last two agent settings deleted. | The AI business has a roadmap and a step every day. Forgotten courses come back. |
| **5 · one place for everything** | Routines for chores and self-care with recurrence, skip and pause. Subtasks and shopping lists. The rules backup understands Turkish and Arabic day words and Islamic dates (Ramadan, Eid, Jumu'ah). The travelling flag. | Chores and self-care live in the system and come due by themselves. |
| **6 · push, focus, the weekly picture** | Notifications sent from the server, so they still arrive when the app has been closed for days. The full focus timer, with time estimates that get better from how long things actually took. The weekly picture per area. | Honest weekly numbers. Estimates get truer. |
| **7 · intake and export** | Bank SMS or a receipt shared into the secretary. Optionally, Nidham can look at her Linear tickets (never change them) and bring the ones assigned to her into capture. Export of all her data as a file. Reading the paper-plan photo. | Money without even saying it. Her data is hers. |
| **Dated** | Ramadan preset (Tarawih, khatm in 30 days, sahur and iftar blocks, Umm al-Qura's longer Isha gap), January 2027. Onboarding screens when a second person is real; they fill the rows in section 2. | |

---

## 11. Risks

- **Splitting the big file.** 752 lines of logic with no automatic checks. Mitigation: Step 0 changes behaviour without restructuring; Step 1a restructures behind a check built from a copy of her real data; the old saved data is kept untouched for the next two app versions.
- **The root-cause fix lands one step later.** Secretary before doorbell is her call (section 13, D1). Mitigation: Step 0 already stops things from vanishing, and Step 3b puts the attention band on screen before notifications exist.
- **Notifications need a real build.** The preview app cannot show them; a real install on her phone can, and that needs an Apple developer account. Mitigation: only Step 3c waits for it; 3a and 3b run in the preview app. If she refuses notification permission, the app falls back to a count badge inside the app.
- **Wrong prayer times poison every tick.** Mitigation: offline calculation, GPS first, a check against known Riyadh times for a named method and date, "Set your location" instead of a wrong default, and her persisted method choice is mapped, never overwritten.
- **The secretary starts deciding.** Mitigation: it cannot send a date or an amount; dates come from her words; placement only via the button; every diary line says who wrote it: her, the secretary, the rules, or the system.
- **Too many notifications and she mutes them.** A normal day is 8 to 10, five of them the salah stops she asked for. Mitigation: the ceiling and drop order for everything else, quiet hours, silence when empty, and Nidham counts how many it sent against how many she opened, so ignored lines show up in the numbers and can be cut.
- **Cost.** Roughly a few cents per capture at today's prices; thirty captures a day is on the order of tens of dollars a month. Shown in Profile from Step 2. Verify prices before Step 2.
- **A solo builder with ADHD and a day job.** Mitigation: every step ships alone; Step 0 is a weekend; Step 1 is four small slices.

---

## 12. Where this document overrides the technical annex

Step numbers inside the annex follow the annex's own order. Map: annex Step 0 → here 0; annex 1 → 1a–1d; annex 2 + 3 → 3a–3c; annex 4 → 2; annex 5 → 1b + 5; annex 6 → 4; annex 7 → 6; annex 8 → 7.

1. **Schedule.** Work is 08:00–16:00 (or 08:00–14:00 plus 16:00–20:00), meetings in the evening, early sleep. Every annex example built on "work 17:00–01:00" is void. Where the annex says `work.start` it means the start of the active work block; `day.close` means the end of the last work or meeting block.
2. **Build order.** Secretary (Step 2) before the prayer clock and doorbell (Step 3). The annex had bring-back first.
3. **n8n switch-off.** Capture and voice-to-text leave n8n in Step 2; only the project interview stays, on its own setting, until Step 4. The annex switched everything off at once and changed the agent-mode setting; here that setting is left alone until Step 4.
4. **Pre-prayer stop (R2)** is a new line, on by default, carrying the after-prayer content and a Log-pages button. The annex's notification at the moment a prayer window opens stays off. The "not yet prayed" line uses the prayer's valid time (Fajr: sunrise; Isha: Islamic midnight), 30 minutes before, not the stretch end. The prayer-times record gains sunrise and Islamic midnight; the annex's "no sunrise field" is void.
5. **Salah lines and the wake-up line are outside the daily ceiling and quiet hours.** The annex's "lowest weight dropped first" applies only to the rest, in the order written in 3.3.
6. **Reading spread (R3)** is a new rule and the one change Nidham may make during the day without asking, because it only carries out a standing instruction she set.
7. **Work blocks are capacity, not subtraction.** Work items are placed inside the work block; each stretch has personal and work free minutes. The reading time is a fixed block. Sleep is subtracted. The annex's single free-minutes formula is void.
8. **Carry-over at Fajr (R10).** Unfinished items move to the new day's "Anytime today" with the carried count up by one. The annex's "rollover pushes" is kept in substance but the word is "carried", and her own "carry to next stretch" tap during the day does not count.
9. **Courses as bookmarks (R5)** is new; bookmarks gain title, unit, segments and an open key.
10. **Money as a second resource (R6):** items gain amount, currency and money category; settings gain expected income, pay day, currency and spoken limits; spent and income are diary lines; a payment can close an obligation. The annex's "no items columns for finance" is void. Still no manual budgets unless she says one.
11. **Find (R7)** is a read-only search on the phone the annex had cut.
12. **Values are data (R11)** is explicit, with the seven code constants named in section 2.
13. **Fajr-to-Fajr day arrives in Step 3a**, not Step 1; diary lines use midnight days until the switch date; from then on the annex's rule decides which day an old tick belongs to. The annex's `islamic_day` column is named `prayer_day`.
14. **Plan-tomorrow anchor (R13):** end of the last work or meeting block; 10 minutes after Maghrib when there is none; last resort one hour before usual sleep; buttons "Plan now · After Maghrib · After Isha". The annex's "meeting end + 30 minutes" and its opt-in meeting-end line are void.
15. **Step 2 secretary reads nothing from the database**; the phone sends the picture. The annex's server-side read under her login starts in Step 4 with the interview.
16. **Fixed blocks gain kind and applies-when**; settings gain Jumu'ah, week start, weekend days, Asr method, Hijri adjustment, calendar-feed secret, travelling flag; exempt days are phone-only and never reach the secretary's picture.
17. **The secretary gains a "start the interview" outcome** in Step 2, so a big goal still reaches the n8n interview until Step 4.
18. **Decisions D1–D6 from the annex** are resolved in section 13.

---

## 13. Decision log

| Date | Decision |
|---|---|
| 2026-09-27 | She decides, Nidham assists. Clerical work (filing, sorting, logging) is done by the AI; deciding what to show her and when is done by fixed rules she can read; "Plan it for me" is a button she presses. |
| 2026-09-27 | Root cause: Nidham stores but never brings back. |
| 2026-09-30 | Four-part shape: diary, prayer clock, doorbell, secretary. Items stay editable rows; history is written once and never erased. The server never changes items. |
| 2026-09-30 | n8n removed from the core; one Supabase server-side program holds the keys. |
| 2026-10-01 | Money is a second resource with the same engine as time (R6). Find over her own words (R7). |
| 2026-10-01 | Build order: diary → secretary → prayer clock and doorbell → roadmap → the rest (D1). Reason: the two pains she named with real examples that week, money and story-dumping, both need the secretary; the doorbell follows one step later and Step 0 already stops things from vanishing. |
| 2026-10-01 | Schedule corrected: work 08:00–16:00 or split with evening meetings; Fajr reading block; early sleep. Plan-tomorrow at the end of the last work block or meeting (D2). Meeting rows stored in Riyadh time until she says otherwise (D3). |
| 2026-10-01 | Pre-prayer stop 15 minutes before each prayer, on by default, outside the ceiling (R2, D4). |
| 2026-10-01 | Reading targets spread leftover in proportion to free time, only until sleep; no debt carried to tomorrow (R3). |
| 2026-10-01 | Courses tracked as bookmarks (R5). Project next step ranked into Needs attention daily (R4). |
| 2026-10-01 | Tailor for Aminat now; onboarding later; all her values are data rows (R11). |
| 2026-10-01 | Exempt days: a range, default 7 days, "still exempt?" check on day 7; phone-only; Qur'an bookmarks pause, Risale continues; prayer rows show nothing (D5). |
| 2026-10-01 | Work items from Slack and Linear: paste or share into capture now; a read-only Linear look-up in Step 7 (D6). |
| 2026-10-01 | **To confirm with her:** work days (Sun–Thu or Mon–Fri); prayer calculation method (Umm al-Qura or Diyanet) and Asr method; whether she attends Jumu'ah; the word for the body area and where family belongs. |
