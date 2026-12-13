// Pure logic of the `capture` Edge Function: no Deno, no network, no imports, so Jest
// tests it (src/agent/captureFunction.test.ts) and the function imports it as ./brain.ts.

/** Today's owner. The function reads CAPTURE_OWNER_ID first; this is the fallback. */
export const OWNER_FALLBACK = "b8c5c59e-03ed-485f-8453-e3b2d673c257";
export const MAX_LEN = 2000;
/** Most items one dictation may produce (a guard against a runaway reply). */
const MAX_ITEMS = 10;

/* ------------------------------------------- the keyword rules (v2, unchanged) --- */

export const AREA_RULES: Array<{ area: string; re: RegExp }> = [
  { area: "spiritual", re: /\b(qur['’]?an|quran|wird|dhikr|zikr|risale|du['’]?a|dua|pray|prayer|salah|namaz|tafsir|sunnah|tahajjud|adhkar)\b/i },
  { area: "self-dev", re: /\b(read|reading|study|studying|learn|learning|course|practice|practise|gym|workout|work out|exercise|arabic|language|lesson|tutorial)\b/i },
  { area: "chore", re: /\b(groceries|grocery|pharmacy|clean|cleaning|laundry|dishes|cook|cooking|trash|garbage|tidy|vacuum|chore|chores|dry[- ]cleaning)\b/i },
  { area: "admin", re: /\b(email|e-mail|reply|invoice|bill|bills|pay|payment|renew|tax|taxes|bank|form|forms|appointment|insurance|passport|visa|document|register|registration|sign up for|advisor)\b/i },
  { area: "errand", re: /\b(buy|shop|shopping|order|ticket|tickets|pick ?up|post office|package|parcel|return|drop ?off|collect)\b/i },
  { area: "personal", re: /\b(call|message|text|ring|mom|mum|dad|aunt|uncle|friend|family|birthday|visit|wife|husband|kids|brother|sister|cousin)\b/i },
];
const TODAY_RE = /\btoday\b|\btonight\b|\bthis (morning|afternoon|evening|eve)\b|\bright now\b|\bbug[üu]n\b|\bbu ak[şs]am\b|اليوم|الليلة/i;

export type Row = Record<string, unknown> & { id: string; title: string; category: string };

/** The v2 row: the raw words as one task, area by keyword, "today" only if said. */
export function keywordRow(text: string, ownerId: string, id: string): Row {
  const area = AREA_RULES.find((r) => r.re.test(text))?.area ?? "personal";
  return {
    user_id: ownerId,
    id,
    title: text,
    category: area === "errand" || area === "chore" ? "errand" : "task",
    area,
    prayer_window: "anytime",
    sort_time: "10:00",
    urgency: TODAY_RE.test(text) ? "today" : "soon",
    energy: "light",
    status: "pending",
    in_feed: false,
  };
}

/** The v2 reply text for a keyword save. */
export const keywordSaved = (text: string) => `Saved to Nidham: ${text.slice(0, 80)}`;

/* ------------------------------------------------------------------ dates --- */

/** Calendar date in Madinah. Asia/Riyadh is UTC+3 all year (no daylight saving). */
export function riyadhToday(now: Date): string {
  return new Date(now.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10);
}
const weekday = (iso: string) => new Date(iso + "T12:00:00Z").getUTCDay(); // 0 = Sunday

/** Lowercase, drop Arabic marks and the Turkish dotted-i combining dot. */
function norm(s: string): string {
  return s.toLowerCase().replace(/[ً-ْـ̇]/g, "").replace(/[أإآ]/g, "ا");
}

// `w(...)`: whole word (English, Arabic). `stem(...)`: word start, any suffix (Turkish
// "yarına", "cumaya"). Arabic words may carry a one-letter و/ف/ب prefix.
const w = (alts: string) => new RegExp(`(?<!\\p{L})(?:[وفب])?(?:${alts})(?!\\p{L})`, "u");
const stem = (alts: string) => new RegExp(`(?<!\\p{L})(?:${alts})`, "u");

const DAY_OFFSETS: Array<[RegExp, number]> = [
  // "after tomorrow" first: it contains "tomorrow" / "غد".
  [w("(?:the )?day after tomorrow|after tomorrow|بعد غدا?|بعد بكره|بعد بكرة"), 2],
  [stem("öbür gün|obur gun|yarından sonra|yarindan sonra"), 2],
  [w("tomorrow|غدا|غد|بكره|بكرة"), 1],
  [stem("yarın|yarin"), 1],
  [w("today|tonight|this (?:morning|afternoon|evening)|اليوم|الليلة|الليله|هذا المساء"), 0],
  [stem("bugün|bugun|bu akşam|bu aksam|bu gece"), 0],
];

// Weekday names, 0 = Sunday. Longer Turkish names come first in each alternation
// ("pazartesi" before "pazar", "cumartesi" before "cuma").
const WEEKDAYS: Array<[RegExp, RegExp]> = [
  [w("sunday|الاحد"), stem("pazar(?!tesi)")],
  [w("monday|الاثنين"), stem("pazartesi")],
  [w("tuesday|الثلاثاء|الثلاثا"), stem("salı|sali")],
  [w("wednesday|الاربعاء"), stem("çarşamba|carsamba")],
  [w("thursday|الخميس"), stem("perşembe|persembe")],
  [w("friday|الجمعة|الجمعه"), stem("cuma(?!rtesi)")],
  [w("saturday|السبت"), stem("cumartesi")],
];

/**
 * Turn spoken time words (en/tr/ar) into an ISO date, counted from `today` (a Riyadh date).
 * A weekday means its next occurrence; said on that very day, it means today (same as the
 * app's parseDayHint). Returns null when the words name no day.
 */
export function resolveDay(phrase: string | undefined, today: string): string | null {
  if (!phrase) return null;
  const p = norm(phrase);
  for (const [re, n] of DAY_OFFSETS) if (re.test(p)) return addDays(today, n);
  for (let i = 0; i < 7; i++) {
    if (WEEKDAYS[i].some((re) => re.test(p))) return addDays(today, (i - weekday(today) + 7) % 7);
  }
  return null;
}

/* ------------------------------------------------------------------ noise --- */

const NOISE = [
  "can you hear me(?: now)?", "do you hear me", "are you (?:there|listening)",
  "is (?:this|it) (?:working|on|recording)", "does (?:this|it) work", "(?:mic|microphone|sound) (?:check|test)",
  "testing", "test", "one", "two", "three", "hello", "hi", "hey", "okay", "ok", "um+", "uh+", "hmm+",
  "yes", "yeah", "no", "so", "alright", "check", "siri", "nidham",
  "beni duyuyor musun", "duyuyor musun", "deneme", "alo", "merhaba", "tamam", "evet", "bir", "iki", "üç", "ses kontrol",
  "هل تسمعني", "تسمعني", "تجربة", "تجربه", "اختبار", "مرحبا", "الو", "واحد", "اثنين", "ثلاثة", "نعم", "حسنا",
];
const NOISE_RE = new RegExp(`(?<!\\p{L})(?:${NOISE.join("|")})(?!\\p{L})`, "gu");

/** True when the dictation is only a mic check / filler: nothing worth saving. */
export function isPureNoise(text: string): boolean {
  return !/\p{L}/u.test(norm(text).replace(NOISE_RE, " "));
}

/* ------------------------------------------------------------- AI reply --- */

export type Kind = "task" | "idea" | "goal";
export interface InboxItem {
  kind: Kind;
  title: string;
  area?: string;
  category?: string;
  urgency?: string;
  energy?: string;
  estimateMin?: number;
  timeContext?: string;
  scheduleToday?: boolean;
}

/** Parse JSON that may come fenced or wrapped in prose. */
function loose(s: string): unknown {
  const t = s.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  try { return JSON.parse(t); } catch { /* try the outermost {...} */ }
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return undefined;
  try { return JSON.parse(t.slice(a, b + 1)); } catch { return undefined; }
}

const KINDS: Record<string, Kind> = { task: "task", errand: "task", idea: "idea", goal: "goal", project: "goal" };

/**
 * The model's reply → the items it found. `[]` = it found nothing. `null` = the reply is
 * unusable (not JSON, wrong shape, or items with no valid kind/title) → keyword fallback.
 */
export function parseInbox(content: string | null | undefined): InboxItem[] | null {
  if (!content) return null;
  const v = loose(content) as { items?: unknown } | unknown[] | undefined;
  const list = Array.isArray(v) ? v : v && typeof v === "object" ? (v as { items?: unknown }).items : undefined;
  if (!Array.isArray(list)) return null;
  const items: InboxItem[] = [];
  for (const raw of list.slice(0, MAX_ITEMS)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const kind = KINDS[String(r.kind ?? "").toLowerCase()];
    const title = typeof r.title === "string" ? r.title.replace(/\s+/g, " ").trim().slice(0, 200) : "";
    if (!kind || !title) continue;
    items.push({
      kind, title,
      area: typeof r.area === "string" ? r.area : undefined,
      category: typeof r.category === "string" ? r.category : undefined,
      urgency: typeof r.urgency === "string" ? r.urgency : undefined,
      energy: typeof r.energy === "string" ? r.energy : undefined,
      estimateMin: typeof r.estimateMin === "number" ? r.estimateMin : undefined,
      timeContext: typeof r.timeContext === "string" && r.timeContext.trim() ? r.timeContext.trim() : undefined,
      scheduleToday: r.scheduleToday === true,
    });
  }
  return list.length > 0 && items.length === 0 ? null : items;
}

/* ------------------------------------------------------------------ rows --- */

const AREAS = new Set(["chore", "admin", "personal", "self-dev", "spiritual", "errand"]);
const URGENCIES = new Set(["now", "today", "soon", "someday"]);
const ENERGIES = new Set(["deep", "light", "admin"]);
const pick = (v: string | undefined, ok: Set<string>, dflt: string) => (v && ok.has(v) ? v : dflt);

/** An agent minute guess, kept only when it's a sane whole number of minutes. */
function minutes(n: number | undefined): number | null {
  return typeof n === "number" && Number.isFinite(n) && n >= 5 ? Math.min(480, Math.round(n)) : null;
}

export interface RowContext { ownerId: string; today: string; idBase: string; rawText: string }

/** One `items` row per found item. Tasks get a day when a day was said. */
export function inboxRows(items: InboxItem[], ctx: RowContext): Row[] {
  return items.map((it, i) => {
    const suffix = items.length > 1 ? `_${i}` : "";
    const base = {
      user_id: ctx.ownerId,
      title: it.title,
      prayer_window: "anytime",
      sort_time: "10:00",
      status: "pending",
      in_feed: false,
      ...(it.timeContext ? { time_context: it.timeContext } : {}),
    };
    if (it.kind === "goal") {
      // A project shell: just the title. Its steps come later from the project interview.
      return { ...base, id: `proj_${ctx.idBase}${suffix}`, category: "project", area: "project", urgency: "soon", energy: "deep" };
    }
    const area = pick(it.area, AREAS, "personal");
    const energy = pick(it.energy, ENERGIES, "light");
    if (it.kind === "idea") {
      return { ...base, id: `idea_${ctx.idBase}${suffix}`, category: "idea", area, urgency: "someday", energy };
    }
    // A lone item with no time words from the model: look for them in the whole dictation.
    const words = it.timeContext ?? (items.length === 1 ? ctx.rawText : undefined);
    let day = resolveDay(words, ctx.today);
    let urgency = pick(it.urgency, URGENCIES, "soon");
    if (!day && (urgency === "now" || urgency === "today" || it.scheduleToday)) day = ctx.today;
    if (day === ctx.today && urgency !== "now") urgency = "today";
    if (day && day !== ctx.today && (urgency === "now" || urgency === "today")) urgency = "soon";
    const est = minutes(it.estimateMin);
    return {
      ...base,
      id: `cap_${ctx.idBase}${suffix}`,
      category: it.category === "errand" ? "errand" : "task",
      area,
      urgency,
      energy,
      ...(day ? { day } : {}),
      ...(est ? { estimate_min: est, estimate_source: "agent" } : {}),
    };
  });
}

/**
 * What the AI path saves. A usable reply → its items; an empty reply on real words → the
 * raw words as one idea (never lose a note); an unusable reply → null (caller falls back
 * to the keyword rules).
 */
export function rowsFromReply(reply: string | null | undefined, ctx: RowContext): Row[] | null {
  const items = parseInbox(reply);
  if (items === null) return null;
  if (items.length === 0) return inboxRows([{ kind: "idea", title: ctx.rawText.slice(0, 200) }], ctx);
  return inboxRows(items, ctx);
}

/** "2 tasks, 1 idea" — what the Shortcut shows. */
export function savedSummary(rows: Row[]): string {
  const count = (cat: (c: string) => boolean) => rows.filter((r) => cat(r.category)).length;
  const parts: Array<[number, string]> = [
    [count((c) => c === "task" || c === "errand"), "task"],
    [count((c) => c === "idea"), "idea"],
    [count((c) => c === "project"), "goal"],
  ];
  const said = parts.filter(([n]) => n > 0).map(([n, w]) => `${n} ${w}${n === 1 ? "" : "s"}`);
  return said.length ? said.join(", ") : "Nothing saved";
}

/* ----------------------------------------------------------------- audio --- */

/** Largest clip we take. Groq allows 25 MB; a minute of iPhone m4a is about 0.5 MB. */
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

/** A recorded clip comes as a form upload (iOS Shortcuts: Request Body = Form). */
export const isMultipart = (contentType: string | null) => /^\s*multipart\/form-data\b/i.test(contentType ?? "");

export const audioTooBig = (bytes: number) => bytes > MAX_AUDIO_BYTES;

/** Her words, from vocab.json: groups of names (prayers, devotions, people). */
export type Vocab = Record<string, string[]>;

// Groq caps the prompt at 224 tokens. ponytail: a character cap, not a token count;
// fine for a few dozen names, count tokens if the people list grows large.
const MAX_PROMPT_CHARS = 600;

/**
 * The Whisper `prompt`: the names she says, spelled the way she writes them, so the
 * transcript gets "Maghrib" and "Cevşen" right. No language is set, so mixed speech is
 * auto-detected; this only nudges spelling.
 */
export function sttPrompt(vocab: Vocab): string {
  const words = [...new Set(Object.values(vocab).flat().map((w) => w.trim()).filter(Boolean))];
  let out = "";
  for (const w of words) {
    const next = out ? `${out}, ${w}` : w;
    if (next.length + 1 > MAX_PROMPT_CHARS) break;
    out = next;
  }
  return out ? out + "." : "";
}

export const STT_FAILED = { status: 502, body: { ok: false, error: "could not transcribe" } } as const;

/** The transcription reply (null after an HTTP error or timeout) → the words heard, or the 502 to send. */
export function heardOrError(reply: unknown): { text: string } | typeof STT_FAILED {
  const text = (reply as { text?: unknown } | null)?.text;
  return typeof text === "string" ? { text: text.trim() } : STT_FAILED;
}

/* ---------------------------------------------------------------- prompt --- */

// Copy of CAPTURE_INBOX_PROMPT (src/agent/captureInboxPrompt.ts). Edit the app's file, then
// paste the resolved text here; captureFunction.test.ts fails while they differ.
export const INBOX_PROMPT = `You are Nidham's capture inbox. You receive one voice
dictation (iPhone dictation, often messy) plus context. Pull out every separate thing the
user wants to keep, and return them as a list.

Return a SINGLE JSON object, nothing else:
{"items":[ <item>, ... ]}

Each item has "kind" plus the task fields:
  "kind": "task" | "idea" | "goal"
  "title": <clean imperative title, e.g. "Buy a bag" — NOT the raw sentence>,
  "area": one of "chore"|"admin"|"personal"|"self-dev"|"spiritual"|"errand",
  "category": "errand" for buy/order/pick-up/return/collect, otherwise "task",
  "urgency": "now"|"today"|"soon"|"someday" (default "soon"),
  "energy": "deep"|"light"|"admin" (default "light"),
  "estimateMin": integer minutes you expect this to take (5-480). Guess from the wording —
    a quick call is 10, an errand 30, a deep work block 90. Omit only if truly unguessable.
  "timeContext": <the time the user mentioned, copied verbatim, e.g. "weekends or Wednesday" — OMIT if none>,
  "scheduleToday": true ONLY if the user clearly said today/tonight, else false

KIND:
- "task": one concrete thing to do ("call mom", "buy milk", "reply to Ahmed").
- "idea": a thought to keep, not a commitment yet ("idea: ...", "what if ...", "maybe one
  day ...", "it would be nice to ..."). Title = the idea itself, short, no "idea:" prefix.
- "goal": a bigger outcome with many steps (a project: "launch my AI business", "memorize
  Surah Kahf"). Title = the goal, short. Do not break it down.

SPLITTING:
- Several things said at once become several items ("call mom and buy milk" = 2 tasks).
- One thing said with extra words stays one item.

NOISE:
- Mic checks and filler ("can you hear me", "testing 1 2 3", "hello?", "is this working")
  are NOT items. If nothing is left, return {"items":[]}.

TIME:
- Copy the time words exactly into timeContext ("tomorrow", "after tomorrow", "on Thursday",
  "yarın", "öbür gün", "غدا"). Do NOT compute a date. Leave the time words out of the title.

LANGUAGE — write each title in the SAME language the user spoke (English, Turkish or
Arabic), detected from the text. Never translate. Output JSON only.`;
