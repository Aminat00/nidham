# Nidham — The Scheduling Brain (design spec)

> **Superseded (2026-11-02).** What's being built is tracked in [ROADMAP.md](../../../ROADMAP.md). Where this doc disagrees with the October design (`2026-10-01-nidham-system-design.md`), the October design wins.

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
- **areaBalance** — an `area` starved over the trailing week scores higher, **and inner
  circles outrank outer ones** (§12, Principle 3). This is the literal balance engine, and
  it deliberately inverts the usual productivity default of chasing the loudest thing.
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

> **Amendment 2026-10-19 — [ADR 0007](../../decisions/0007-estimate-cap.md).** The
> "not a cap" rule above stands, and is now a recorded decision rather than a preference:
> `estimateMin` is a planning figure, and the focus timer must never stop at it, because
> the overrun is the only signal the §6 learner has. The owner's later request for a day
> calendar that "cannot exceed capacity" is met by a **separate** mechanism — a soft
> *day-capacity* check that states the overflow in minutes ("over by 45 min — what comes
> off?") and never refuses a drop. Two mechanisms, two names. The ADR explains why a hard
> cap in either place breaks the loop.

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

> **Amendment 2026-10-19 — the estimator is specified in
> [2026-10-19-estimate-learner-design.md](2026-10-19-estimate-learner-design.md), under
> [ADR 0007](../../decisions/0007-estimate-cap.md).** The loop above is unchanged; the
> arithmetic is replaced. "Rolling median ratio" becomes the geometric median of *log*
> ratios per bucket (durations are log-normal, so an arithmetic mean of ratios is the
> wrong operator), and the "minimum sample count" fallback becomes smooth shrinkage toward
> the global pool (`w = n/(n+k)`, `k ≈ 5`) — a sample-count threshold is a cliff, not a
> fallback. The bucket also yields a range (10th/90th percentile) and a `P(day fits)`
> figure from a 1000-draw simulation, not one number.
>
> The `FocusSession` sketch above is too thin to learn from. The shape to build is
> `src/types/focus.ts`, which adds the estimate as it stood when `play` was pressed, a
> completed/abandoned outcome, paused time and interruption count, and the window and day
> key — none of which can be reconstructed if they are not written at session time.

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

**1. The final `area` list — RESOLVED.** See §12.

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

> **Amendment 2026-10-19 — [ADR 0007](../../decisions/0007-estimate-cap.md).** "A
> *planning* figure, not a cap" stands. Two consequences for the timer, spelled out here
> because this is the section that justifies the overflow:
>
> 1. A session that runs past `estimateMin` is recorded **in full** — never clamped, never
>    auto-stopped, never written as `min(actual, estimate)`. The overrun is what the §6
>    learner is made of.
> 2. An item that was stopped *without* being finished gives a **lower bound** on its real
>    duration ("more than 40 min"), not a measurement. Summing those as if they were
>    complete biases every learned estimate downward. `outcome` in `src/types/focus.ts` is
>    what keeps the two apart.

**3. Muḥāsaba — RESOLVED: computed readouts + optional journaling.**
The primary content is **where the time actually went** — real minutes per life-area, per
ibadah, per goal, drawn from focus sessions and completions. On top of that, the user may
**type a written reflection** for the day, stored with it. So: computed truth first, the
user's own words second. Still no generated sentiment or motivational copy — the app
reports and the user reflects.

---

## 12. Life-areas + the principles behind them

The areas are grounded in the Risale-i Nur concept of **mütedâhil daireler** — nested
circles of duty, where *the smallest circle holds the greatest and most permanent duty*
and the pull of the larger circles distracts from the vital service in the smaller one
([Meyve Risalesi, 4. Mesele](https://erisale.com/?bookId=11&locale=tr&pageNo=217)).

**The areas — internal key, UI label, contents. Order = priority, inner circle first.**

| key | UI label (all languages plain) | Holds |
|---|---|---|
| `kalb` | **Faith** | Qurʾān, Risale, dhikr, duʿā — the *vazife-i asliye* |
| `ceset` | **Health** | body — food, sleep, exercise, treatment |
| `hane` | **Home & Family** | household, family, finances, admin |
| `mahalle` | **Community** | beyond the home — ummah, service, neighbours |
| `maiset` | **Work** | livelihood, provision |

`maiset` is deliberately **not** one of Nursi's circles — the sources never make work a
*daire*. It is included because it is where real hours go, and its worship-status comes
from niyyah plus keeping the farḍ, not from a circle of its own
([source](https://sorularlarisale.com/namazini-kildiktan-sonra-cenab-i-rezzak-i-kerimin-matbaha-i-rahmetinden-tayinatini-aramak-baskalara-bar-olmamak-icin)).

### Principle 1 — Niyyah is the unifier

Everything done for the sake of Allah is ibadah. There is therefore **no "spiritual" area
set against secular ones** — `Faith` is a domain of acts, not a sacred exception. Work is a
**fiʿlî duʿā** for rizq; it becomes worship through intention plus keeping the farḍ. The app
surfaces intention plainly (the niyyah line on Today: *"What am I doing today for?"*) and
never sorts the user's life into sacred and profane.

### Principle 2 — Means are yours, results are Allah's

> *"Tertib-i mukaddematta tefviz tembelliktir; terettüb-ü neticede tevekküldür."*
> ([source](https://sorularlarisale.com/tertib-i-mukaddematta-tefviz-tembelliktir-terettub-u-neticede-tevekkuldur-semere-i-sayine-ve-kismetine-riza-kanaattir))

Arranging the means is the servant's duty; leaving *that* to Allah is laziness. Leaving the
**result** to Allah is tawakkul. Therefore Nidham plans and records the **means** and never
scores the user on outcomes. Consequences that bind the implementation:

- A day where the user showed up but the outcome failed is a **kept** day. Streaks count
  *doing*, never *achieving*.
- The app **never congratulates** and never claims a result. It reports what was done.
- This is the reason behind the existing no-fluff rule, not merely a matter of taste.

### Principle 3 — Inner circle first

`AREA_ORDER` is a **priority ladder**, not a display order. The fill score (§5) weights
inner circles above outer ones, and Muḥāsaba can name the classic failure directly:
hours spent in the outer circles, minutes in `Faith`.

### Principle 4 — Plain language, depth on tap

The theology is encoded in the **mechanics, never the vocabulary**. No Risale terminology
appears in the UI — the area labels are five words any Muslim understands, and the teaching
arrives through behaviour: Faith always listed first, imbalance stated as a bare number,
outcomes never praised. **Ibadah** is kept as a tab name (pan-Islamic and universally
understood); **Muḥāsaba** carries a plain subtitle on first sight. The Risale sources live
in this spec and in code comments as the *origin* of the design. Optionally, an area may
offer a tap-through naming its concept and source — opt-in, never in the path.
