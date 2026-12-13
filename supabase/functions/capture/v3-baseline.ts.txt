// Nidham voice capture endpoint.
// POST a note (JSON {"text": "..."} or plain text) with header `x-capture-token`.
//
// Without the AI secrets it files the words as one task by keyword rules (v2 behaviour,
// byte for byte). With AI_BASE_URL + AI_MODEL + AI_API_KEY set, an OpenAI-compatible model
// splits the dictation into tasks, ideas and goals with clean titles; spoken days become
// Riyadh dates. Any AI failure falls back to the keyword rules, so a note is never lost.
// The pure logic lives in ./brain.ts (tested by Jest in src/agent/captureFunction.test.ts).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  INBOX_PROMPT, MAX_LEN, OWNER_FALLBACK, isPureNoise, keywordRow, keywordSaved, riyadhToday,
  rowsFromReply, savedSummary, type Row,
} from "./brain.ts";

const AI_TIMEOUT_MS = 8_000;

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

/** The model settings, or null when any is missing (then: keyword rules only). */
function aiSettings() {
  const base = Deno.env.get("AI_BASE_URL")?.trim();
  const model = Deno.env.get("AI_MODEL")?.trim();
  const key = Deno.env.get("AI_API_KEY")?.trim();
  return base && model && key ? { base: base.replace(/\/+$/, ""), model, key } : null;
}

/** The model's raw reply text, or null on any error or after AI_TIMEOUT_MS. Never throws. */
async function askModel(ai: { base: string; model: string; key: string }, text: string, now: Date): Promise<string | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), AI_TIMEOUT_MS);
  try {
    const res = await fetch(`${ai.base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ai.key}` },
      body: JSON.stringify({
        model: ai.model,
        temperature: 0,
        max_tokens: 2000,
        messages: [
          { role: "system", content: INBOX_PROMPT },
          { role: "user", content: JSON.stringify({ capture: text, context: { now: now.toISOString(), timeZone: "Asia/Riyadh" } }) },
        ],
      }),
      signal: ctl.signal,
    });
    if (!res.ok) {
      console.warn("ai http", res.status);
      return null;
    }
    const body = await res.json();
    return body?.choices?.[0]?.message?.content ?? null;
  } catch (err) {
    console.warn("ai failed", err instanceof Error ? err.name : "unknown");
    return null;
  } finally {
    clearTimeout(timer);
  }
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

  const ownerId = Deno.env.get("CAPTURE_OWNER_ID")?.trim() || OWNER_FALLBACK;
  const idBase = Date.now().toString(36);
  const ai = aiSettings();

  let rows: Row[];
  let saved: string;
  if (!ai) {
    const row = keywordRow(text, ownerId, "cap_" + idBase);
    rows = [row];
    saved = keywordSaved(text);
  } else if (isPureNoise(text)) {
    return json(200, { ok: true, ids: [], saved: "Nothing saved (mic check)" });
  } else {
    const now = new Date();
    const fromAi = rowsFromReply(await askModel(ai, text, now), { ownerId, today: riyadhToday(now), idBase, rawText: text });
    rows = fromAi ?? [keywordRow(text, ownerId, "cap_" + idBase)];
    saved = fromAi ? savedSummary(rows) : keywordSaved(text);
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { error } = await db.from("items").insert(rows.length === 1 ? rows[0] : rows);
  if (error) {
    console.error("insert failed", error.message);
    return json(500, { ok: false, error: "could not save" });
  }
  if (!ai) return json(200, { ok: true, id: rows[0].id, saved });
  return json(200, { ok: true, ids: rows.map((r) => r.id), saved, titles: rows.map((r) => r.title) });
});
