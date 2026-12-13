// Nidham voice capture endpoint.
// POST a note (JSON {"text": "..."} or plain text) with header `x-capture-token`.
// Or POST a recorded clip as a form upload (field `file`, e.g. .m4a from iOS Shortcuts):
// Whisper on the same OpenAI-compatible provider turns it into text (model: STT_MODEL,
// default whisper-large-v3-turbo; spelling hints from ./vocab.json), then the text goes
// the same way as a typed note. The reply adds `heard`: the transcript.
//
// Without the AI secrets it files the words as one task by keyword rules (v2 behaviour,
// byte for byte). With AI_BASE_URL + AI_MODEL + AI_API_KEY set, an OpenAI-compatible model
// splits the dictation into tasks, ideas and goals with clean titles; spoken days become
// Riyadh dates. Any AI failure falls back to the keyword rules, so a note is never lost.
// The pure logic lives in ./brain.ts (tested by Jest in src/agent/captureFunction.test.ts).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  INBOX_PROMPT, MAX_LEN, OWNER_FALLBACK, STT_FAILED, audioTooBig, heardOrError, isMultipart, isPureNoise,
  keywordRow, keywordSaved, riyadhToday, rowsFromReply, savedSummary, sttPrompt, type Row,
} from "./brain.ts";
import vocab from "./vocab.json" with { type: "json" };

const AI_TIMEOUT_MS = 8_000;
const STT_TIMEOUT_MS = 10_000;
const STT_PROMPT = sttPrompt(vocab);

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

/** The transcription reply body, or null on any error or after STT_TIMEOUT_MS. Logs status codes only. */
async function transcribe(file: File): Promise<unknown> {
  const base = Deno.env.get("AI_BASE_URL")?.trim().replace(/\/+$/, "");
  const key = Deno.env.get("AI_API_KEY")?.trim();
  if (!base || !key) {
    console.warn("stt not configured");
    return null;
  }
  const form = new FormData();
  form.append("file", file, file.name || "clip.m4a"); // the provider reads the format from the name
  form.append("model", Deno.env.get("STT_MODEL")?.trim() || "whisper-large-v3-turbo");
  if (STT_PROMPT) form.append("prompt", STT_PROMPT);
  form.append("response_format", "json");
  form.append("temperature", "0");
  // No `language`: she mixes English, Turkish and Arabic, so let the model detect it.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), STT_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: ctl.signal,
    });
    if (!res.ok) {
      console.warn("stt http", res.status);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn("stt failed", err instanceof Error ? err.name : "unknown");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** File one note's words: the same steps for typed text and for a transcript. */
async function fileNote(text: string): Promise<{ status: number; body: Record<string, unknown> }> {
  text = text.replace(/\s+/g, " ").trim().slice(0, MAX_LEN);
  if (!text) return { status: 400, body: { ok: false, error: "empty note" } };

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
    return { status: 200, body: { ok: true, ids: [], saved: "Nothing saved (mic check)" } };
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
    return { status: 500, body: { ok: false, error: "could not save" } };
  }
  if (!ai) return { status: 200, body: { ok: true, id: rows[0].id, saved } };
  return { status: 200, body: { ok: true, ids: rows.map((r) => r.id), saved, titles: rows.map((r) => r.title) } };
}

/** A recorded clip: transcribe it, then file the words like a typed note. */
async function fromAudio(req: Request): Promise<Response> {
  let file: FormDataEntryValue | null = null;
  try {
    file = (await req.formData()).get("file");
  } catch { /* not a readable form */ }
  if (!file || typeof file === "string") return json(400, { ok: false, error: "no audio file" });
  if (audioTooBig(file.size)) return json(413, { ok: false, error: "audio over 10 MB" });

  const got = heardOrError(await transcribe(file));
  if (!("text" in got)) return json(got.status, got.body);
  const { status, body } = await fileNote(got.text);
  return json(status, { ...body, heard: got.text });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "POST only" });
  if (!(await tokenOk(req.headers.get("x-capture-token")))) {
    return json(401, { ok: false, error: "unauthorized" });
  }
  if (isMultipart(req.headers.get("content-type"))) return fromAudio(req);

  const raw = await req.text();
  if (raw.length > 20_000) return json(413, { ok: false, error: "too long" });
  let text = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && typeof parsed.text === "string") text = parsed.text;
  } catch { /* plain text body */ }
  const { status, body } = await fileNote(text);
  return json(status, body);
});
