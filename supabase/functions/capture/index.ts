// Nidham voice capture endpoint.
// POST a note (JSON {"text": "..."} or plain text) with header `x-capture-token`.
// Files it into Amina's items as an unscheduled capture, the same shape the app's
// offline capture fallback makes (see src/agent/runCaptureAgent.ts + src/agent/triage.ts).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const OWNER_ID = "b8c5c59e-03ed-485f-8453-e3b2d673c257";
const MAX_LEN = 2000;

const AREA_RULES: Array<{ area: string; re: RegExp }> = [
  { area: "spiritual", re: /\b(qur['’]?an|quran|wird|dhikr|zikr|risale|du['’]?a|dua|pray|prayer|salah|namaz|tafsir|sunnah|tahajjud|adhkar)\b/i },
  { area: "self-dev", re: /\b(read|reading|study|studying|learn|learning|course|practice|practise|gym|workout|work out|exercise|arabic|language|lesson|tutorial)\b/i },
  { area: "chore", re: /\b(groceries|grocery|pharmacy|clean|cleaning|laundry|dishes|cook|cooking|trash|garbage|tidy|vacuum|chore|chores|dry[- ]cleaning)\b/i },
  { area: "admin", re: /\b(email|e-mail|reply|invoice|bill|bills|pay|payment|renew|tax|taxes|bank|form|forms|appointment|insurance|passport|visa|document|register|registration|sign up for|advisor)\b/i },
  { area: "errand", re: /\b(buy|shop|shopping|order|ticket|tickets|pick ?up|post office|package|parcel|return|drop ?off|collect)\b/i },
  { area: "personal", re: /\b(call|message|text|ring|mom|mum|dad|aunt|uncle|friend|family|birthday|visit|wife|husband|kids|brother|sister|cousin)\b/i },
];
const TODAY_RE = /\btoday\b|\btonight\b|\bthis (morning|afternoon|evening|eve)\b|\bright now\b|\bbug[üu]n\b|\bbu ak[şs]am\b|اليوم|الليلة/i;

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function sha256(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}

// Constant-time compare of the token hashes.
async function tokenOk(given: string | null): Promise<boolean> {
  const expected = Deno.env.get("CAPTURE_TOKEN") ?? "";
  if (expected.length < 20 || !given) return false; // fail closed if the secret isn't set
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "POST only" });
  if (!(await tokenOk(req.headers.get("x-capture-token")))) {
    return json(401, { ok: false, error: "unauthorized" });
  }

  const raw = await req.text();
  if (raw.length > 20_000) return json(413, { ok: false, error: "too long" });
  let text = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && typeof parsed.text === "string") text = parsed.text;
  } catch { /* plain text body */ }
  text = text.replace(/\s+/g, " ").trim().slice(0, MAX_LEN);
  if (!text) return json(400, { ok: false, error: "empty note" });

  const area = AREA_RULES.find((r) => r.re.test(text))?.area ?? "personal";
  const row = {
    user_id: OWNER_ID,
    id: "cap_" + Date.now().toString(36),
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

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { error } = await db.from("items").insert(row);
  if (error) {
    console.error("insert failed", error.message);
    return json(500, { ok: false, error: "could not save" });
  }
  return json(200, { ok: true, id: row.id, saved: `Saved to Nidham: ${text.slice(0, 80)}` });
});
