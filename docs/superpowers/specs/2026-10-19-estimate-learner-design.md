# Nidham — the estimate learner (design spec)

> **Parked (2026-11-02).** On the Not now list in [ROADMAP.md](../../../ROADMAP.md).

**Date:** 2026-10-19
**Status:** Specified → ready for an implementation plan. Not built.
**Replaces:** the loose "rolling median ratio" in
[§6 of the scheduling-brain design](2026-07-28-scheduling-brain-design.md) with a named
estimator. Everything else in §6 stands.
**Depends on:** [ADR 0007](../../decisions/0007-estimate-cap.md) (the estimate is never
enforced, so the overrun exists to learn from) and `src/types/focus.ts` (the log this
reads).

**Why a sibling doc rather than a new section in the 07-28 spec.** That spec is marked
*Approved design*; dropping four pages of arithmetic into it would mix what was approved
in July with what is being specified in October, and would leave §6 contradicting its own
appendix. The repo's convention is one dated doc per design under
`docs/superpowers/specs/`, so a dated sibling fits. §6 carries a pointer here, the same way
§5 and §11.2 point at ADR 0007.

---

## 1. What §6 said, and what is wrong with it

§6:

> The brain keeps a rolling median ratio per bucket and scales future *agent* guesses by
> it. Buckets below a minimum sample count fall back to a global ratio; user-set estimates
> are never scaled.

Three problems.

1. **"Median ratio" does not say in what space.** The arithmetic median of ratios treats
   "took half as long" (0.5) and "took twice as long" (2.0) as if they sat 0.5 and 1.0 away
   from correct. They are the same error in opposite directions. The right operator is
   multiplicative, not additive.
2. **The minimum sample count is a cliff.** At n = 4 the bucket is ignored entirely; at
   n = 5 it is trusted completely. One session changes the answer from "the global number"
   to "this wild five-sample median". Nothing about the data changes that much between
   four samples and five.
3. **A single number cannot answer the question the calendar asks.** "Does this day fit?"
   is a question about a distribution. A point estimate can only ever answer it as yes or
   no, and will be wrong about half the time at the boundary.

The method below is not invented. It follows **Evidence-Based Scheduling** (§7): keep the
ratio *distribution* per bucket, then simulate the day.

---

## 2. The unit of observation

One observation is **an item**, not a session. §11.2 already settled why: an item spans
windows and days, and its `actualMin` is the sum across every session it was worked in.

For item *i*:

- `actual_i` = sum of `focusedMin` over the item's sessions (`src/types/focus.ts`).
  Focused, so paused minutes are already out.
- `estimate_i` = `estimateAtStart` of the item's **first** session. Not the item's current
  `estimateMin` — the learner rewrites that, so using it would compare a number against a
  number derived from itself.
- `ratio_i` = `actual_i / estimate_i`.

**Admitted to the training set** only if all of these hold:

| Condition | Why |
|---|---|
| at least one session has `outcome: 'completed'` | otherwise `actual_i` is a lower bound, not a duration (§5) |
| `estimateAtStart` is a positive number | no denominator, no ratio |
| `estimateSourceAtStart === 'agent'` | the agent's guess is the thing being corrected; §6 keeps the user's own figures out of it |

Items with no timed session produce no observation. That is not a zero, and must never be
counted as one.

**Bucket** `b` = `(area, energy)` — read off the `Item`, per §6 and §7 of the 07-28 spec.
No new taxonomy. Note that `area` is still the pre-cleanup enum in `src/types/item.ts`;
the §7 cleanup has to land before buckets mean life-domains.

---

## 3. The multiplier — log space

For bucket *b* with observations `r_1 … r_n`:

```
L_b   = { ln r_1, …, ln r_n }
m_b   = median(L_b)                        // log-space centre of this bucket
m_all = median(all ln ratios, every bucket) // the global pool
```

**Why logs.** Task durations are positive, right-skewed, and wrong by *factors* rather
than by minutes — a 30-minute task that runs long runs 45 or 60 minutes, not 30 minutes
over. That shape is log-normal, so the errors are additive once you take logs, and the
median of the logs is the centre you want. Exponentiating it back gives the **geometric**
median ratio, which is symmetric in the way the errors actually are: 0.5 and 2.0 sit the
same distance from 1.0. Todd Little's measurements of real project estimates
("Schedule Estimation and Uncertainty Surrounding the Cone of Uncertainty", IEEE Software,
2006) are the empirical basis for the shape; an arithmetic mean of ratios is simply the
wrong operator for it.

A median rather than a mean, even in log space, because one 10× day — an item that sat
open through a broken afternoon — should not drag the bucket.

---

## 4. Shrinkage instead of the cliff

Blend the bucket toward the global pool, with the weight set by how much the bucket has
actually seen:

```
w_b  = n_b / (n_b + k),        k = 5
m̂_b  = w_b · m_b + (1 − w_b) · m_all
multiplier_b = exp(m̂_b)
```

Nothing is ignored and nothing is suddenly trusted. The curve is smooth:

| n_b | w_b | reads as |
|---|---|---|
| 0 | 0.00 | the global number, exactly |
| 1 | 0.17 | a nudge away from global |
| 5 | 0.50 | half its own, half global |
| 20 | 0.80 | mostly its own |
| 50 | 0.91 | essentially its own |

`k = 5` is the sample size at which a bucket gets equal say. It is a tuning knob, not a
law: it is the one number to turn if buckets feel too slow or too twitchy, and it should
sit in one named constant so it can be turned.

**Applying it.** For an item whose `estimateSource` is `'agent'`:

```
plannedMin = round(estimateMin × multiplier_bucket)
```

For `'user'`, `plannedMin = estimateMin`, untouched. §6's rule, unchanged.

**Cold start.** An empty log gives `m_all = 0`, so every multiplier is `exp(0) = 1.0` and
every estimate passes through unchanged. That is the honest behaviour: no correction until
there is evidence. The prior those uncorrected estimates come from is still the three
constants in `src/state/schedule.ts:79` (`deep → 60`, `admin → 15`, `light → 30`), which
is a separate decision and out of scope here.

---

## 5. Censored observations

An item worked but never finished tells you `actual ≥ sum of its focused minutes`. It is
**right-censored**.

- **Excluded** from `L_b` and from the simulation pool in §6. Including it as though it
  were complete biases the bucket low, and the bias compounds: lower estimates → tighter
  days → more overrun → more abandonment → more censored rows.
- **Retained** in the log, as lower bounds. Two honest uses:
  - *A warning.* If a large share of a bucket's items are censored, the multiplier is
    probably still too low, and that is a reportable fact — Muḥāsaba's estimate-accuracy
    readout should state it plainly: "11 timed items in deep/Faith, 3 never finished."
  - *A floor check.* If a censored lower bound already exceeds what the current multiplier
    predicts for that item, that is direct evidence the multiplier is too low.
- **Upgrade path, not built:** a Kaplan–Meier estimator uses censored observations
  properly instead of discarding them. Worth it only if censored rows turn out to be a
  large fraction of the log. Count them first.

---

## 6. A range, not a point — and then the day

### 6.1 Per item: the 10th and 90th percentile

Take the 10th and 90th percentile of the bucket's ratios, shrunk the same way, in log
space, toward the global pool's same percentile:

```
q̂_b(p) = w_b · percentile(L_b, p) + (1 − w_b) · percentile(L_all, p)
lowMin  = round(estimateMin × exp(q̂_b(10)))
highMin = round(estimateMin × exp(q̂_b(90)))
```

Shown as a range: `45–110 min`. The point estimate from §4 stays the one number the
capacity arithmetic sums; the range is what a human needs in order to not be surprised.

### 6.2 Per day: Monte Carlo

For the day's placed items and that day's free minutes:

```
for s in 1 … 1000:
    total_s = 0
    for each item i on the day:
        if estimateSource_i is 'user':
            draw = 0                            // no measured spread; see the caveat
        else with probability w_b(i):
            draw = a uniform random element of L_b(i)      // this bucket's own history
        else:
            draw = a uniform random element of L_all       // the global pool
        total_s += estimate_i × exp(draw)
P(day fits) = count(total_s ≤ freeMin) / 1000
```

Points that matter in the implementation:

- **Bootstrap, not a fitted curve.** Resampling the observed log-ratios assumes nothing
  about their shape, is fewer lines than fitting a log-normal, and degrades on its own to
  the global pool when a bucket is thin. The `w_b` mixture is the same shrinkage as §4,
  applied to draws instead of to a median, so the point estimate and the simulation cannot
  drift apart.
- **Seed it from the day key.** An unseeded simulation returns a slightly different
  percentage on every render, and a number that flickers is a number nobody trusts.
- **Round the output to the nearest 5%.** 1000 draws give a standard error of about 1.6
  percentage points near 50%. Showing "47%" claims precision the method does not have.
- **User-set estimates are the known soft spot.** They enter the simulation with no spread
  at all, which makes `P(fits)` optimistic on days built from hand-set estimates. The fix,
  when there is enough data, is a second pool of sessions where
  `estimateSourceAtStart === 'user'`. Until then this limitation is reported, not hidden.

### 6.3 What the calendar shows

This probability is the honest form of "you cannot exceed capacity" (ADR 0007). The
over-capacity indicator states the arithmetic and stops:

```
planned 440 min · free 370 · over by 70 · fits 20% of the time
```

No colour-as-judgement, no advice, no encouragement — R12 and §12 Principle 2. The drop
is never refused; the number is what changes.

---

## 7. Sources

This design follows published method rather than inventing one. Listed as the primary
sources they are; `[verify]` marks a detail not confirmed against the original.

- **Joel Spolsky, "Evidence Based Scheduling", Joel on Software, 2007.** The method this
  spec follows: keep each estimator's *distribution* of estimate-to-actual ratios, then
  Monte-Carlo the schedule to get a probability rather than a date. §2, §3 and §6 are this
  applied to one person and one day. Published 26 October 2007 `[verify exact date]`.
- **Todd Little, "Schedule Estimation and Uncertainty Surrounding the Cone of
  Uncertainty", IEEE Software, 2006.** The empirical shape of real estimation error —
  positive, right-skewed, multiplicative — which is why §3 works in log space. IEEE
  Software vol. 23, no. 3 `[verify volume/issue]`.
- **Bent Flyvbjerg, "From Nobel Prize to Project Management: Getting Risks Right", Project
  Management Journal, 2006.** Reference-class forecasting: predict a case from the
  outcomes of similar past cases rather than from reasoning about the case itself. That is
  the method behind bucketing by `(area, energy)` at all — the bucket *is* the reference
  class. Project Management Journal 37(3), pp. 5–15 `[verify issue/pages]`.
- **Daniel Kahneman & Amos Tversky, "Intuitive prediction: biases and corrective
  procedures", 1979.** The bias being corrected: an inside view of a task produces a
  confident, systematically low estimate, and the correction is to regress it toward a
  distribution of comparable outcomes. The multiplier in §4 is that correction, measured
  rather than guessed. TIMS Studies in Management Science vol. 12, pp. 313–327
  `[verify venue/pages]`.

---

## 8. The checks this must ship with

Small and runnable, against the pure estimator functions — no fixtures, no mocks:

1. Empty log → every bucket's multiplier is exactly 1.0.
2. A bucket whose every ratio is 2.0 → multiplier 2.0, and `lowMin` = `highMin` = 2× the
   estimate.
3. One sample of 4.0 in a bucket, global median 1.5 → the result sits much nearer 1.5 than
   4.0 (`w = 1/6`). This is the check that proves there is no cliff.
4. A bucket holding one completed ratio of 2.0 and one abandoned item → multiplier 2.0,
   with the censored item counted and reported, not averaged in.
5. `P(day fits)` is 1.0 when the planned minutes are far below the free minutes, and
   adding an item never raises it.
6. Two simulations of the same day return the same percentage (the seed works).

---

## 9. Out of scope here

- Replacing the cold-start prior in `src/state/schedule.ts:79`.
- Any backtest against an external effort-estimation dataset.
- The calendar's drop model and its interaction surface. ADR 0007 fixes only that a drop
  is never refused.
