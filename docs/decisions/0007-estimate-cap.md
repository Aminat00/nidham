# 0007 — `estimateMin` is not a cap: day capacity is soft at plan time, the estimate is never enforced at run time

## Status

Accepted — 2026-10-19.

Parked — 2026-11-02. Focus and estimate learning are on the Not now list in [ROADMAP.md](../../ROADMAP.md).

First ADR in this repo. Numbers 0001–0006 are unassigned; decisions made before this
directory existed live in the dated specs under `docs/superpowers/specs/`. Later ADRs
continue from 0008. Format is Nygard: Context, Decision, Consequences, Rejected
alternatives. Copy this file as the template.

## Context

The approved scheduling-brain design says twice that the estimate is not a limit.

From [§5, The fill](../superpowers/specs/2026-07-28-scheduling-brain-design.md):

> `estimateMin` guides the fill but is **not a cap** — an item too big for the remaining
> budget may still land, and simply **continues in a later window** (§11.2). Nothing is
> auto-split into two items.

From §11.2 (Items spanning windows — RESOLVED) of the same spec:

> `estimateMin` is a *planning* figure, not a cap. The fill may place an item whose
> estimate exceeds the remaining budget when it is the right next thing — the overflow
> simply carries.

The owner has since asked for the opposite: a drag-and-drop day calendar where you
**cannot** plan beyond a task's estimated time, with the estimates learned from a focus
log. Both halves of that request are wanted. They cannot both be built as written,
because of how the learning half works.

### Why a hard cap and the learning loop cannot coexist

§6 of the same spec defines the sensor. On completion it records
`(taskType, estimateMin, actualMin)` and keeps a rolling median of `actual / estimate`
per bucket. That ratio is the whole correction: it is what makes future guesses truer.

A ratio needs the two numbers to be able to disagree. If the focus timer stops at the
estimate, then `actualMin` can never be larger than `estimateMin`, so:

1. every completed session reports a ratio of at most 1.0,
2. the median ratio settles at 1.0,
3. the learner concludes the estimates are already perfect,
4. it applies a correction of ×1.0 forever, and the estimates never move.

The app would look like it was learning while measuring only its own ceiling. **The
overrun is the only training signal the loop has.** Everything else in the log is
agreement, and agreement teaches nothing.

The same thing happens one level up at plan time. If a drop onto the calendar is refused
when the day is full, the cheapest way past the refusal is to edit the estimate upward
until the drop goes through. That edit sets `estimateSource: 'user'`, which by §6 means
the item is never scaled again — so the lock does not produce discipline, it produces a
fake estimate and removes that item from learning permanently.

### The second reason, which matters from day one

Right now there is no learning at all and no focus log. The entire cold-start prior for a
captured task is three hard-coded numbers in `src/state/schedule.ts:79`:
`deep → 60`, `admin → 15`, `light → 30` minutes. In week one, every estimate the app
holds is one of those three numbers or an unvalidated guess from the capture agent. A hard
cap built on those numbers would refuse real work on the strength of a constant someone
typed. The app would be unusable exactly when trust is being established.

### What the owner actually asked for

Read plainly, the request is "stop me from planning a day I cannot do". That is a
statement about **the day**, not about the task. The word "cap" was carrying two
different mechanisms, and the contradiction is in the word, not in the wish.

## Decision

Split "cap" into two mechanisms with different names, different homes, and different
hardness.

| | Applies at | Hard or soft | Why |
|---|---|---|---|
| **Day capacity** | plan time — dropping onto the calendar, or the auto-fill | **Soft.** Visible and honest: "over by 45 min — what comes off?" Never a refused drop. | A refused drop gets worked around, usually by inflating the estimate, which poisons the data at the source. And in week one the estimates are uncalibrated, so a lock makes the app unusable. |
| **Task estimate** | run time — the focus timer | **Never enforced.** The overrun is recorded in full. | The overrun is the learner's only signal. A soft chime or a line on screen at the estimate is fine. A stop is not. |

So: `estimateMin` is a planning figure, exactly as §5 and §11.2 said. The day-capacity
check is a new, separate thing, and it reports rather than refuses.

## Consequences

**What `estimateMin` means after this.** `Item.estimateMin` (`src/types/item.ts:83`) is a
prediction, used for exactly two jobs: it is the number the day-capacity arithmetic sums,
and it is the denominator the learner divides actual minutes by. It is never a permission
and never a limit. Nothing in the codebase may read it as "the most this item is allowed
to take".

**`estimateSource` keeps its one job.** `'user'` means the learner must not scale that
item's estimate (§6). Because a refused drop would push the user into setting that flag to
get work past the lock, the no-refusal rule above is what keeps the flag meaningful.

**What the day-capacity check reads.** The sum of `estimateMin` over the items placed on a
day (or in one prayer window), against that window's free minutes as computed in spec §3.
Two rules carry over from the plain-language contract
(`docs/superpowers/specs/2026-10-01-nidham-system-design.md` §8, "Free minutes"): an item
with no `estimateMin` counts as 0 minutes, and the day line states how many such items
there are, so a missing number is reported rather than hidden. Range-checking the number
is `sanitizeEstimateMin`'s job (`src/data/estimate.ts:34`) and only its job — the capacity
check must not re-check positivity or clamp to `DAY_MIN`, or the rule drifts into two
places.

**What the check outputs.** A number and a question, not a boolean. The over-capacity
indicator shows planned minutes, free minutes, the difference, and — once there is a focus
log — the probability the day fits (see
[`2026-10-19-estimate-learner-design.md`](../superpowers/specs/2026-10-19-estimate-learner-design.md)).
It never blocks the gesture. Per the standing no-fluff rule (§12 Principle 2, and R12 of
the system design) the indicator reports computed minutes and says nothing about how the
day feels.

**The auto-fill is still bounded, and that is not a contradiction.** "Plan it for me"
stops at the free-minutes budget and leaves slack (spec §5, "Never overfill"; system
design §8, 20% slack). That is the planner declining to add more work on its own
initiative. It is not the app refusing a placement the user made by hand. The two are
different actors and only the first one may stop.

**What the focus timer must NOT do.** It must not stop, auto-complete, or pause itself
when elapsed time reaches `estimateMin`. It must not clamp the minutes it writes to the
session row, and it must not write `actualMin = min(actual, estimate)` anywhere. The only
things that end a running session are: the user stops it, the item is completed, or the
app is told the session was abandoned. The 15-minute pre-prayer stop (system design §5,
R2) **pauses** the timer; a pause is not an end, and paused time is tracked separately
(`pausedMs` in `src/types/focus.ts`).

**The log must keep the overrun distinguishable.** Because the signal is the overrun, the
focus log has to record whether a session ended with the item finished or merely stopped.
An unfinished item's minutes are a lower bound, not a measurement. The schema for that is
`src/types/focus.ts`; the arithmetic is in the learner design doc.

**`LOAD_CAP` is unaffected for now.** `LOAD_CAP = 3` (`src/state/schedule.ts:87`) is the
old crude count cap in the offline scheduler. It is also a soft planning number, not a
lock, and it keeps its current behaviour. Minutes supersede it when Phase B lands; nothing
in this ADR changes it today.

**The spec no longer contradicts the build.** §5, §6 and §11.2 of
`2026-07-28-scheduling-brain-design.md` carry dated amendment notes pointing here.

## Rejected alternatives

**1. Hard timer cap — stop the focus timer at `estimateMin`.** Rejected because it
destroys the learner's only input, by the mechanism described in Context. Worth being
precise about where the signal would have to come from instead, since that is the test any
argument for a hard cap has to pass:

- *From sessions the user restarts after the cap fires.* This is the same overrun with
  extra friction, plus a gap of unknown length in the middle. Strictly worse data.
- *From the user telling the app it took longer.* That is a survey, not a sensor. §6 calls
  the timer "the sensor" on purpose; replacing a measurement with a self-report is the
  thing the design was built to avoid.
- *From nothing — just use the agent's guess forever.* Then the estimates never improve,
  and the calendar's capacity line is permanently built on three hard-coded constants.

There is also a statistical reason beyond the ratio collapsing. A capped session is
**right-censored**: it tells you the task took *at least* the estimate, not that it took
the estimate. A median computed over censored observations as if they were complete is
biased low by construction. That bias tightens the planned day, which produces more
overruns, which produces more capped sessions — a loop that gets worse the longer it runs
and reads, from the outside, like the app being bad at estimating.

**2. Hard plan-time cap — refuse the drop when the day is full.** Rejected for the two
reasons in Context: week-one unusability on an uncalibrated prior, and the fact that the
cheapest route past a refusal is to inflate the estimate, which sets
`estimateSource: 'user'` and removes the item from learning for good. A lock on a number
the user controls is not a constraint; it is a prompt to change the number.

**3. Auto-split an item that exceeds the remaining budget into two items.** Already
rejected by §5 ("Nothing is auto-split into two items") and §11.2, and this ADR adds a
measurement reason: splitting destroys the single estimate-versus-actual pair the learner
needs, because neither half has a real estimate of its own. It also creates filing work,
which §7 forbids ("must never become filing work for the user").

**4. Keep one word, "cap", and decide its hardness per screen.** Rejected. That ambiguity
is what produced this contradiction. The two mechanisms get two names: *day capacity* and
*task estimate*.
