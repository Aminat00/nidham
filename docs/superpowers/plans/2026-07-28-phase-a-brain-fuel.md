# Phase A — Brain Fuel Implementation Plan

> **Paused (2026-11-02) after Task 3.** Tasks 1–3 (minute estimates) are built. Tasks 4–9 are not being built now; see [ROADMAP.md](../../../ROADMAP.md).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the three inputs the scheduling brain needs actually exist — per-item time estimates, clean life-areas, and the user's recurring commitment blocks — plus the two long-overdue debts (subtasks, agent short titles).

**Architecture:** Everything stays one `Item`. We add two scalar fields (`estimateMin`, `estimateSource`) and one embedded array (`subtasks`), replace the `Area` enum with the **nested circles of duty** (`kalb · ceset · hane · mahalle · maiset`, inner-first — spec §12), and introduce a standalone `Commitment` model with a pure free-minutes calculator. No scheduling logic is built here — Phase A only makes the fuel exist and testable.

**Tech Stack:** TypeScript (strict), React Native / Expo SDK 54, Jest + ts-jest (pure-logic tests only, node env), Supabase Postgres (manual dated migrations).

## Global Constraints

- Everything is one `Item` — never add a parallel entity for a schedulable thing. (spec §7)
- `energy` (deep/light/admin) is ALREADY reliably populated — do **not** add a new "task type" field. The estimate-learning key is `(area, energy)`. (spec §6, §7)
- `src/data/itemsMap.ts` `COLUMNS` is exhaustive via `satisfies Record<keyof Item, string>`. Adding an `Item` field **must** fail to compile until `COLUMNS` and the `Required<Item>` fixture in `src/data/itemsRepo.test.ts` are both updated. Use that guard; never bypass it.
- Postgres migrations are dated `.sql` files in `supabase/`, run **manually by the user**. `supabase/schema.sql` is updated to match in the same commit.
- Capture must NEVER be blocked by a classification prompt — agents assign, the user may override. (spec §7)
- No fluffy/motivational copy anywhere — real computed data only. The app records the **means** and never scores the user on **outcomes**; it never congratulates. (spec §12, Principle 2)
- **No Risale terminology in the UI.** Internal keys may be `kalb`/`ceset`/…; every user-facing label is plain (Faith · Health · Home & Family · Community · Work). (spec §12, Principle 4)
- `AREA_ORDER` is a **priority ladder**, inner circle first — never reorder it for display reasons. (spec §12, Principle 3)
- Layout uses `gap` + flex; avoid hardcoded `mb`/`mt`/`pb`/`pt` where gap achieves the same.
- Verify with `npx tsc --noEmit` and `npx jest` (72 tests currently pass — never finish a task red).
- Preview verification: Expo web, launch config name `nidham-web`, port 8085.
- Do NOT build the engine (scored fill, re-flow, timer learning) — that is Phase B/C.

---

## File Structure

**Created**
- `src/data/estimate.ts` — pure `parseEstimate()` / `formatEstimate()`. No imports beyond types.
- `src/data/areaMap.ts` — legacy→new `Area` mapping, used by both the local hydrate migration and the SQL backfill.
- `src/data/commitments.ts` — `Commitment` type, `DEFAULT_COMMITMENTS`, pure helpers.
- `src/state/freeMinutes.ts` — pure free-minutes-per-window calculator.
- `src/screens/CommitmentsScreen.tsx` — the weekly editor.
- `supabase/migration-2026-07-28-estimate.sql`, `-area.sql`, `-subtasks.sql`.
- Test files alongside: `src/data/estimate.test.ts`, `src/data/areaMap.test.ts`, `src/state/freeMinutes.test.ts`, `src/state/subtasks.test.ts`.

**Modified**
- `src/types/item.ts` — `Area` values, `estimateMin`, `estimateSource`, `Subtask`, `subtasks`.
- `src/data/itemsMap.ts` + `src/data/itemsRepo.test.ts` — column mapping + exhaustiveness fixture.
- `src/agent/*` — contracts, prompts, triage rules, normalizers.
- `src/state/store.tsx` — `setEstimate`, `toggleSubtask`, commitments state.
- `src/state/persistence.ts` — persist commitments.
- `src/i18n/strings.ts` — `AREA_LABEL`, new UI strings (en/tr/ar).

---

## Task 1: `estimateMin` field + cloud round-trip

**Files:**
- Modify: `src/types/item.ts`
- Modify: `src/data/itemsMap.ts`
- Modify: `src/data/itemsRepo.test.ts`
- Create: `supabase/migration-2026-07-28-estimate.sql`
- Modify: `supabase/schema.sql`

**Interfaces:**
- Produces: `Item.estimateMin?: number | null` (minutes), `Item.estimateSource?: 'agent' | 'user'`. Columns `estimate_min`, `estimate_source`.

- [ ] **Step 1: Add the fields to `Item`**

In `src/types/item.ts`, add above `parentId`:

```ts
  /** Planned duration in MINUTES. The brain fills a window's free-minutes budget with these. */
  estimateMin?: number | null;
  /** Who set the estimate. 'user' is never overwritten by estimate-learning. */
  estimateSource?: 'agent' | 'user';
```

- [ ] **Step 2: Run typecheck to verify it FAILS**

Run: `npx tsc --noEmit`
Expected: FAIL — `COLUMNS` no longer satisfies `Record<keyof Item, string>` (missing `estimateMin`, `estimateSource`). This proves the exhaustiveness guard works.

- [ ] **Step 3: Add the column mapping**

In `src/data/itemsMap.ts`, inside `COLUMNS`, after `dueDate: 'due_date',`:

```ts
  estimateMin: 'estimate_min',
  estimateSource: 'estimate_source',
```

- [ ] **Step 4: Update the round-trip fixture**

In `src/data/itemsRepo.test.ts`, add to the `full: Required<Item>` object (after `dueDate`):

```ts
  estimateMin: 45,
  estimateSource: 'agent',
```

- [ ] **Step 5: Run typecheck + tests**

Run: `npx tsc --noEmit && npx jest`
Expected: PASS, 72 tests. The round-trip test now proves both fields survive item → row → item.

- [ ] **Step 6: Write the migration + update schema.sql**

Create `supabase/migration-2026-07-28-estimate.sql`:

```sql
-- Phase A: per-item time estimate (minutes) + who set it.
alter table public.items add column if not exists estimate_min integer;
alter table public.items add column if not exists estimate_source text
  check (estimate_source in ('agent','user'));
```

In `supabase/schema.sql`, add to the `items` table definition after the `due_date` line:

```sql
  estimate_min  integer,
  estimate_source text check (estimate_source in ('agent','user')),
```

- [ ] **Step 7: Commit**

```bash
git add src/types/item.ts src/data/itemsMap.ts src/data/itemsRepo.test.ts supabase/
git commit -m "Item: estimateMin + estimateSource (minutes fuel for the brain)"
```

> **USER ACTION:** run `supabase/migration-2026-07-28-estimate.sql` in the Supabase SQL editor before signing in again, or cloud writes will drop these fields.

---

## Task 2: Parse the project agent's free-text estimate into minutes

**Files:**
- Create: `src/data/estimate.ts`
- Create: `src/data/estimate.test.ts`
- Modify: `src/state/flattenProject.ts`
- Modify: `src/state/flattenProject.test.ts`

**Interfaces:**
- Consumes: `Item.estimateMin` (Task 1).
- Produces: `parseEstimate(text?: string): number | null`, `formatEstimate(min: number, lang: Lang): string`.

The project agent already emits `estimate: "~2h"` per step (`ProjectPlanStep.estimate`). Convert it to structured minutes without losing the human string in the note.

- [ ] **Step 1: Write the failing test**

Create `src/data/estimate.test.ts`:

```ts
import { parseEstimate } from './estimate';

describe('parseEstimate', () => {
  it('parses hours', () => {
    expect(parseEstimate('~2h')).toBe(120);
    expect(parseEstimate('2 hours')).toBe(120);
    expect(parseEstimate('1.5h')).toBe(90);
  });

  it('parses minutes', () => {
    expect(parseEstimate('~30m')).toBe(30);
    expect(parseEstimate('45 min')).toBe(45);
    expect(parseEstimate('20 minutes')).toBe(20);
  });

  it('parses combined', () => {
    expect(parseEstimate('1h 30m')).toBe(90);
  });

  it('parses day phrases', () => {
    expect(parseEstimate('~half a day')).toBe(240);
    expect(parseEstimate('a day')).toBe(480);
  });

  it('returns null for junk or missing', () => {
    expect(parseEstimate(undefined)).toBeNull();
    expect(parseEstimate('')).toBeNull();
    expect(parseEstimate('soon')).toBeNull();
  });

  it('clamps absurd values', () => {
    expect(parseEstimate('99h')).toBe(480);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/data/estimate.test.ts`
Expected: FAIL — cannot find module `./estimate`.

- [ ] **Step 3: Implement `src/data/estimate.ts`**

```ts
/**
 * Estimate parsing — the agents speak human ("~2h", "half a day"); the brain needs
 * minutes. Pure and dependency-free so it can be unit-tested and reused by both agents.
 */

/** A working day for planning purposes — 8h. Nothing may exceed it. */
const DAY_MIN = 480;

/** "~2h" | "45 min" | "1h 30m" | "half a day" → minutes. Null when there's nothing usable. */
export function parseEstimate(text?: string | null): number | null {
  if (!text) return null;
  const t = text.toLowerCase().trim();

  if (/half a day|half-day/.test(t)) return DAY_MIN / 2;
  if (/\ba day\b|full day|whole day/.test(t)) return DAY_MIN;

  let total = 0;
  const hours = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h\b|hr|hour)/);
  if (hours) total += parseFloat(hours[1].replace(',', '.')) * 60;
  const mins = t.match(/(\d+)\s*(?:m\b|min)/);
  if (mins) total += parseInt(mins[1], 10);

  if (total <= 0) return null;
  return Math.min(DAY_MIN, Math.round(total));
}

/** Minutes → a short human label ("45m", "2h", "1h 30m"). */
export function formatEstimate(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx jest src/data/estimate.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Wire it into `flattenProject`**

In `src/state/flattenProject.ts`, add the import:

```ts
import { parseEstimate } from '../data/estimate';
```

Then in the step-building object (currently ending with the `note:` line), add before `note:`:

```ts
        estimateMin: parseEstimate(s.estimate),
        estimateSource: 'agent',
```

Leave the existing `note:` line exactly as-is — the human string still rides along as the description.

- [ ] **Step 6: Add a flatten test**

In `src/state/flattenProject.test.ts`, add inside the existing top-level `describe`:

```ts
  it('parses each step estimate into minutes and marks it agent-set', () => {
    const { items } = flattenProjectPlan(
      { title: 'P', milestones: [{ title: 'M', steps: [{ title: 'S', estimate: '~2h' }] }] },
      { idSeed: 'x' },
    );
    const step = items.find((i) => i.category === 'step');
    expect(step?.estimateMin).toBe(120);
    expect(step?.estimateSource).toBe('agent');
  });
```

- [ ] **Step 7: Run typecheck + full suite, then commit**

Run: `npx tsc --noEmit && npx jest`
Expected: PASS.

```bash
git add src/data/estimate.ts src/data/estimate.test.ts src/state/flattenProject.ts src/state/flattenProject.test.ts
git commit -m "Estimates: parse agent free-text into structured minutes on project steps"
```

---

## Task 3: Capture agent emits an estimate for loose tasks

**Files:**
- Modify: `src/agent/captureContract.ts`
- Modify: `src/agent/captureSystemPrompt.ts`
- Modify: `src/agent/runCaptureAgent.ts`
- Modify: `src/state/schedule.ts`
- Modify: `src/state/schedule.test.ts`

**Interfaces:**
- Consumes: `parseEstimate` (Task 2), `Item.estimateMin` (Task 1).
- Produces: `CaptureTask.estimateMin?: number`; `captureTaskToItem` carries it through with a safe default.

- [ ] **Step 1: Add the field to the contract**

In `src/agent/captureContract.ts`, inside `CaptureTask`, after `energy: Energy;`:

```ts
  estimateMin?: number;           // agent's guess in minutes; omitted when it can't tell
```

- [ ] **Step 2: Teach the prompt to emit it**

In `src/agent/captureSystemPrompt.ts`, add a line to the JSON shape right after the `"energy"` line:

```
  "estimateMin": integer minutes you expect this to take (5-480). Guess from the wording —
    a quick call is 10, an errand 30, a deep work block 90. Omit only if truly unguessable.
```

- [ ] **Step 3: Carry it through the normalizer**

Only the AGENT can produce an estimate — the local `triage` fallback cannot, so it leaves
`estimateMin` undefined and Step 4's default covers it.

In `src/agent/runCaptureAgent.ts`, in the loose-parse branch near line 53 (where `title`
and `area` are read off `t`), add:

```ts
          estimateMin: typeof t.estimateMin === 'number' ? t.estimateMin : undefined,
```

Do **not** add anything to the `tri`-based object around line 36 — `triage` has no estimate
to give.

- [ ] **Step 4: Default it in `captureTaskToItem`**

In `src/state/schedule.ts`, inside `captureTaskToItem`, next to the existing `energy: task.energy,` line add:

```ts
    // Fall back to an energy-shaped default so EVERY item has a usable estimate.
    estimateMin: task.estimateMin ?? (task.energy === 'deep' ? 60 : task.energy === 'admin' ? 15 : 30),
    estimateSource: 'agent',
```

- [ ] **Step 5: Write the test**

In `src/state/schedule.test.ts`, add inside the `captureTaskToItem` describe block:

```ts
  it('uses the agent estimate when present', () => {
    const it2 = captureTaskToItem({ ...task, estimateMin: 25 }, '2026-07-28', PRAYER_TIMES);
    expect(it2.estimateMin).toBe(25);
    expect(it2.estimateSource).toBe('agent');
  });

  it('falls back to an energy-shaped default when the agent omits it', () => {
    const deep = captureTaskToItem({ ...task, energy: 'deep', estimateMin: undefined }, '2026-07-28', PRAYER_TIMES);
    expect(deep.estimateMin).toBe(60);
  });
```

If the existing test file calls `captureTaskToItem` with a different argument list, match that call signature exactly rather than the one shown here.

- [ ] **Step 6: Run typecheck + tests, then commit**

Run: `npx tsc --noEmit && npx jest`
Expected: PASS.

```bash
git add src/agent src/state/schedule.ts src/state/schedule.test.ts
git commit -m "Capture agent: emit estimateMin, with an energy-shaped fallback"
```

> **USER ACTION:** paste the updated `captureSystemPrompt.ts` text into the n8n Capture Agent's system message — the file does NOT change what n8n runs.

---

## Task 4: Estimate override in Task Detail

**Files:**
- Modify: `src/state/store.tsx`
- Modify: `src/screens/TaskDetailScreen.tsx`
- Modify: `src/i18n/strings.ts`

**Interfaces:**
- Consumes: `Item.estimateMin`, `Item.estimateSource` (Task 1); `formatEstimate` (Task 2).
- Produces: `setEstimate(id: string, minutes: number | null): void` on the store.

- [ ] **Step 1: Add the store action**

In `src/state/store.tsx`, add to the `StoreValue` interface near `renameItem`:

```ts
  /** Set an item's estimate in minutes. Marks it user-set so learning never overwrites it. */
  setEstimate: (id: string, minutes: number | null) => void;
```

Add the implementation next to `renameItem`'s definition:

```ts
  const setEstimate = useCallback((id: string, minutes: number | null) => {
    setItemsById((prev) => (prev[id]
      ? { ...prev, [id]: { ...prev[id], estimateMin: minutes, estimateSource: 'user' } }
      : prev));
  }, []);
```

Add `setEstimate` to BOTH the `useMemo` value object and its dependency array.

- [ ] **Step 2: Add the i18n strings**

In `src/i18n/strings.ts`, add to the `Strings` interface:

```ts
  estimateLabel: string;
  estimateMinutes: string;
```

and to each language block (en / tr / ar respectively):

```ts
    estimateLabel: 'How long?',      estimateMinutes: 'min',
    estimateLabel: 'Ne kadar sürer?', estimateMinutes: 'dk',
    estimateLabel: 'كم تستغرق؟',      estimateMinutes: 'د',
```

- [ ] **Step 3: Add the control to Task Detail**

In `src/screens/TaskDetailScreen.tsx`, import the action and add a row directly beneath the existing meta-chips row:

```tsx
          <View style={[styles.estimateRow, { flexDirection: row(isRTL) }]}>
            <Text style={styles.estimateLabel}>{strings.estimateLabel}</Text>
            <TextInput
              value={draftEstimate}
              onChangeText={setDraftEstimate}
              onBlur={() => setEstimate(taskId, draftEstimate ? parseInt(draftEstimate, 10) : null)}
              keyboardType="number-pad"
              placeholder="30"
              placeholderTextColor={colors.faint}
              style={styles.estimateInput}
            />
            <Text style={styles.estimateUnit}>{strings.estimateMinutes}</Text>
          </View>
```

with state near the other drafts:

```tsx
  const [draftEstimate, setDraftEstimate] = useState(item?.estimateMin ? String(item.estimateMin) : '');
```

and styles:

```ts
  estimateRow: { alignItems: 'center', gap: 8 },
  estimateLabel: { flex: 1, fontSize: fs(13), fontFamily: ff('600'), color: colors.muted },
  estimateInput: { minWidth: 60, textAlign: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: fs(14), fontFamily: ff('700'), color: colors.ink },
  estimateUnit: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted2 },
```

- [ ] **Step 4: Verify in the preview**

Start the preview (`preview_start` with name `nidham-web`), open Tasks → a project → a step, confirm the "How long?" field shows the agent's minutes and that typing a new number persists after navigating away and back.

- [ ] **Step 5: Run typecheck + tests, then commit**

Run: `npx tsc --noEmit && npx jest`

```bash
git add src/state/store.tsx src/screens/TaskDetailScreen.tsx src/i18n/strings.ts
git commit -m "Task detail: estimate override (marks the estimate user-set)"
```

---

## Task 5: `area` cleanup — life-areas only ⚠️ RISKY (touches live data)

**Files:**
- Modify: `src/types/item.ts`
- Create: `src/data/areaMap.ts`, `src/data/areaMap.test.ts`
- Modify: `src/agent/triage.ts`, `src/agent/triage.test.ts`, `src/agent/captureSystemPrompt.ts`, `src/agent/runCaptureAgent.ts`
- Modify: `src/state/flattenProject.ts`, `src/state/store.tsx`, `src/i18n/strings.ts`
- Create: `supabase/migration-2026-07-28-area.sql`
- Modify: `supabase/schema.sql`

> ⚠️ **This is the risky task.** `supabase/schema.sql:39` has `area text check (area in ('chore','admin','personal','self-dev','spiritual','errand','project'))`. Until that CHECK constraint is dropped and recreated, Postgres will **reject every write** carrying a new area value. Do the SQL and the code in the SAME commit, and tell the user to run the migration BEFORE using the app again.

**Interfaces:**
- Produces: `Area = 'kalb' | 'ceset' | 'hane' | 'mahalle' | 'maiset'`; `migrateArea(legacy: string): Area`.

The areas are the **mütedâhil daireler** (nested circles of duty), ordered inner-first —
see spec §12. Internal keys are the circle names; **UI labels are plain English**
(Faith · Health · Home & Family · Community · Work) so nothing is gated behind Risale
terminology. `maiset` (Work) is deliberately not called a circle.

- [ ] **Step 1: Write the mapping test first**

Create `src/data/areaMap.test.ts`:

```ts
import { migrateArea, AREA_ORDER } from './areaMap';

describe('migrateArea', () => {
  it('maps the old life-domains onto their circle', () => {
    expect(migrateArea('spiritual')).toBe('kalb');
    expect(migrateArea('self-dev')).toBe('kalb');   // learning dīn sits in the heart's circle
    expect(migrateArea('personal')).toBe('hane');
    expect(migrateArea('chore')).toBe('hane');
    expect(migrateArea('admin')).toBe('hane');
    expect(migrateArea('errand')).toBe('hane');     // errand survives as a CATEGORY
  });

  it('gives projects a real area instead of a structural bucket', () => {
    expect(migrateArea('project')).toBe('maiset');
  });

  it('defaults anything unknown to the household circle', () => {
    expect(migrateArea('nonsense')).toBe('hane');
    expect(migrateArea(undefined)).toBe('hane');
  });
});

describe('AREA_ORDER', () => {
  it('is the priority ladder — inner circle first, work last', () => {
    expect(AREA_ORDER).toEqual(['kalb', 'ceset', 'hane', 'mahalle', 'maiset']);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx jest src/data/areaMap.test.ts`
Expected: FAIL — cannot find module `./areaMap`.

- [ ] **Step 3: Change the `Area` type**

In `src/types/item.ts`, replace the `Area` union entirely:

```ts
/**
 * Life domain — the *mütedâhil daireler*, the nested circles of duty: the smallest circle
 * carries the greatest and most permanent duty, and the pull of the outer circles is what
 * steals time from the inner. Declaration order IS the priority ladder (inner → outer).
 * `maiset` (livelihood) is deliberately NOT one of the circles — work is not a *daire* in
 * the sources; it is included because real hours go there, and it becomes worship through
 * niyyah, not through a circle of its own. Never a structural bucket: `errand` lives on
 * `category`, and every project carries the area it truly serves. UI labels are plain
 * English (Faith · Health · Home & Family · Community · Work) — see spec §12.
 */
export type Area =
  | 'kalb'      // Faith
  | 'ceset'     // Health
  | 'hane'      // Home & Family
  | 'mahalle'   // Community
  | 'maiset';   // Work
```

- [ ] **Step 4: Create the mapping module**

Create `src/data/areaMap.ts`:

```ts
/**
 * The nested circles of duty, and the legacy → current `Area` mapping.
 *
 * `AREA_ORDER` is a PRIORITY LADDER, not a display order: the innermost circle holds the
 * greatest and most permanent duty, so it outranks the outer ones in the fill score. The
 * old enum mixed life-domains with structural buckets (`errand`, `project`); this folds
 * those onto real circles. Used by BOTH the local hydrate migration and the SQL backfill
 * so the two can never disagree.
 */

import type { Area } from '../types/item';

/** Inner circle first — this order is the scheduler's priority ladder. */
export const AREA_ORDER: Area[] = ['kalb', 'ceset', 'hane', 'mahalle', 'maiset'];

const LEGACY: Record<string, Area> = {
  // already current
  kalb: 'kalb', ceset: 'ceset', hane: 'hane', mahalle: 'mahalle', maiset: 'maiset',
  // legacy life-domains
  spiritual: 'kalb',
  'self-dev': 'kalb',   // seeking knowledge of the dīn belongs to the heart's circle
  health: 'ceset',
  personal: 'hane',
  chore: 'hane',
  admin: 'hane',
  errand: 'hane',       // `errand` survives as a CATEGORY, never as an area
  work: 'maiset',
  project: 'maiset',    // projects were a structural bucket; default them to livelihood
};

export function migrateArea(legacy?: string | null): Area {
  return (legacy && LEGACY[legacy]) || 'hane';
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx jest src/data/areaMap.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Run the full typecheck to find every break**

Run: `npx tsc --noEmit`
Expected: FAIL, listing each site that still uses a removed area. Fix each:

1. `src/agent/triage.ts:31-37` — replace `AREA_RULES` with (ordered inner-circle first, so the more permanent duty wins an overlap):

```ts
const AREA_RULES: Array<{ area: Area; re: RegExp }> = [
  { area: 'kalb', re: /\b(qur['’]?an|quran|wird|dhikr|zikr|risale|du['’]?a|dua|pray|prayer|salah|namaz|tafsir|sunnah|tahajjud|adhkar|halaqa|hadith|islam|deen|din)\b/i },
  { area: 'ceset', re: /\b(gym|workout|work out|exercise|run|running|walk|doctor|dentist|clinic|medicine|pharmacy|sleep|diet|meal prep|health)\b/i },
  { area: 'mahalle', re: /\b(volunteer|charity|sadaqa|zakat|community|neighbou?r|masjid|mosque|ummah|donate|help out)\b/i },
  { area: 'maiset', re: /\b(client|meeting|deadline|report|presentation|invoice|standup|sprint|deploy|boss|colleague|contract|proposal|salary|business|freelance)\b/i },
  { area: 'hane', re: /\b(call|message|text|ring|mom|mum|dad|aunt|uncle|friend|family|birthday|visit|wife|husband|kids|brother|sister|cousin|groceries|grocery|clean|cleaning|laundry|dishes|cook|cooking|tidy|bill|bills|pay|rent|renew|tax|taxes|bank|form|forms|appointment|insurance|passport|visa|document)\b/i },
];
```

and at line 47 replace the project special-case so a project gets a REAL area (default to the household circle, not a structural bucket):

```ts
  const area: Area = AREA_RULES.find((r) => r.re.test(t))?.area ?? 'hane';
```

2. `src/agent/triage.test.ts` — the whole `area` describe block is now testing removed values. Replace its cases with:

```ts
  it('classifies worship and knowledge of the dīn as kalb', () => {
    expect(area('read Qur’an and make dua')).toBe('kalb');
    expect(area('read Risale after Fajr')).toBe('kalb');
  });

  it('classifies the body', () => {
    expect(area('go to the gym')).toBe('ceset');
    expect(area('book a dentist appointment')).toBe('ceset');
  });

  it('classifies livelihood', () => {
    expect(area('prepare the client report')).toBe('maiset');
  });

  it('classifies community service', () => {
    expect(area('volunteer at the masjid')).toBe('mahalle');
  });

  it('classifies household and family, and defaults there', () => {
    expect(area('buy groceries')).toBe('hane');
    expect(area('call my aunt')).toBe('hane');
    expect(area('do the thing')).toBe('hane');
  });
```

Also update the `'start a business'` expectation — it now asserts `kind`, not an area of `'project'`.

3. `src/agent/captureSystemPrompt.ts:15` — update the enum line, and explain the circles so the agent files correctly:

```
  "area": one of "kalb"|"ceset"|"hane"|"mahalle"|"maiset" — the circle of duty this serves:
    kalb = worship, Qur'an, Risale, knowledge of the deen; ceset = the body (health, food,
    sleep, exercise); hane = household, family, home admin and finances; mahalle = service
    beyond the home (community, masjid, ummah); maiset = livelihood and work.
```

4. `src/agent/runCaptureAgent.ts:33` — the `'project' → 'personal'` hack is now dead, because `triage` already returns a real life-area. Replace line 33 with:

```ts
  const area: Area = tri.area;
```

and derive `category` from the triage kind rather than the area:

```ts
    category: tri.kind === 'errand' ? 'errand' : 'task',
```

If `tri.kind` has no `'errand'` member, keep `category: 'task'` and leave errand detection to the agent's own `category` field.

5. `src/state/flattenProject.ts:27` — a project must carry a real area. Replace `area: 'project',` with:

```ts
    area: plan.area ?? 'maiset',
```

and add the optional field to `ProjectPlan` in `src/agent/projectContract.ts`:

```ts
  /** The circle of duty this goal serves. Falls back to 'maiset'. */
  area?: Area;
```

importing `Area` from `../types/item`.

6. `src/state/store.tsx:481` — delete the local `AREA_ORDER` array and import the shared priority ladder instead, so the display order and the scheduler's priority can never drift apart:

```ts
import { AREA_ORDER } from '../data/areaMap';
```

7. `src/i18n/strings.ts` — replace `AREA_LABEL` wholesale. **Plain words only — no Risale terminology reaches the UI** (spec §12, Principle 4):

```ts
export const AREA_LABEL: Record<Lang, Record<import('../types/item').Area, string>> = {
  en: { kalb: 'Faith',   ceset: 'Health',  hane: 'Home & Family', mahalle: 'Community', maiset: 'Work' },
  tr: { kalb: 'İman',    ceset: 'Sağlık',  hane: 'Ev ve Aile',    mahalle: 'Toplum',    maiset: 'Geçim' },
  ar: { kalb: 'إيمان',   ceset: 'صحة',     hane: 'البيت والأهل',  mahalle: 'المجتمع',   maiset: 'المعيشة' },
};
```

8. `src/state/schedule.test.ts:54` — the fixture uses `area: 'errand'`; change to `area: 'hane'` and keep `category: 'errand'`.

- [ ] **Step 7: Migrate local data on hydrate**

In `src/state/store.tsx`, inside the hydrate effect where persisted captures are restored (`for (const c of persisted.captures) byId[c.id] = c;`), replace that line with:

```ts
        for (const c of persisted.captures) byId[c.id] = { ...c, area: migrateArea(c.area) };
```

and import `migrateArea` from `../data/areaMap`. This silently upgrades anything already on the device.

- [ ] **Step 8: Write the SQL migration**

Create `supabase/migration-2026-07-28-area.sql`:

```sql
-- Phase A: `area` becomes the nested circles of duty (mütedâhil daireler), inner → outer:
--   kalb (Faith) · ceset (Health) · hane (Home & Family) · mahalle (Community) · maiset (Work)
-- `errand` survives as a CATEGORY; `project` items now carry the area they truly serve.
-- The old CHECK constraint MUST be dropped first or the UPDATE below is rejected.
-- Mirrors src/data/areaMap.ts — keep the two in sync.
alter table public.items drop constraint if exists items_area_check;

update public.items set area = case area
  when 'spiritual' then 'kalb'
  when 'self-dev'  then 'kalb'
  when 'health'    then 'ceset'
  when 'personal'  then 'hane'
  when 'chore'     then 'hane'
  when 'admin'     then 'hane'
  when 'errand'    then 'hane'
  when 'work'      then 'maiset'
  when 'project'   then 'maiset'
  else 'hane'
end
where area is not null;

alter table public.items add constraint items_area_check
  check (area in ('kalb','ceset','hane','mahalle','maiset'));
```

In `supabase/schema.sql` line 39, replace the area line with:

```sql
  area        text check (area in ('kalb','ceset','hane','mahalle','maiset')),
```

- [ ] **Step 9: Run typecheck + full suite**

Run: `npx tsc --noEmit && npx jest`
Expected: PASS. If any test still references a removed area value, fix the test — do not widen the type.

- [ ] **Step 10: Verify in the preview**

Reload the preview and open Tasks. Confirm the backlog zone headers show the new labels and no item renders with a blank area.

- [ ] **Step 11: Commit**

```bash
git add src/types/item.ts src/data/areaMap.ts src/data/areaMap.test.ts src/agent src/state src/i18n/strings.ts supabase/
git commit -m "Area: the nested circles of duty (kalb/ceset/hane/mahalle/maiset) + backfill"
```

> **USER ACTION (do this before opening the app signed-in):** run `supabase/migration-2026-07-28-area.sql`. Until then Postgres rejects writes with the new area values. Also paste the updated `captureSystemPrompt.ts` into the n8n Capture Agent system message.

---

## Task 6: Commitment blocks — model + free-minutes calculator (pure)

**Files:**
- Create: `src/data/commitments.ts`, `src/state/freeMinutes.ts`, `src/state/freeMinutes.test.ts`

**Interfaces:**
- Consumes: `Window`, `Area` (Task 5), `Times` from `src/state/schedule.ts`.
- Produces: `Commitment`, `DEFAULT_COMMITMENTS`, `freeMinutesFor(window, date, opts): number`.

- [ ] **Step 1: Create the model**

Create `src/data/commitments.ts`:

```ts
/**
 * Recurring commitment blocks — the time that ISN'T free (sleep, work, class). Deliberately
 * window-anchored rather than clock-anchored so a block survives shifting prayer times.
 * Each carries an `area`, so these blocks double as where the user's time actually goes.
 */

import type { Area, Window } from '../types/item';

export interface Commitment {
  id: string;
  title: string;
  area: Area;
  /** 0 = Sunday … 6 = Saturday. */
  days: number[];
  /** Prayer windows this block covers. */
  windows: Window[];
  /** Partial cover in minutes. Omitted = covers the whole window. */
  minutes?: number;
}

const WEEKDAYS = [1, 2, 3, 4, 5];

/** Sensible, fully skippable defaults — the brain degrades gracefully without them. */
export const DEFAULT_COMMITMENTS: Commitment[] = [
  { id: 'c_sleep', title: 'Sleep', area: 'ceset', days: [0, 1, 2, 3, 4, 5, 6], windows: ['isha'] },
  { id: 'c_work', title: 'Work', area: 'maiset', days: WEEKDAYS, windows: ['dhuhr', 'asr'] },
];

/** Commitments that apply on a given weekday and cover a given window. */
export function commitmentsFor(all: Commitment[], weekday: number, window: Window): Commitment[] {
  return all.filter((c) => c.days.includes(weekday) && c.windows.includes(window));
}
```

- [ ] **Step 2: Write the failing calculator test**

Create `src/state/freeMinutes.test.ts`:

```ts
import { freeMinutesFor } from './freeMinutes';
import type { Commitment } from '../data/commitments';

const TIMES = { fajr: '04:00', dhuhr: '13:00', asr: '17:00', maghrib: '20:00', isha: '22:00' };

describe('freeMinutesFor', () => {
  it('is the window span when nothing is committed', () => {
    // dhuhr 13:00 → asr 17:00 = 240 min, minus 15 for the prayer + tesbihat
    expect(freeMinutesFor('dhuhr', 3, { times: TIMES, commitments: [], busyMin: 0 })).toBe(225);
  });

  it('subtracts a whole-window commitment to zero', () => {
    const work: Commitment[] = [{ id: 'w', title: 'Work', area: 'maiset', days: [3], windows: ['dhuhr'] }];
    expect(freeMinutesFor('dhuhr', 3, { times: TIMES, commitments: work, busyMin: 0 })).toBe(0);
  });

  it('subtracts only the stated minutes for a partial commitment', () => {
    const cls: Commitment[] = [{ id: 'c', title: 'Class', area: 'maiset', days: [3], windows: ['dhuhr'], minutes: 60 }];
    expect(freeMinutesFor('dhuhr', 3, { times: TIMES, commitments: cls, busyMin: 0 })).toBe(165);
  });

  it('ignores commitments on other weekdays', () => {
    const work: Commitment[] = [{ id: 'w', title: 'Work', area: 'maiset', days: [1], windows: ['dhuhr'] }];
    expect(freeMinutesFor('dhuhr', 3, { times: TIMES, commitments: work, busyMin: 0 })).toBe(225);
  });

  it('subtracts already-scheduled work and never goes negative', () => {
    expect(freeMinutesFor('dhuhr', 3, { times: TIMES, commitments: [], busyMin: 999 })).toBe(0);
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx jest src/state/freeMinutes.test.ts`
Expected: FAIL — cannot find module `./freeMinutes`.

- [ ] **Step 4: Implement the calculator**

Create `src/state/freeMinutes.ts`:

```ts
/**
 * Free-minutes budget per prayer window — the brain's core measurement (spec §3).
 * free = window span − (prayer + tesbihat) − commitments − already-scheduled work.
 * Pure: every input is passed in, so it is fully unit-testable.
 */

import type { Window } from '../types/item';
import { commitmentsFor, type Commitment } from '../data/commitments';

/** Minutes the prayer itself plus its tesbihat consume at the head of a window. */
const PRAYER_COST = 15;

/** The five real windows, in order, mapped to the prayer that ends them. */
const NEXT_PRAYER: Record<string, string> = { fajr: 'dhuhr', dhuhr: 'asr', asr: 'maghrib', maghrib: 'isha', isha: 'fajr' };

const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export interface FreeMinutesOpts {
  times: Record<string, string>;
  commitments: Commitment[];
  /** Minutes already committed to items scheduled in this window. */
  busyMin: number;
}

/** Raw span of a window in minutes, wrapping midnight for isha → fajr. */
export function windowSpan(window: Window, times: Record<string, string>): number {
  const start = times[window];
  const end = times[NEXT_PRAYER[window] ?? ''];
  if (!start || !end) return 0;
  const span = toMin(end) - toMin(start);
  return span > 0 ? span : span + 24 * 60;
}

export function freeMinutesFor(window: Window, weekday: number, opts: FreeMinutesOpts): number {
  const span = windowSpan(window, opts.times);
  if (span === 0) return 0;

  let free = span - PRAYER_COST;

  for (const c of commitmentsFor(opts.commitments, weekday, window)) {
    free -= c.minutes ?? span; // no `minutes` = the block eats the whole window
  }

  free -= opts.busyMin;
  return Math.max(0, Math.round(free));
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx jest src/state/freeMinutes.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 6: Run typecheck + full suite, then commit**

Run: `npx tsc --noEmit && npx jest`

```bash
git add src/data/commitments.ts src/state/freeMinutes.ts src/state/freeMinutes.test.ts
git commit -m "Commitments: window-anchored blocks + pure free-minutes calculator"
```

---

## Task 7: Commitments in the store + a weekly editor

**Files:**
- Modify: `src/state/persistence.ts`, `src/state/store.tsx`
- Create: `src/screens/CommitmentsScreen.tsx`
- Modify: `src/screens/ProfileScreen.tsx`, `src/i18n/strings.ts`

**Interfaces:**
- Consumes: `Commitment`, `DEFAULT_COMMITMENTS` (Task 6).
- Produces: store `commitments: Commitment[]`, `setCommitments(next: Commitment[]): void`.

- [ ] **Step 1: Persist them**

In `src/state/persistence.ts`, import the type and add to `PersistedState`:

```ts
  /** Recurring commitment blocks (sleep / work / class) — the time that isn't free. */
  commitments?: Commitment[];
```

- [ ] **Step 2: Hold them in the store**

In `src/state/store.tsx`, add state next to the ibadah state:

```ts
  const [commitments, setCommitments] = useState<Commitment[]>(DEFAULT_COMMITMENTS);
```

In the hydrate effect, inside the `if (persisted)` branch:

```ts
        if (persisted.commitments) setCommitments(persisted.commitments);
```

Add `commitments` to the `saveState({...})` call and to that effect's dependency array. Expose `commitments` and `setCommitments` on `StoreValue`, the `useMemo` value, and its dependency array.

- [ ] **Step 3: Add the i18n strings**

In `src/i18n/strings.ts`, add to `Strings` and to all three language blocks:

```ts
  commitmentsTitle: string;   // en 'Your week'      tr 'Haftan'          ar 'أسبوعك'
  commitmentsIntro: string;   // en 'Time that isn’t free — Nidham plans around it.'
                              // tr 'Boş olmayan zaman — Nidham etrafında planlar.'
                              // ar 'الوقت غير المتاح — ينظّم نظام حوله.'
  commitmentsEmpty: string;   // en 'No blocks yet.'  tr 'Henüz blok yok.'  ar 'لا كتل بعد.'
```

- [ ] **Step 4: Build the editor screen**

Create `src/screens/CommitmentsScreen.tsx` — a list of the user's blocks, each row showing title, area chip, the weekdays it covers, and the windows it covers; tapping a weekday or window toggles it; a delete control per row; and an "add block" button that appends `{ id: 'c_' + Date.now(), title: '', area: 'hane', days: [1,2,3,4,5], windows: ['dhuhr'] }`. Follow `ProfileScreen`'s layout conventions (SafeAreaView, `BackButton`, `space.screen` padding, gap-based rows). Every mutation calls `setCommitments` with a new array.

- [ ] **Step 5: Reach it from Profile**

In `src/screens/ProfileScreen.tsx`, add a row beneath the prayer-times section that opens `CommitmentsScreen` (same overlay pattern `App.tsx` uses for `ProjectDetailScreen`).

- [ ] **Step 6: Verify in the preview**

Open Profile → Your week. Add a block, toggle a weekday, reload the page, and confirm it survived.

- [ ] **Step 7: Run typecheck + tests, then commit**

Run: `npx tsc --noEmit && npx jest`

```bash
git add src/state src/screens src/i18n/strings.ts
git commit -m "Commitments: persisted store state + weekly editor screen"
```

---

## Task 8: Subtasks (the specced, unbuilt debt)

Implements `docs/superpowers/specs/2026-07-27-subtask-checklist-design.md` — read it before starting; this task follows that spec exactly.

**Files:**
- Modify: `src/types/item.ts`, `src/data/itemsMap.ts`, `src/data/itemsRepo.test.ts`
- Modify: `src/state/store.tsx`, `src/state/flattenProject.ts`, `src/agent/projectContract.ts`, `src/agent/projectSystemPrompt.ts`
- Modify: `src/screens/TaskDetailScreen.tsx`, `src/screens/ProjectDetailScreen.tsx`, `src/i18n/strings.ts`
- Create: `src/state/subtasks.test.ts`, `supabase/migration-2026-07-28-subtasks.sql`

**Interfaces:**
- Produces: `Subtask`, `Item.subtasks?: Subtask[]`, store `toggleSubtask(taskId, subtaskId)`.

- [ ] **Step 1: Add the types**

In `src/types/item.ts`:

```ts
/** One step inside a task's checklist. Never scheduled; shares the parent task's day. */
export interface Subtask {
  id: string;
  title: string;
  estimate?: string;
  link?: { url: string; label: string };
  done: boolean;
}
```

and on `Item`:

```ts
  /** In-task checklist. Not scheduled, not counted against daily capacity. */
  subtasks?: Subtask[];
```

- [ ] **Step 2: Run typecheck to verify the guard fires**

Run: `npx tsc --noEmit`
Expected: FAIL — `COLUMNS` missing `subtasks`.

- [ ] **Step 3: Map the column + fixture**

In `src/data/itemsMap.ts` `COLUMNS`, after `steps: 'steps',`:

```ts
  subtasks: 'subtasks',
```

In `src/data/itemsRepo.test.ts`'s `full` fixture:

```ts
  subtasks: [{ id: 's1', title: 'Watch the intro', estimate: '~1h', link: { url: 'https://example.com', label: 'course' }, done: false }],
```

- [ ] **Step 4: Write the toggle test**

Create `src/state/subtasks.test.ts`:

```ts
import type { Subtask } from '../types/item';

/** Pure helper mirroring the store's toggle so it can be tested without React. */
export function toggleIn(list: Subtask[], id: string): Subtask[] {
  return list.map((s) => (s.id === id ? { ...s, done: !s.done } : s));
}

describe('subtask toggle', () => {
  const list: Subtask[] = [
    { id: 'a', title: 'A', done: false },
    { id: 'b', title: 'B', done: false },
  ];

  it('flips only the targeted subtask', () => {
    const next = toggleIn(list, 'a');
    expect(next[0].done).toBe(true);
    expect(next[1].done).toBe(false);
  });

  it('is reversible', () => {
    expect(toggleIn(toggleIn(list, 'a'), 'a')[0].done).toBe(false);
  });
});
```

- [ ] **Step 5: Run tests**

Run: `npx tsc --noEmit && npx jest`
Expected: PASS.

- [ ] **Step 6: Add the store action**

In `src/state/store.tsx`, add to `StoreValue` and implement next to `toggleDone`:

```ts
  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setItemsById((prev) => {
      const item = prev[taskId];
      if (!item?.subtasks) return prev;
      const subtasks = item.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s));
      return { ...prev, [taskId]: { ...item, subtasks } };
    });
  }, []);
```

Wire it into the `useMemo` value + deps.

- [ ] **Step 7: Carry subtasks through the agent + flatten**

In `src/agent/projectContract.ts`, add to `ProjectPlanStep`:

```ts
  /** 2–5 concrete sips. Links must be REAL (search-grounded) or omitted. */
  subtasks?: Array<{ title: string; estimate?: string; link?: { url: string; label: string } }>;
```

In `src/state/flattenProject.ts`, in the step object:

```ts
        subtasks: s.subtasks?.map((sub, k) => ({ id: `${stepId}_x${k}`, title: sub.title, estimate: sub.estimate, link: sub.link, done: false })),
```

In `src/agent/projectSystemPrompt.ts`, add to the RULES section:

```
- SUBTASKS: a step MAY carry 2-5 "subtasks" when the doing has real sub-steps; omit them
  when the step is already one action. Each subtask is { "title", "estimate", "link"? }.
  Subtask titles follow the SAME short rule (max 6 words, imperative). A "link" must be a
  REAL url you found with the search tool — never invent one; omit it if you didn't find one.
```

and add `"subtasks"` to the step shape in the OUTPUT block.

- [ ] **Step 8: Render the checklist in Task Detail**

In `src/screens/TaskDetailScreen.tsx`, below the estimate row, render `item.subtasks` (when present) as rows of checkbox · title · estimate · link chip, with a `n/m` progress line above. Tapping the checkbox calls `toggleSubtask(taskId, sub.id)`; tapping a link calls `Linking.openURL(sub.link.url)`. Add the i18n strings `checklistTitle` (en 'Checklist' / tr 'Kontrol listesi' / ar 'قائمة'). Nothing renders when the task has no subtasks.

- [ ] **Step 9: Show progress in Project Detail**

In `src/screens/ProjectDetailScreen.tsx`, on each step row that has subtasks, show `done/total` next to the existing meta line.

- [ ] **Step 10: Migration**

Create `supabase/migration-2026-07-28-subtasks.sql`:

```sql
-- Phase A: in-task checklists (not scheduled, not capacity-bearing).
alter table public.items add column if not exists subtasks jsonb;
```

Add `subtasks    jsonb,` to `supabase/schema.sql`'s items table next to the `steps` column.

- [ ] **Step 11: Verify + commit**

Run: `npx tsc --noEmit && npx jest`, then check a project step in the preview.

```bash
git add src/types/item.ts src/data src/state src/agent src/screens src/i18n/strings.ts supabase/
git commit -m "Subtasks: in-task checklist with grounded links (implements the 2026-07-27 spec)"
```

> **USER ACTION:** run `supabase/migration-2026-07-28-subtasks.sql`, and paste the updated `projectSystemPrompt.ts` into the n8n AI Agent system message.

---

## Task 9: Agent short-title fix

**Files:**
- Modify: `src/agent/projectSystemPrompt.ts`
- Create: `docs/n8n-sync.md`

The short-title rule already exists in the prompt file but steps still come back long — because **n8n runs its own copy** of the system message. The code change is only half the fix.

- [ ] **Step 1: Harden the rule**

In `src/agent/projectSystemPrompt.ts`, in the "STEP TITLES ARE SHORT" rule, add a hard self-check as the last line of that rule:

```
  BEFORE returning, re-read every subtask title: if any is longer than 6 words or 60
  characters, or contains ":" "(" or "e.g.", REWRITE it shorter and move the detail to
  "note". This check is not optional.
```

- [ ] **Step 2: Document the n8n sync**

Create `docs/n8n-sync.md`:

```markdown
# n8n sync — prompts that live in two places

The app's prompt files are the SOURCE, but n8n runs its own copy. Changing a file here
does NOT change what runs. After editing either file below, paste its contents into the
matching n8n node's System Message and save the workflow.

| File | n8n node |
|---|---|
| `src/agent/projectSystemPrompt.ts` | AI Agent (project) → System Message |
| `src/agent/captureSystemPrompt.ts` | Capture Agent → System Message |

Symptom that the copies have drifted: step titles come back long, or a new output field
(`estimateMin`, `subtasks`) is always missing from the agent's response.
```

- [ ] **Step 3: Commit**

```bash
git add src/agent/projectSystemPrompt.ts docs/n8n-sync.md
git commit -m "Agent: enforce short step titles + document the n8n prompt sync"
```

> **USER ACTION:** paste the updated `projectSystemPrompt.ts` into n8n. Until then titles stay long.

---

## Done means

- [ ] `npx tsc --noEmit` clean and `npx jest` green (72 existing + ~19 new).
- [ ] Every `Item` created by either agent has a non-null `estimateMin`.
- [ ] No item anywhere carries `area: 'project'`, `'chore'`, or `'errand'`.
- [ ] The three migrations have been run by the user in Supabase.
- [ ] Both prompts have been pasted into n8n.
- [ ] `freeMinutesFor()` returns sane budgets for a real day — the Phase B engine can now be built on top.
