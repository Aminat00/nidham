# Nidham — how the system works today

> **Snapshot, written 2026-09-27.** Parts may be out of date. What's being built is tracked in [ROADMAP.md](../ROADMAP.md).

**Written:** 2026-09-27 · **Branch read:** `phase-a-brain-fuel`
**Purpose:** a plain-English map of what exists, so we can see what is missing.

---

## Part 1 — The system in one picture

```
   YOU (phone)
    │  type or speak a thought
    ▼
┌─────────────────────────────┐
│  THE APP  (React Native)    │   4 tabs: Today · Ibadah · Tasks · Capture
│  keeps everything on the    │
│  phone first                │
└──────┬──────────────┬───────┘
       │              │
       │ asks for     │ saves a copy
       │ thinking     │
       ▼              ▼
┌──────────────┐  ┌──────────────────┐
│  n8n         │  │  Supabase        │
│  (the agent  │  │  (the database   │
│   server)    │  │   + sign-in)     │
└──────┬───────┘  └──────────────────┘
       │
       ▼
   AI model (OpenAI or Claude)
   + Tavily web search (for project research)
   + Whisper (voice to text)
```

Three parts. That is the whole system.

| Part | What it is | What it does |
|---|---|---|
| **The app** | React Native + Expo, TypeScript | Everything you see. Stores data on the phone so it works offline. |
| **n8n** | A workflow server (boxes connected by lines) | Holds the AI keys. Receives a request, picks the right agent, calls the model, sends JSON back. |
| **Supabase** | A hosted Postgres database with login | Keeps a cloud copy of your items, per user. |

**Important:** the AI key never lives in the app. It stays on n8n. The app only knows one
web address (the "webhook").

---

## Part 2 — The three agents

One n8n workflow. A **Router** box reads the `agent` field and sends the request down one
of three paths.

| Agent | You give it | It gives back | Used when |
|---|---|---|---|
| **Capture** | One sentence ("buy a bag") | A clean task: title, life area, urgency, energy, time guess. Or says "this is a project". | You capture a thought |
| **Project** (Research then Planner) | A big goal, then answers to up to 3 questions | Milestones and small steps, one marked "start here" | Capture says "this is a project" |
| **Scheduler** | A list of steps | A day and a prayer window for each | After a project plan is made |

A fourth small workflow turns **voice into text** (Whisper).

**Safety net:** if n8n is down or slow (20 seconds), the app uses a built-in backup plan.
It never crashes because of the agent.

**What all three have in common:** each one is a single question and a single answer.
None of them holds a conversation about your whole day. None of them can look at
everything you have and tell you what matters most right now.

---

## Part 3 — The data

Everything is one shape called an **Item**. A prayer, a task, a project, a step: all Items.

| Field | Meaning |
|---|---|
| `category` | prayer, tesbihat, wird, task, project, milestone, step, errand |
| `area` | chore, admin, personal, self-dev, spiritual, errand, project |
| `day` | the date it is planned for. Empty = sits in the backlog |
| `window` | which prayer window it lives in (fajr, morning, dhuhr, asr, maghrib, isha…) |
| `urgency` | now, today, soon, someday |
| `energy` | deep, light, admin |
| `estimateMin` | how many minutes it should take |
| `dueDate` | hard deadline, if any |
| `status` | pending, now, done, pushed |

Ibadah has its own small data: **reading positions** (Risale, khatm, Hizb, Baqarah), a
**reading log** per day, and a **completion log** for daily prayers and awrad.

**Where it is stored:**

| Data | On phone | In cloud |
|---|---|---|
| Tasks, projects, steps | yes | yes |
| Prayer / awrad completions | yes | no |
| Ibadah reading positions and log | yes | no |

### Holes in the data (proven in code, 2026-09-27)

| Hole | Proof | What it blocks |
|---|---|---|
| A deadline cannot enter the system | The capture agent has no deadline field and its prompt forbids dates. Task detail has no deadline control. Projects have none either. | "Remind me two weeks before" |
| The original sentence is thrown away | Only the cleaned title is saved. The capture thread is lost on reload. | Context later: what did I actually say? |
| No "logged on" date in the app | `Item` has no created date | "You logged this 9 days ago" |
| Nothing counts how often a task is pushed | `pushToTomorrow` only moves the day | "You pushed this 4 times" |
| Only tasks can be stored | The table requires a prayer window, energy and urgency on every row | Money, ideas, routines |

---

## Part 4 — What is built, what is only planned

| Feature | State |
|---|---|
| Capture by text or voice | Built |
| Capture agent sorts and cleans the task | Built |
| Project agent: interview, research, steps | Built |
| Scheduler places project steps in prayer windows | Built |
| Today screen around the five prayers | Built |
| Tasks backlog grouped by life area | Built |
| Task detail, calendar picker (Hijri and Gregorian) | Built |
| Ibadah tab: reading tracker, awrad, consistency heatmap | Built |
| Sign-in and cloud sync | Built |
| Time estimates on tasks | Built (this branch) |
| Commitment blocks (work, sleep hours) | Planned, not built |
| Subtasks inside a task | Planned, not built |
| The scheduling brain (fills free minutes) | Designed, not built |
| Focus timer | Designed, not built |
| Muhasaba (daily reflection) | Designed, not built |
| Notifications and reminders | Not started |
| Week and month view | Not started |
| Finance logging | Not started |
| Work tools (Slack, Linear) coming in | Not started |
| A chat or voice agent that guides you | Not started |

---

## Part 5 — The struggles, and where the system stands

These are the real-life struggles we have named. Each one is checked against what exists.

| # | Struggle | What helps today | What is missing |
|---|---|---|---|
| 1 | Thoughts stay in my head | Capture | Nothing big. Works. |
| 2 | Big goals never get followed | Project agent | Nothing reminds you of the next step |
| 3 | Ibadah is not tracked | Ibadah tab | No reminders. No cloud backup. |
| 4 | I sleep late, I lose the morning | Nothing | A fixed end of day and a fixed start of day |
| 5 | I cannot start work. Too many things. | Nothing | One screen: this task, this timer, go |
| 6 | Work lives in Slack, Linear, my head | Nothing | A way for work items to enter Nidham |
| 7 | I plan on paper, close it, forget it | Nothing | The plan must come back to me by itself |
| 8 | I do not plan the evening before | Nothing | An evening planning moment with an agent |
| 9 | When I plan, I forget important things | Backlog exists, but I must go look | The agent must show me what matters |
| 10 | House chores: many small pieces | Project agent can break it down | Repeating chores. Shopping lists. |
| 11 | Self-care (skin routine, buying creams) | Nothing | Daily routines that are not ibadah. Photo input. |
| 12 | Money is not tracked | Nothing | Capture must route "I spent X" to a finance log |

### What the table says

Struggles 1 to 3 are about **storing** things. Nidham does this well.

Struggles 4 to 9 are about **bringing things back at the right moment**. Nidham does
none of this. The app waits for you to open it. With ADHD, that is the exact thing that
fails: out of sight, out of mind.

Struggles 10 to 12 are **new kinds of data** (routines, lists, money). Each is small once
the middle group works.

### The gap in one sentence

> Nidham is a good memory. It is not yet a guide.
> It remembers what you told it. It does not come to you and say what to do next.

---

## Part 6 — The purpose

The system exists so that:

1. Salah is the first thing in the day, and everything else is arranged around it.
2. Everything else (work, chores, money, self-care, projects) serves the spiritual life.
3. Time is used wisely, and nothing important is lost because it was forgotten.
4. The person reaches their full potential as a servant of Allah.

This is why the prayer windows are the frame of the day, and not the clock.
