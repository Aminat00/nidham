# Nidham — Ibadah Tracker (Phase 1 design spec)

> **Built (2026-11-02).** This is the Ibadah tab. What's being built is tracked in [ROADMAP.md](../../../ROADMAP.md); item 7 there reviews the tracking units and page counts.

**Date:** 2026-07-28
**Status:** Approved design → ready for implementation plan
**Scope:** Phase 1 of the [ibadah + balance roadmap](2026-07-28-ibadah-balance-roadmap.md).
A dedicated **tracker** screen for the user's daily awrād and long-running readings, plus
the one new primitive — the **reading cursor**. Deliberately NOT: minutes/time-budgets,
auto-scheduling, notifications, week/month views (all later phases).

---

## 1. Why

This is head-problem #2 — **spiritual habits**. The user follows a fixed set of daily
awrād and several long readings (the Risale-i Nur collection, a Qur'an khatm, a 2-week
Hizb cycle). Today already carries prayers + wird, but it can't show *where you are* in a
5,939-page corpus or *how a khatm is progressing*. This screen does — and it produces the
completion + pace data every later phase depends on.

**Division of labor (decided):**
- **Today** = *doing*. The daily awrād flow through Today as `wird` rows in their prayer
  windows; you tick them there.
- **Ibadah screen** = *tracking*. It owns the long-running cursors, the page-logging, the
  progress views, and a scrollable history. No duplicated checklist — both screens write
  the same completion log.

Cursor readings are daily too, so they also appear on Today as ordinary `wird` rows (a
checkbox). The difference: on Today you tick "done"; advancing the cursor by *page* happens
only on the Ibadah screen (and that also marks the day done). One completion log, two views.

---

## 2. The two kinds of ibadah

**① Daily awrād — binary** (done/not-done, via the existing dated completion log):

| Practice | Window |
|---|---|
| Surah al-Mulk | after Maghrib |
| Surah al-Wāqiʿah | after Maghrib |
| Dalāʾil an-Nūr | after ʿAsr |
| Jawshan al-Kabīr | after ʿIshāʾ *(one block in v1)* |

**② Cursor readings — progress** (position advances; log the page you reached):

| Practice | Window | Corpus | Pace |
|---|---|---|---|
| Risale-i Nur | morning (before Zuhr) | 15 books, ≈ 5,939 pp | open |
| Qur'an khatm | after Fajr | 604 pp | steady (user sets pp/day) |
| Hizb al-Ḥaqāʾiq | after Fajr | 173 pp | cycle (14 days, resets) |
| Surah al-Baqarah | after Fajr | 48 pp | steady |

---

## 3. The reading cursor (the one new primitive)

A cursor is a reading that advances through a corpus over days. One shape, reused:

```ts
interface CursorSegment { title: string; pages: number }

type Cadence =
  | { kind: 'open' }                          // no target — read at your pace
  | { kind: 'steady'; perDay: number }        // a fixed pp/day
  | { kind: 'cycle'; periodDays: number };    // finish the whole corpus in N days, then reset

interface Cursor {
  segments: CursorSegment[]; // Risale = 15 segments; khatm / Hizb / Baqarah = 1
  segment: number;           // current segment index (0-based)
  page: number;              // current page within that segment
  cadence: Cadence;
}
```

- **Risale** is the only multi-segment cursor — its 15 books are the segments (see §8), so
  the log can say *which book*. Advancing past a segment's last page rolls to the next book.
- **Hizb** uses `cycle` (periodDays 14): the suggested daily portion = `total ÷ 14 ≈ 12.4`;
  when `page` reaches the end, the cursor resets to the start and a new cycle begins.
- **Suggested target** per day: `steady` → `perDay`; `cycle` → `ceil(total / periodDays)`;
  `open` → none (just log).

The cursor lives on its `wird` Item as an optional field: `Item.cursor?: Cursor`.

---

## 4. Logging a session

The daily action, on the Ibadah screen: **enter the page you reached.**

1. User opens a cursor card and sets the current page (e.g. Muhakemat → `135`).
2. The app:
   - writes a **reading-log entry** `{ date, itemId, book, fromPage: prevPage, toPage }`,
   - advances the cursor `position` (rolling to the next segment if the page ≥ segment pages),
   - marks the item **done today** in the shared completion log.
3. The card shows a faint **suggested target** from the cadence ("aim for ~133"), but the
   user logs their real stopping point.

Binary awrād need no page entry — a checkbox writes the completion log, exactly as wird
does today.

---

## 5. What the screen shows (content, not layout)

The visual design happens in the cloud; this fixes the content and hierarchy.

- **Header** — screen title + today's ibadah at a glance ("5 / 8 done today").
- **Cursor cards** (4) — practice name + window chip · progress (position / total, or Hizb
  cycle day) · current spot ("Muhakemat · p120 / 172", "Hizb · day 3 / 14 · p36 / 173") ·
  suggested target · a **Log page reached** control. Risale also shows overall corpus %.
- **Daily awrād** (4) — a checklist with checkboxes (same completion log as Today) + window
  chips.
- **Progress highlights** — khatm ring %, Risale corpus %, Hizb cycle bar, a current
  **streak** per practice.
- **History** — a **scrollable, reverse-chronological log**: each day shows what was read
  (book + pages) and which awrād were completed.

**Navigation:** a new top-level screen reached from the bottom bar (exact tab placement is a
design detail for the cloud step; functionally it's a 4th destination alongside Today /
Tasks / capture).

---

## 6. Data & persistence

- **Binary awrād** = new seed `wird` Items with a window anchor. Done-state uses the
  **existing** dated completion log — no new mechanism.
- **Cursor readings** = `wird` Items carrying `Item.cursor`. Progress syncs with the item
  (new `cursor jsonb` column, same pattern as the planned `subtasks`).
- **Reading log** = a new dated list `ReadingEntry[]`, persisted locally alongside
  `completions` (AsyncStorage). *Cloud sync of the log is a later phase* — v1 keeps it local.
- **`itemsMap` COLUMNS** gains `cursor: 'cursor'`; the `Required<Item>` round-trip fixture
  gains a `cursor` value so the exhaustiveness guard stays honest.
- **Migration** `supabase/migration-2026-07-28-item-cursor.sql`:
  `alter table public.items add column if not exists cursor jsonb;`

**Seed reconciliation:** Risale (currently hidden on Today) returns as the morning cursor;
the after-Fajr Qur'an wird becomes the khatm cursor. The seed adds the 8 ibadah items above.

---

## 7. Store

Two new actions:

```ts
logReading(itemId: string, toPage: number): void  // append log entry, advance cursor, mark done today
setCadence(itemId: string, cadence: Cadence): void // user tunes a cursor's pace
```

Binary awrād reuse the existing `toggleDone`.

---

## 8. Risale corpus (seed data)

The 15 books in reading order, with the user's page counts. Current position:
**segment 15 (Muhakemat), page 120.**

| # | Book | Pages |
|---|---|---|
| 1 | İşarat-ül İcaz | 231 |
| 2 | Sözler | 792 |
| 3 | Barla Lahikası | 384 |
| 4 | Mektubat | 524 |
| 5 | Kastamonu Lahikası | 268 |
| 6 | Lem'alar | 450 |
| 7 | Mesnevi Nuriye | 269 |
| 8 | Emirdağ Lahikası 1 | 288 |
| 9 | İman ve Küfür Muvazeneleri | 268 |
| 10 | Emirdağ Lahikası 2 | 247 |
| 11 | Asa-yı Musa | 270 |
| 12 | Tarihçe-i Hayat | 741 |
| 13 | Şualar | 764 |
| 14 | Sikke-i Tasdik-i Gaybi | 271 |
| 15 | Muhakemat | 172 |
|   | **Total** | **5,939** |

---

## 9. Scope

**In v1**
- `Cursor` type + `Item.cursor`; `ReadingEntry` log.
- Seed the 8 ibadah items (4 binary awrād + 4 cursors) with their anchors.
- The Ibadah tracker screen: cursor cards (log-by-page), daily awrād checklist, progress
  highlights, scrollable history.
- `logReading` + `setCadence`; `cursor` column + mapping + migration; tests.
- Tab-bar entry for the new screen.

**Later (not v1)**
- Minutes / time-budgets (Phase 2); auto-schedule (Phase 3); notifications (Phase 4);
  week/month views (Phase 5).
- Cloud sync of the reading log.
- Jawshan split 20×5 across prayers; any true multi-sitting distributed tracker.

---

## 10. Testing

- `logReading` advances the cursor; crossing a segment boundary rolls Risale to the next
  book and the log entry names the right book.
- `cycle` cadence: reaching the end resets `page` to 0 and starts a new cycle.
- Suggested target: `steady` → `perDay`; `cycle` → `ceil(total / periodDays)`; `open` → none.
- Binary awrād still use the existing completion log (no regression).
- Round-trip: an Item with a `cursor` survives item → row → item unchanged (fixture + COLUMNS).

---

## 11. Files touched

| File | Change |
|------|--------|
| `src/types/item.ts` | `Cursor`, `Cadence`, `CursorSegment`, `ReadingEntry`; `Item.cursor` |
| `src/data/seed.ts` | seed the 8 ibadah items + Risale corpus |
| `src/data/itemsMap.ts` | `cursor` column mapping |
| `src/data/itemsRepo.test.ts` | fixture gains `cursor` |
| `src/state/store.tsx` | `logReading`, `setCadence`, reading-log state |
| `src/state/persistence.ts` | persist the reading log |
| `src/screens/IbadahScreen.tsx` | new — the tracker |
| `src/components/` | cursor card, progress ring (reuse), history list |
| `src/components/TabBar.tsx` + `App.tsx` | new screen destination |
| `src/i18n/strings.ts` | ibadah strings (en/tr/ar) |
| `supabase/schema.sql` + new migration | `cursor jsonb` |
