# Nidham — Ibadah & Balance Engine (roadmap)

> **Superseded (2026-11-02).** What's being built is tracked in [ROADMAP.md](../../../ROADMAP.md). Where this doc disagrees with the October design (`2026-10-01-nidham-system-design.md`), the October design wins.

**Date:** 2026-07-28
**Status:** Roadmap — the ordered map, NOT a build spec. Each phase gets its own
design spec → plan when we reach it.
**Why this doc:** the ibadah work is ~5 tangled features. This orders them so each
ships alone and feeds the next, and so the scope feels held, not overwhelming.

---

## The vision in one line

This is **head-problem #2 — spiritual habits** (capture and projects are #1 and #3).
The day should hold the user's ibadah *and* her tasks, each with a real time cost, so
Nidham can schedule a whole balanced day around the prayers. That balanced-day
scheduler is the **balance-engine north star** — the ibadah work is its on-ramp,
because it produces the data the engine needs.

---

## The one new primitive: a reading cursor

Most ibadah items already fit the app's model (see Phase 1). Only **one** new idea
recurs everywhere, so name it once:

> A **reading cursor** = a devotion that *advances through a corpus over days* instead
> of a yes/no. Shape: `{ corpus, total, position, cadence, dailyTarget? }`.
> Each day it proposes "read pp X–Y"; on completion it advances the position and logs
> what was read.

One primitive, four uses:

| Use | Corpus | Cadence |
|---|---|---|
| Risale-i Nur | 15 books in order, ≈ 5,939 pp (now Muhakemat 120/172) | daily, open-ended |
| Qur'an khatm | 604 pp | daily portion |
| Hizb al-Ḥaqāʾiq (minus Jawshan + Dalāʾil) | 173 pp | 14-day cycle, resets |
| Surah al-Baqarah | ~48 pp | daily or split |

---

## The ibadah inventory (captured; details confirmed in Phase 1)

Daily, anchored to a prayer window — these are the app's existing **wird** shape:
- Surah al-Mulk — after Maghrib / before sleep
- Jawshan al-Kabīr — after ʿIshāʾ (100 parts, ~40 min)
- Dalāʾil an-Nūr — daily
- Surah al-Wāqiʿah — daily *(anchor to confirm)*

Progress-cursor items: Risale-i Nur, Qur'an khatm, Hizb al-Ḥaqāʾiq (2-week cycle),
Surah al-Baqarah.

**Open questions to resolve when Phase 1 starts:**
- "Hizbul · Qayyik · Murya" — couldn't parse; user to spell out.
- Which prayer window anchors Risale reading, Qur'an khatm, al-Wāqiʿah.
- Book count: 14 stated vs 15 listed (likely "İman ve küfür Muvazeneleri").
- Per-item time estimates (only Jawshan ≈ 40 min known so far).

---

## Phases

### Phase 1 — Ibadah tracker (START HERE)
**Goal:** a dedicated screen to track the day's ibadah + long-running progress.
**New:** the reading-cursor concept; per-day reading log (book + pages); progress views
(khatm ring, Risale position, Hizb 2-week bar).
**Reuses:** wird category, prayer-window anchors, the dated completion log, MonthCalendar.
**Ships alone:** yes — daily tracking is useful on day one, no engine needed.
**Feeds:** produces the completion history + durations everything below depends on.

### Phase 2 — Time budgets
**Goal:** every recurring item carries a real duration; the day's committed ibadah time
is summed into the day-load line Today already shows.
**New:** an `estimate` on recurring items; a true day-cost total.
**Reuses:** the day-load line, isLoadBearing accounting.
**Feeds:** the scheduler now knows what a day actually costs.

### Phase 3 — Auto-schedule on open (the balance engine)
**Goal:** opening the app lays down the day — ibadah portions in their windows, then
tasks/projects fitted around the remaining time by urgency.
**New:** budget-aware placement; "schedule the day" on open.
**Reuses:** the scheduler agent, prayer windows, capacity cap. Same engine, richer input.
**Depends on:** Phases 1–2 (needs durations + the cursor's daily portion).

### Phase 4 — Notifications
**Goal:** per-window reminders ("After ʿIshāʾ: Jawshan, ~40 min").
**New:** a standalone Expo-notifications subsystem.
**Depends on:** Phase 3 (a scheduled day to remind about).

### Phase 5 — Week / month views
**Goal:** see "what's important" beyond today — the app plans across weeks and out to
next month, and the user can see it.
**New:** week/month aggregates of load + deadlines.
**Reuses:** MonthCalendar as the seed; Today stays the day view.
**Depends on:** Phase 3 (something meaningful to aggregate).

---

## How to read this map

- Build **top-down**; don't start a phase before the one it depends on ships.
- Each phase is its **own** spec → plan → implementation cycle. This doc doesn't design
  any of them — it just fixes the order and the dependencies.
- The cursor primitive is designed once in Phase 1 and reused, never re-invented.
