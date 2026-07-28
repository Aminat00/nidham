# Nidham — The Scheduling Brain (design spec)

**Date:** 2026-07-28
**Status:** Approved design → ready for implementation plan
**Scope:** The balance-engine north star — the loop that plans the day from real time.
Covers Phases 2–3 of the [ibadah + balance roadmap](2026-07-28-ibadah-balance-roadmap.md)
(time budgets → auto-schedule) plus the measurement layer they depend on, and the type/IA
decisions from the LLM-council session. NOT in scope: notifications (roadmap Phase 4),
week/month views (Phase 5).

---

## 1. Why

Nidham can already capture a thought, decompose a goal into steps, and track ibadah. What
it cannot do is the thing it was always for: **look at a real day, see what time is
actually free, and fill it well.**

Today's scheduler places items in a prayer *window* with only a crude count cap. It does
not know how long anything takes, does not know when the user is at work or asleep, and
never learns. That is the gap this spec closes.

**The loop, in one line:**

> know the day → find the free minutes → fill them well → measure what really happened → learn

```
capture ──► agent files task (+ estimate) ──► BRAIN drops it in a free window
   ▲                                                      │
   └──── estimates get truer ◄── focus timer measures ◄────┘
```

---

## 2. Decisions that frame everything

Settled in brainstorming + the council session. These are the constraints the design obeys.

| Decision | Choice |
|---|---|
| Plan granularity | **Windows + minutes budget** — prayer windows stay the containers; each carries a free-minutes budget. No clock-pinning unless the user opts in. |
| Fixed time | **Recurring commitment blocks** (sleep / work / class), defined once per typical week. |
| Fill policy | **Smart weighted blend** — deadline + energy-fit + life-area balance + priority, with a visible "why this?". |
| Re-planning | **Re-flow at prayer checkpoints** (~5×/day) + on completion. Not continuous. |
| Estimates | **Agent guesses → user can override → timer refines** (per-task-type memory). |
| Backlog IA | **One backlog.** Task-vs-goal is derived (has steps?), never a category or a tab. |
| 4th destination | **Muḥāsaba** — daily reflection + the life/ibadah/goals analytics. |

---

## 3. Free minutes — what the brain subtracts

A window's **free minutes** = its span (this prayer → next prayer, from live prayer times)
minus:

1. the prayer + its tesbihat (fixed, small),
2. any **ibadah** anchored to that window (readings carry a pace; awrād carry a duration),
3. any **commitment block** overlapping it.

### Commitment blocks (new)

The user defines their typical week once. A block is deliberately *window-anchored*, not
clock-anchored, so it survives shifting prayer times:

```ts
interface Commitment {
  id: string;
  title: string;           // "Work", "Sleep", "Class"
  area: Area;              // doubles as the life-area for analytics
  days: number[];          // 0–6, which weekdays it applies to
  windows: Window[];       // which prayer windows it covers
  minutes?: number;        // partial cover; omitted = covers the whole window
}
```

Blocks do double duty: they are also **where the user's time actually goes**, so Muḥāsaba
can report life-area balance including work and sleep — not just discretionary tasks.

**Override:** a single day can drop or add a block without touching the weekly pattern.

---

## 4. Estimates — three layers

Every schedulable item gets `estimateMin: number` (minutes).

1. **Agent guess (primary).** Both agents already reason about the task, so they emit the
   estimate as one more field — no separate estimator agent, no extra round-trip.
   - Capture agent: `CaptureTask` gains `estimateMin`.
   - Project agent: its existing free-text `estimate` ("~2h") becomes structured
     `estimateMin` (its prompt already produces one per step).
2. **User override.** Task detail exposes the estimate; setting it marks the item
   `estimateSource: 'user'` so learning never overwrites a deliberate choice.
3. **Learned correction (per-task-type memory).** See §6.

---

## 5. The fill — how a window gets packed

For each window, take all eligible candidates (unscheduled or scheduled-today items that
are load-bearing), score them, and greedily fill until the free-minutes budget is spent.

```
score = w1·deadline + w2·energyFit + w3·areaBalance + w4·priority
```

- **deadline** — closer/overdue scores higher; overdue is a hard boost.
- **energyFit** — window energy vs item energy. Early windows (Fajr/morning) favour
  `deep`; late/tired windows favour `admin`/`light`.
- **areaBalance** — an `area` that has been starved over the trailing week scores higher.
  This is the literal balance engine.
- **priority** — `startHere` steps and the current step of an active project outrank
  arbitrary backlog items.

**Rules:**
- `estimateMin` guides the fill but is **not a cap** — an item too big for the remaining
  budget may still land, and simply **continues in a later window** (§11.2). Nothing is
  auto-split into two items.
- An unfinished item carries a **continuity boost** at the next re-flow, so the brain
  resumes it before starting something new.
- Never overfill: leaving slack is correct; a packed day is the failure mode.
- **Every placement carries a one-line reason** ("deep work, freshest window", "due
  tomorrow", "Health starved 6 days"). Non-negotiable — an ADHD user must be able to trust,
  and therefore see, the brain's reasoning. This is also the no-fluff rule: real computed
  reasons, never encouragement.

---

## 6. Focus timer — the sensor

A universal start/stop timer available on **any** item, including prayers and ibadah
(focus mode for Fajr is legitimate).

```ts
interface FocusSession { id: string; itemId: string; start: string; end?: string; minutes?: number }
```

- Start/stop from the item; sessions **accumulate** into `actualMin` — summed across every
  window and every day the item was worked in, since an item may span windows (§11.2).
- **Learning:** on completion, record `(taskType, estimateMin, actualMin)`.
  **`taskType` = `(area, energy)`** — no new taxonomy needed (see §7). The brain keeps a
  rolling median ratio per bucket and scales future *agent* guesses by it. Buckets below a
  minimum sample count fall back to a global ratio; user-set estimates are never scaled.
- Actuals are also the raw material for Muḥāsaba's analytics: real minutes per life-area.

---

## 7. Types — the council resolution

The council (5/5) rejected splitting Tasks into Tasks + Goals tabs. Summary of why, and
what replaces it:

- **Task vs Goal is structural, not a category.** A goal *contains* tasks (its steps), so
  two tabs would put the same atom in both. It also *mutates* ("email accountant" → "do my
  taxes"), forcing re-filing — executive-function poison. → **One backlog**; an item with
  steps renders as a tree, without them as a row. Derived, never picked.
- **The estimate-learning "type" ≠ a navigation type.** The ML's need for similarity is a
  backend fact; it must never become filing work for the user.
- **The tags already exist.** `energy` (deep/light/admin) is set by the capture agent on
  every task and carried on every project step — reliable, ready. `area` exists too but is
  **mixed**: it blends true life-domains (`spiritual`, `self-dev`, `personal`, `admin`,
  `chore`) with structural buckets (`errand`, `project`), and projects are tagged
  `area: 'project'` so a goal cannot roll up into a real life-area.

**Required cleanup (the only real new taxonomy work):** separate life-area from structure.
`area` becomes life-domains only, and **every** task *and* project carries one. `errand`
stays a `category`; `project` stops being an area.

- Capture never asks: the agent assigns an area, the user can one-tap change it.
- Nothing blocks capture. Ever.

---

## 8. Information architecture

```
Today  ·  Ibadah  ·  (+)  ·  Tasks  ·  Muḥāsaba
```

- **Today** — the day the brain planned. Still the answer to "what now?"; gains the
  per-window plan with reasons + the focus timer.
- **Tasks** — the one backlog (quick tasks and goals together, goals as trees).
- **Muḥāsaba** — **where the time actually went** (real minutes per life-area, per ibadah,
  per goal, from focus sessions) plus ibadah consistency, goal progress, estimate accuracy
  — and an optional **written reflection** the user types for the day (§11.3). The app
  already ships an "Evening Muḥāsaba" wird; this is its home, and the concept
  `persistence.ts` already anticipated.
- Symmetric 2 + 2 around the (+) falls out of this; symmetry was the nudge, not the reason.

---

## 9. Scope

**Phase A — fuel (must exist before the engine)**
- `estimateMin` on items; agent contracts emit it; task-detail override.
- `area` cleanup + backfill; projects get a real life-area.
- Commitment blocks: model, a simple weekly editor, per-window subtraction.
- Subtasks (already specced, unbuilt) + the agent short-title fix.

**Phase B — the engine**
- Free-minutes computation per window.
- Scored fill + placement reasons.
- Re-flow at prayer checkpoints and on completion; respect user locks.

**Phase C — measurement**
- Focus timer + `FocusSession` log.
- `(area, energy)` estimate learning.
- Muḥāsaba screen: life-area balance, ibadah consistency, goal progress, estimate accuracy.

**Later:** notifications (Phase 4), week/month views (Phase 5), calendar sync.

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| The brain feels like a black box and the user stops trusting it | Every placement shows its reason; manual override always wins and is respected on re-flow |
| Over-packed days create dread | Leave slack deliberately; never fill to 100% of a budget |
| `area` cleanup breaks existing items | Migrate with a mapping + default; `errand` stays a category, `project` items get a real area |
| Estimate buckets too sparse to learn | Only 3 energies × ~6 areas; fall back to a global ratio under a minimum sample count |
| Commitment-block setup is a chore that blocks adoption | Ship sensible defaults (sleep + a work block), fully skippable — the brain degrades to today's behaviour without them |

---

## 11. Open questions

**1. The final `area` list — STILL OPEN.** The working list is work · health · spiritual ·
self-dev · personal · admin. The user wants to explore reconstructing these life-domains
around a **Risale-i Nur** framing rather than a generic productivity taxonomy. Until that
is settled, the working list is what the code uses — it is an enum plus a mapping, so
changing it later costs one migration, not a redesign.

**2. Items spanning windows — RESOLVED: an item MAY span windows.**
If a task isn't finished when its window ends, it **continues in a later window**. It is
not split into two items and not force-fit into one budget. Consequences:

- `estimateMin` is a *planning* figure, not a cap. The fill may place an item whose
  estimate exceeds the remaining budget when it is the right next thing — the overflow
  simply carries.
- **Focus sessions accumulate.** Each start/stop appends a `FocusSession`; the item's
  `actualMin` is the SUM across every window and every day it was worked in. The
  estimate-vs-actual comparison (§6) uses that total, never a single session.
- An unfinished item stays eligible at the next checkpoint re-flow (§4) and is scored
  with a continuity boost so the brain resumes it rather than starting something new.

**3. Muḥāsaba — RESOLVED: computed readouts + optional journaling.**
The primary content is **where the time actually went** — real minutes per life-area, per
ibadah, per goal, drawn from focus sessions and completions. On top of that, the user may
**type a written reflection** for the day, stored with it. So: computed truth first, the
user's own words second. Still no generated sentiment or motivational copy — the app
reports and the user reflects.
