# Nidham — Subtask Checklist (design spec)

> **Superseded (2026-11-02).** What's being built is tracked in [ROADMAP.md](../../../ROADMAP.md). Where this doc disagrees with the October design (`2026-10-01-nidham-system-design.md`), the October design wins.

**Date:** 2026-07-27
**Status:** Approved design → ready for implementation plan
**Scope:** Add one level below a task — a small **checklist of subtasks** that lives
*inside* a task. Deliberately NOT independently-scheduled items, NOT a capacity change,
NOT manual subtask editing (all named as later).

---

## 1. Why

A project already breaks into **phases → day-sized tasks**. But a single task like
*"Build your first n8n agent"* is still too big to just start — and when it says
*"watch the free course,"* it never says *which* course or *which link*.

The fix: each task can hold a short **checklist of subtasks** — the concrete sips you do
that day — and a subtask can carry a **real resource link**. You still schedule the
*task*; the subtasks just break the doing into steps you can tick off.

```
Project  →  Phase  →  Task  (scheduled to a day)
                        └─ Subtask · Subtask · Subtask   ← new: a checklist, shares the task's day
```

---

## 2. What a subtask is

A subtask is **not** a full `Item`. It is a small object embedded on its parent task,
the same way `steps` already lives on a project.

```ts
interface Subtask {
  id: string;
  title: string;                    // short, imperative — same 6-word rule as tasks
  estimate?: string;                // "~30m", "~1h"
  link?: { url: string; label: string }; // a real grounded resource, optional
  done: boolean;                    // plain boolean; subtasks don't recur
}
```

New field on `Item`:

```ts
subtasks?: Subtask[];
```

Here **"task"** means any doable Item that opens in the task-detail screen — a project
`step` OR a loose captured `task`. Both carry the same `subtasks` field.

Rules that fall out of "checklist inside a task":
- Subtasks are **never scheduled** and **never counted** against daily capacity
  (`isLoadBearing` / `scheduledItems` ignore them). They belong to the parent task's day.
- No new `Category`. No new rows per subtask. No new flatten pass — when a project's steps
  are flattened into Items, each step's `subtasks` simply rides along on the step.
- `done` is a plain boolean on the subtask — **not** the dated-completion log (that log is
  only for recurring day-flow like prayers).

*Rejected alternative:* make each subtask a real `Item` (`category:'subtask'`). Heavier —
every load-engine check would have to exclude them, and they'd add cloud rows for things
that are never scheduled. Embedded array is lighter and mirrors `steps`.

---

## 3. Agent (project plan)

Each step in the plan gains an optional `subtasks` array:

```json
{ "title": "Build your first n8n agent", "estimate": "~half a day", "energy": "deep",
  "note": "Follow Nate Herk's free course; use your Claude Max to power it.",
  "subtasks": [
    { "title": "Watch the RAG + chatbot section", "estimate": "~1h",
      "link": { "url": "https://youtu.be/…", "label": "Nate Herk course" } },
    { "title": "Copy the starter workflow", "estimate": "~30m" },
    { "title": "Swap in your own webhook", "estimate": "~30m" }
  ] }
```

Prompt rules added to `projectSystemPrompt.ts` (and pasted into the n8n copy):
- A task MAY have 2–5 subtasks when the doing has real steps; skip subtasks when the task
  is already one action.
- Subtask titles follow the **same short-title rule** (max 6 words, imperative, no
  colons/parentheses). Detail stays in the parent step's `note`.
- `link` uses **Tavily-grounded real URLs only — never invented**. If no specific resource
  is found, omit `link` (consistent with the existing "make it a 'Find out X'" rule).

---

## 4. UI

- **Task detail** (`TaskDetailScreen`) — a "Checklist" section: each row is
  `checkbox · title · estimate · link chip`. Tapping the checkbox toggles `done`; a small
  `2/5` progress shows above the list; tapping the link opens the URL. Laid out with
  gap/flex.
- **Project detail** (`ProjectDetailScreen`) — each step shows subtask progress `0/4`.
  The full checklist stays in task detail (one place to tick things off).
- **Today** (`TodayScreen`) — a scheduled task with subtasks shows `2/5` inline (small,
  quiet). No checklist expansion on Today in v1.

Nothing shows when a task has no subtasks (the section simply doesn't render).

---

## 5. Sync / persistence

- One new column: `subtasks jsonb` on `public.items` (same pattern as `steps`).
- `itemsMap.ts` `COLUMNS` gains `subtasks: 'subtasks'`; the `Required<Item>` round-trip
  test fixture gains a `subtasks` value so the exhaustiveness guard stays honest.
- A migration file `supabase/migration-2026-07-27-item-subtasks.sql`:
  `alter table public.items add column if not exists subtasks jsonb;` — you run it in
  Supabase, same as the last one.

---

## 6. Store

One new action:

```ts
toggleSubtask(taskId: string, subtaskId: string): void   // flips that subtask's `done`, persists
```

That's the only new mutation in v1. Reading subtasks is just `item.subtasks`.

---

## 7. Scope

**In v1**
- `Subtask` type + `Item.subtasks` field.
- Agent emits subtasks (prompt + n8n copy).
- Task-detail checklist (toggle + open link + progress).
- Project-detail + Today progress counts.
- `subtasks` column, mapping, migration, tests.

**Later (not v1)**
- Manually adding / editing / reordering subtasks in the app.
- Auto-completing the parent task when every subtask is done.
- Per-subtask scheduling or reminders.

---

## 8. Testing

- `itemsRepo` round-trip: a task with `subtasks` survives item → row → item unchanged
  (covered automatically once the `Required<Item>` fixture gains the field).
- `flattenProject`: a project whose steps carry nested `subtasks` keeps them on the
  resulting step Items.
- `toggleSubtask`: flipping one subtask's `done` leaves the others and the parent untouched.

---

## 9. Files touched

| File | Change |
|------|--------|
| `src/types/item.ts` | add `Subtask` + `Item.subtasks` |
| `src/agent/projectSystemPrompt.ts` | subtask rules + output shape |
| `src/state/flattenProject.ts` | carry `subtasks` onto step Items |
| `src/data/itemsMap.ts` | `subtasks` column mapping |
| `src/data/itemsRepo.test.ts` | fixture gains `subtasks` |
| `src/state/store.tsx` | `toggleSubtask` action |
| `src/screens/TaskDetailScreen.tsx` | checklist section |
| `src/screens/ProjectDetailScreen.tsx` | per-step progress count |
| `src/screens/TodayScreen.tsx` | per-task progress count |
| `src/i18n/strings.ts` | checklist strings (en/tr/ar) |
| `supabase/schema.sql` + new migration | `subtasks jsonb` |
