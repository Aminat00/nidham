/**
 * The `capture` Edge Function (supabase/functions/capture): its pure logic in brain.ts, the
 * prompt staying equal to the app's, and the whole handler run side by side with the v2
 * source it replaced (v2-baseline.ts.txt) to prove the no-AI path is unchanged.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';
import * as brain from '../../supabase/functions/capture/brain';
import { CAPTURE_INBOX_PROMPT } from './captureInboxPrompt';

const { resolveDay, riyadhToday, isPureNoise, parseInbox, rowsFromReply, savedSummary } = brain;
const FN_DIR = path.join(__dirname, '../../supabase/functions/capture');
const VOCAB = JSON.parse(fs.readFileSync(path.join(FN_DIR, 'vocab.json'), 'utf8')) as brain.Vocab;

describe('prompt drift', () => {
  it("the function's prompt is the app's CAPTURE_INBOX_PROMPT, word for word", () => {
    // If this fails: paste the app's resolved CAPTURE_INBOX_PROMPT into brain.ts INBOX_PROMPT.
    expect(brain.INBOX_PROMPT).toBe(CAPTURE_INBOX_PROMPT);
  });
});

describe('audio: the pure parts', () => {
  it('spots a form upload, not JSON or plain text', () => {
    expect(brain.isMultipart('multipart/form-data; boundary=----x')).toBe(true);
    expect(brain.isMultipart('Multipart/Form-Data')).toBe(true);
    expect(brain.isMultipart('application/json')).toBe(false);
    expect(brain.isMultipart('text/plain;charset=UTF-8')).toBe(false);
    expect(brain.isMultipart('multipart/form-datax')).toBe(false);
    expect(brain.isMultipart(null)).toBe(false);
  });

  it('takes up to 10 MB of audio', () => {
    expect(brain.audioTooBig(10 * 1024 * 1024)).toBe(false);
    expect(brain.audioTooBig(10 * 1024 * 1024 + 1)).toBe(true);
  });

  it('the Whisper prompt lists her words from vocab.json, once each', () => {
    const p = brain.sttPrompt(VOCAB);
    for (const w of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Risale-i Nur', 'Jawshan', 'Hizb', 'suhba', "Qur'an"]) {
      expect(p).toContain(w);
    }
    expect(brain.sttPrompt({ prayers: ['Fajr', ' Asr '], people: ['Ahmed', 'Fajr', ''] })).toBe('Fajr, Asr, Ahmed.');
    expect(brain.sttPrompt({ people: [] })).toBe('');
  });

  it('a long people list is cut to stay under the provider limit', () => {
    const p = brain.sttPrompt({ people: Array.from({ length: 500 }, (_, i) => `Name${i}`) });
    expect(p.length).toBeLessThanOrEqual(600);
    expect(p.endsWith('.')).toBe(true);
    expect(p.startsWith('Name0, Name1')).toBe(true);
  });

  it('a transcription error maps to a 502; a reply to its words', () => {
    const failed = { status: 502, body: { ok: false, error: 'could not transcribe' } };
    expect(brain.heardOrError(null)).toEqual(failed);
    expect(brain.heardOrError({ error: { message: 'x' } })).toEqual(failed);
    expect(brain.heardOrError({ text: 42 })).toEqual(failed);
    expect(brain.heardOrError({ text: ' Call mom after Maghrib ' })).toEqual({ text: 'Call mom after Maghrib' });
    expect(brain.heardOrError({ text: '' })).toEqual({ text: '' });
  });
});

describe('riyadhToday', () => {
  it('flips at midnight Madinah time, not UTC', () => {
    expect(riyadhToday(new Date('2026-12-12T20:59:00Z'))).toBe('2026-12-12'); // 23:59 Riyadh
    expect(riyadhToday(new Date('2026-12-12T21:30:00Z'))).toBe('2026-12-13'); // 00:30 Riyadh
  });
});

describe('resolveDay (today = Saturday 2026-12-12)', () => {
  const T = '2026-12-12';
  it.each([
    ['tomorrow', '2026-12-13'],
    ['after tomorrow', '2026-12-14'],
    ['the day after tomorrow', '2026-12-14'],
    ['today', T], ['tonight', T], ['this evening', T],
    ['yarın', '2026-12-13'], ['Yarına', '2026-12-13'], ['öbür gün', '2026-12-14'], ['yarından sonra', '2026-12-14'],
    ['bugün', T], ['bu akşam', T],
    ['غدا', '2026-12-13'], ['غداً', '2026-12-13'], ['بكرة', '2026-12-13'], ['بعد غد', '2026-12-14'], ['اليوم', T], ['الليلة', T],
    ['on Thursday', '2026-12-17'], ['Monday', '2026-12-14'], ['Saturday', T],
    ['perşembe', '2026-12-17'], ['pazartesi', '2026-12-14'], ['pazar', '2026-12-13'], ['cumaya', '2026-12-18'], ['cumartesi', T],
    ['يوم الخميس', '2026-12-17'], ['الأحد', '2026-12-13'], ['الجمعة', '2026-12-18'],
  ])('%s → %s', (words, want) => {
    expect(resolveDay(words, T)).toBe(want);
  });
  it.each([['weekends'], ['غداء مع أمي'], ['someday'], [undefined]])('%s → no day', (words) => {
    expect(resolveDay(words as string | undefined, T)).toBeNull();
  });
});

describe('isPureNoise', () => {
  it.each([['Can you hear me?'], ['Testing, testing, 1 2 3'], ['Hello? Is this working?'], ['Beni duyuyor musun'], ['هل تسمعني'], ['um okay']])(
    '%s is noise', (t) => expect(isPureNoise(t)).toBe(true));
  it.each([['call mom'], ['Hello, call mom tomorrow'], ['test the car brakes'], ['annemi ara'], ['اتصل بأمي']])(
    '%s is not noise', (t) => expect(isPureNoise(t)).toBe(false));
});

describe('parseInbox', () => {
  it('reads fenced JSON, prose-wrapped JSON and a bare array', () => {
    const item = { kind: 'task', title: 'Call mom' };
    expect(parseInbox('```json\n{"items":[{"kind":"task","title":"Call mom"}]}\n```')).toMatchObject([item]);
    expect(parseInbox('Sure! {"items":[{"kind":"task","title":"Call mom"}]} Done.')).toMatchObject([item]);
    expect(parseInbox('[{"kind":"task","title":"Call mom"}]')).toMatchObject([item]);
  });
  it('[] for an empty list, null for anything unusable', () => {
    expect(parseInbox('{"items":[]}')).toEqual([]);
    expect(parseInbox('I could not understand')).toBeNull();
    expect(parseInbox('{"items":[{"kind":"reminder","title":"x"}]}')).toBeNull();
    expect(parseInbox('{"kind":"task"}')).toBeNull();
    expect(parseInbox(null)).toBeNull();
  });
});

describe('rowsFromReply', () => {
  const ctx = { ownerId: 'owner', today: '2026-12-12', idBase: 'abc', rawText: 'tomorrow call mom, and idea: a Ramadan mode for Nidham' };

  it('splits a dictation into a dated task and an idea', () => {
    const reply = JSON.stringify({ items: [
      { kind: 'task', title: 'Call mom', area: 'personal', category: 'task', urgency: 'soon', energy: 'light', estimateMin: 10, timeContext: 'tomorrow' },
      { kind: 'idea', title: 'Ramadan mode for Nidham', area: 'self-dev' },
    ] });
    const rows = rowsFromReply(reply, ctx)!;
    expect(rows).toEqual([
      { user_id: 'owner', id: 'cap_abc_0', title: 'Call mom', category: 'task', area: 'personal', prayer_window: 'anytime', sort_time: '10:00', urgency: 'soon', energy: 'light', status: 'pending', in_feed: false, time_context: 'tomorrow', day: '2026-12-13', estimate_min: 10, estimate_source: 'agent' },
      { user_id: 'owner', id: 'idea_abc_1', title: 'Ramadan mode for Nidham', category: 'idea', area: 'self-dev', prayer_window: 'anytime', sort_time: '10:00', urgency: 'someday', energy: 'light', status: 'pending', in_feed: false },
    ]);
    expect(savedSummary(rows)).toBe('1 task, 1 idea');
  });

  it('a goal becomes a bare project shell; "today" puts a task on today', () => {
    const rows = rowsFromReply(JSON.stringify({ items: [
      { kind: 'goal', title: 'Launch my AI business', area: 'self-dev' },
      { kind: 'task', title: 'Buy milk', category: 'errand', area: 'errand', timeContext: 'today' },
      { kind: 'task', title: 'Pay the bill', area: 'admin', urgency: 'today' },
    ] }), { ...ctx, rawText: 'x' })!;
    expect(rows[0]).toMatchObject({ id: 'proj_abc_0', category: 'project', area: 'project', title: 'Launch my AI business' });
    expect(rows[0]).not.toHaveProperty('day');
    expect(rows[1]).toMatchObject({ category: 'errand', day: '2026-12-12', urgency: 'today' });
    expect(rows[2]).toMatchObject({ day: '2026-12-12', urgency: 'today' });
    expect(savedSummary(rows)).toBe('2 tasks, 1 goal');
  });

  it('a lone task with no timeContext still gets the day said in the dictation', () => {
    const rows = rowsFromReply('{"items":[{"kind":"task","title":"Annemi ara"}]}', { ...ctx, rawText: 'yarın annemi ara' })!;
    expect(rows[0]).toMatchObject({ id: 'cap_abc', day: '2026-12-13', urgency: 'soon' });
  });

  it('nothing found in real words → the raw words saved as one idea', () => {
    const rows = rowsFromReply('{"items":[]}', ctx)!;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ category: 'idea', title: ctx.rawText });
  });

  it('an unusable reply → null (the caller falls back to the keyword rules)', () => {
    expect(rowsFromReply('oops', ctx)).toBeNull();
    expect(rowsFromReply(null, ctx)).toBeNull();
  });

  it('bad enum values fall back to safe defaults the database accepts', () => {
    const rows = rowsFromReply('{"items":[{"kind":"task","title":"X","area":"project","urgency":"asap","energy":"high","estimateMin":0}]}', ctx)!;
    expect(rows[0]).toMatchObject({ area: 'personal', urgency: 'soon', energy: 'light' });
    expect(rows[0]).not.toHaveProperty('estimate_min');
  });
});

/* ----------------------------------------------------------- whole handler --- */

type Handler = (req: Request) => Promise<Response>;
const TOKEN = 'test-token-0123456789-abcdef'; // a test value, not the real secret
const BASE_ENV = { CAPTURE_TOKEN: TOKEN, SUPABASE_URL: 'http://db.test', SUPABASE_SERVICE_ROLE_KEY: 'test' };

/** Load a function source with a fake Deno, a fake Supabase client and a fake fetch. */
function load(file: string, env: Record<string, string>, fetchImpl: (...a: unknown[]) => Promise<unknown> = () => Promise.reject(new Error('no network'))) {
  const js = ts.transpileModule(fs.readFileSync(path.join(FN_DIR, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const inserts: unknown[] = [];
  let handler: Handler | undefined;
  const fakeDeno = { env: { get: (k: string) => env[k] }, serve: (h: Handler) => { handler = h; } };
  const fakeRequire = (m: string) => {
    if (m.startsWith('jsr:')) return {};
    if (m.startsWith('npm:@supabase/supabase-js')) {
      return { createClient: () => ({ from: () => ({ insert: async (r: unknown) => { inserts.push(r); return { error: null }; } }) }) };
    }
    if (m === './brain.ts') return brain;
    if (m === './vocab.json') return { default: VOCAB };
    throw new Error(`unexpected import ${m}`);
  };
  new Function('require', 'exports', 'Deno', 'fetch', js)(fakeRequire, {}, fakeDeno, fetchImpl);
  return { handler: handler as Handler, inserts };
}

const post = (body: string, token: string | null = TOKEN, method = 'POST') =>
  new Request('http://fn.test/capture', { method, body: method === 'POST' ? body : undefined, headers: token ? { 'x-capture-token': token } : {} });

async function run(h: Handler, req: Request) {
  const res = await h(req);
  return { status: res.status, body: await res.json() };
}

describe('handler without AI secrets = v2, byte for byte', () => {
  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(1797054273285));
  afterEach(() => jest.restoreAllMocks());

  const cases: Array<[string, () => Request]> = [
    ['JSON body', () => post(JSON.stringify({ text: 'Call mom today' }))],
    ['plain text, extra spaces', () => post('buy   groceries\n tonight')],
    ['mic check (v2 saves it)', () => post(JSON.stringify({ text: 'Can you hear me?' }))],
    ['spiritual', () => post(JSON.stringify({ text: 'read Quran after fajr' }))],
    ['Arabic', () => post(JSON.stringify({ text: 'اتصل بأمي اليوم' }))],
    ['Turkish', () => post(JSON.stringify({ text: 'bugün faturayı öde' }))],
    ['tomorrow is ignored in v2', () => post(JSON.stringify({ text: 'tomorrow call mom, and idea: a Ramadan mode for Nidham' }))],
    ['over 2000 chars is cut', () => post('pay the bill '.repeat(300))],
    ['empty', () => post(JSON.stringify({ text: '   ' }))],
    ['GET', () => post('', TOKEN, 'GET')],
    ['wrong token', () => post('hi', 'wrong-token-0123456789-xx')],
    ['no token', () => post('hi', null)],
    ['too long', () => post('x'.repeat(20_001))],
  ];

  it.each(cases)('%s', async (_name, make) => {
    const v2 = load('v2-baseline.ts.txt', BASE_ENV);
    const now = load('index.ts', BASE_ENV);
    expect(await run(now.handler, make())).toEqual(await run(v2.handler, make()));
    expect(now.inserts).toEqual(v2.inserts);
  });

  it('a half-set AI config (no key) still behaves like v2', async () => {
    const v2 = load('v2-baseline.ts.txt', BASE_ENV);
    const now = load('index.ts', { ...BASE_ENV, AI_BASE_URL: 'https://ai.test/v1', AI_MODEL: 'm' });
    const make = () => post(JSON.stringify({ text: 'Call mom today' }));
    expect(await run(now.handler, make())).toEqual(await run(v2.handler, make()));
    expect(now.inserts).toEqual(v2.inserts);
  });
});

describe('handler with AI secrets', () => {
  const AI_ENV = { ...BASE_ENV, AI_BASE_URL: 'https://ai.test/v1/', AI_MODEL: 'test-model', AI_API_KEY: 'test-key' };
  const reply = (content: string, status = 200) => () =>
    Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status }));

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2026-12-12T18:00:00Z')); // 21:00 in Madinah
  });
  afterEach(() => jest.useRealTimers());

  it('saves what the model found and says so', async () => {
    const fetchMock = jest.fn(reply(JSON.stringify({ items: [
      { kind: 'task', title: 'Call mom', area: 'personal', timeContext: 'tomorrow' },
      { kind: 'idea', title: 'Ramadan mode for Nidham' },
    ] })));
    const { handler, inserts } = load('index.ts', AI_ENV, fetchMock);
    const out = await run(handler, post(JSON.stringify({ text: 'tomorrow call mom, and idea: a Ramadan mode for Nidham' })));
    expect(out.body).toMatchObject({ ok: true, saved: '1 task, 1 idea', titles: ['Call mom', 'Ramadan mode for Nidham'] });
    expect((inserts[0] as Array<Record<string, unknown>>)[0]).toMatchObject({ day: '2026-12-13', user_id: brain.OWNER_FALLBACK });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe('https://ai.test/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(JSON.parse(init.body).messages[0].content).toBe(CAPTURE_INBOX_PROMPT);
  });

  it('the owner comes from CAPTURE_OWNER_ID when set', async () => {
    const { handler, inserts } = load('index.ts', { ...AI_ENV, CAPTURE_OWNER_ID: 'other-owner' }, reply('{"items":[{"kind":"task","title":"X"}]}'));
    await run(handler, post('x'));
    expect(inserts[0]).toMatchObject({ user_id: 'other-owner' });
  });

  it('a mic check saves nothing and never calls the model', async () => {
    const fetchMock = jest.fn(reply('{"items":[]}'));
    const { handler, inserts } = load('index.ts', AI_ENV, fetchMock);
    const out = await run(handler, post(JSON.stringify({ text: 'Can you hear me? Testing 1 2 3' })));
    expect(out).toEqual({ status: 200, body: { ok: true, ids: [], saved: 'Nothing saved (mic check)' } });
    expect(inserts).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const v2Row = async (text: string) => {
    const v2 = load('v2-baseline.ts.txt', BASE_ENV);
    await run(v2.handler, post(JSON.stringify({ text })));
    return v2.inserts[0];
  };

  it.each([
    ['network error', () => Promise.reject(new Error('down'))],
    ['HTTP 500', reply('{}', 500)],
    ['not JSON', reply('Sorry, I cannot help with that.')],
  ])('%s → falls back to the v2 keyword row', async (_name, f) => {
    const text = 'Call mom today';
    const { handler, inserts } = load('index.ts', AI_ENV, f);
    const out = await run(handler, post(JSON.stringify({ text })));
    expect(out.body.saved).toBe(`Saved to Nidham: ${text}`);
    expect(inserts).toEqual([await v2Row(text)]);
  });

  it('a model slower than 8 s → falls back to the v2 keyword row', async () => {
    const expected = await v2Row('Call mom today'); // before the clock moves: same id
    let called!: () => void;
    const fetchCalled = new Promise<void>((r) => { called = r; });
    const hang = (_url: unknown, init: unknown) => new Promise((_res, rej) => {
      (init as { signal: AbortSignal }).signal.addEventListener('abort', () => rej(new Error('aborted')));
      called();
    });
    const { handler, inserts } = load('index.ts', AI_ENV, hang);
    const pending = run(handler, post(JSON.stringify({ text: 'Call mom today' })));
    await fetchCalled; // the token hash is real async work; the 8 s timer starts after it
    await jest.advanceTimersByTimeAsync(7_999);
    expect(inserts).toEqual([]); // still waiting at 7.999 s
    await jest.advanceTimersByTimeAsync(1);
    expect((await pending).status).toBe(200);
    expect(inserts).toEqual([expected]);
  });
});

/* ------------------------------------- text requests = v3, side by side --- */

describe('text requests with AI secrets = v3, side by side', () => {
  const AI_ENV = { ...BASE_ENV, AI_BASE_URL: 'https://ai.test/v1/', AI_MODEL: 'test-model', AI_API_KEY: 'test-key' };
  const reply = (content: string, status = 200) => () =>
    Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status }));
  const found = JSON.stringify({ items: [
    { kind: 'task', title: 'Call mom', area: 'personal', timeContext: 'tomorrow' },
    { kind: 'idea', title: 'Ramadan mode for Nidham' },
  ] });

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2026-12-12T18:00:00Z'));
  });
  afterEach(() => jest.useRealTimers());

  const cases: Array<[string, () => Request, () => Promise<unknown>]> = [
    ['model splits the note', () => post(JSON.stringify({ text: 'tomorrow call mom, and idea: a Ramadan mode for Nidham' })), reply(found)],
    ['plain text body', () => post('buy   groceries\n tonight'), reply('{"items":[{"kind":"task","title":"Buy groceries","category":"errand"}]}')],
    ['mic check', () => post(JSON.stringify({ text: 'Can you hear me? Testing 1 2 3' })), reply('{"items":[]}')],
    ['model finds nothing', () => post(JSON.stringify({ text: 'Ramadan mode' })), reply('{"items":[]}')],
    ['model HTTP 500', () => post(JSON.stringify({ text: 'Call mom today' })), reply('{}', 500)],
    ['model network error', () => post(JSON.stringify({ text: 'Call mom today' })), () => Promise.reject(new Error('down'))],
    ['empty', () => post(JSON.stringify({ text: '   ' })), reply(found)],
    ['too long', () => post('x'.repeat(20_001)), reply(found)],
    ['GET', () => post('', TOKEN, 'GET'), reply(found)],
    ['wrong token', () => post('hi', 'wrong-token-0123456789-xx'), reply(found)],
  ];

  it.each(cases)('%s', async (_name, make, f) => {
    const v3 = load('v3-baseline.ts.txt', AI_ENV, jest.fn(f));
    const nowFetch = jest.fn(f);
    const now = load('index.ts', AI_ENV, nowFetch);
    expect(await run(now.handler, make())).toEqual(await run(v3.handler, make()));
    expect(now.inserts).toEqual(v3.inserts);
    for (const [url] of nowFetch.mock.calls as unknown as Array<[string]>) expect(url).not.toContain('/audio/');
  });
});

/* ------------------------------------------------------------- audio path --- */

describe('audio clip upload', () => {
  const AI_ENV = { ...BASE_ENV, AI_BASE_URL: 'https://ai.test/v1/', AI_MODEL: 'test-model', AI_API_KEY: 'test-key' };
  const clip = (bytes = 1000, token: string | null = TOKEN) => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)], { type: 'audio/x-m4a' }), 'Recording.m4a');
    return new Request('http://fn.test/capture', { method: 'POST', body: form, headers: token ? { 'x-capture-token': token } : {} });
  };
  /** Groq: the transcription endpoint answers `stt`, the chat endpoint answers `chat`. */
  const provider = (stt: () => Promise<unknown>, chat = '{"items":[{"kind":"task","title":"Call mom","timeContext":"after Maghrib"}]}') =>
    jest.fn((url: unknown) => String(url).endsWith('/audio/transcriptions')
      ? stt()
      : Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: chat } }] }))));
  const heard = (text: string) => () => Promise.resolve(new Response(JSON.stringify({ text })));

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2026-12-12T18:00:00Z'));
  });
  afterEach(() => jest.useRealTimers());

  it('transcribes, files the words like a typed note, and says what it heard', async () => {
    const fetchMock = provider(heard(' Call mom after Maghrib. '));
    const { handler, inserts } = load('index.ts', AI_ENV, fetchMock);
    const out = await run(handler, clip());
    expect(out).toEqual({ status: 200, body: { ok: true, ids: ['cap_' + Date.now().toString(36)], saved: '1 task', titles: ['Call mom'], heard: 'Call mom after Maghrib.' } });
    expect(inserts).toHaveLength(1);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: FormData }];
    expect(url).toBe('https://ai.test/v1/audio/transcriptions');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(init.body.get('model')).toBe('whisper-large-v3-turbo');
    expect(init.body.get('prompt')).toBe(brain.sttPrompt(VOCAB));
    expect(init.body.get('language')).toBeNull();
    expect((init.body.get('file') as File).name).toBe('Recording.m4a');
    const chatBody = JSON.parse((fetchMock.mock.calls[1] as unknown as [string, { body: string }])[1].body);
    expect(JSON.parse(chatBody.messages[1].content).capture).toBe('Call mom after Maghrib.');
  });

  it('the model comes from STT_MODEL when set', async () => {
    const fetchMock = provider(heard('call mom'));
    const { handler } = load('index.ts', { ...AI_ENV, STT_MODEL: 'whisper-large-v3' }, fetchMock);
    await run(handler, clip());
    expect((fetchMock.mock.calls[0] as unknown as [string, { body: FormData }])[1].body.get('model')).toBe('whisper-large-v3');
  });

  it('over 10 MB → 413, nothing sent anywhere', async () => {
    const fetchMock = provider(heard('x'));
    const { handler, inserts } = load('index.ts', AI_ENV, fetchMock);
    expect(await run(handler, clip(10 * 1024 * 1024 + 1))).toEqual({ status: 413, body: { ok: false, error: 'audio over 10 MB' } });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(inserts).toEqual([]);
  });

  it.each([
    ['HTTP 500', () => Promise.resolve(new Response('{"error":"x"}', { status: 500 }))],
    ['network error', () => Promise.reject(new Error('down'))],
    ['no AI key', null],
  ])('transcription fails (%s) → 502, nothing saved', async (_name, stt) => {
    const env = stt ? AI_ENV : { ...BASE_ENV, AI_BASE_URL: 'https://ai.test/v1' };
    const fetchMock = provider(stt ?? heard('x'));
    const { handler, inserts } = load('index.ts', env, fetchMock);
    expect(await run(handler, clip())).toEqual({ status: 502, body: { ok: false, error: 'could not transcribe' } });
    expect(inserts).toEqual([]);
  });

  it('a transcription slower than 10 s → 502, nothing saved', async () => {
    let called!: () => void;
    const fetchCalled = new Promise<void>((r) => { called = r; });
    const hang = jest.fn((_url: unknown, init: unknown) => new Promise((_res, rej) => {
      (init as { signal: AbortSignal }).signal.addEventListener('abort', () => rej(new Error('aborted')));
      called();
    }));
    const { handler, inserts } = load('index.ts', AI_ENV, hang);
    const pending = run(handler, clip());
    await fetchCalled;
    await jest.advanceTimersByTimeAsync(9_999);
    await jest.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({ status: 502, body: { ok: false, error: 'could not transcribe' } });
    expect(hang).toHaveBeenCalledTimes(1);
    expect(inserts).toEqual([]);
  });

  it('silence (empty transcript) saves nothing', async () => {
    const { handler, inserts } = load('index.ts', AI_ENV, provider(heard('  ')));
    expect(await run(handler, clip())).toEqual({ status: 400, body: { ok: false, error: 'empty note', heard: '' } });
    expect(inserts).toEqual([]);
  });

  it('a mic check saves nothing and still says what it heard', async () => {
    const { handler, inserts } = load('index.ts', AI_ENV, provider(heard('Testing, testing.')));
    expect(await run(handler, clip())).toEqual({ status: 200, body: { ok: true, ids: [], saved: 'Nothing saved (mic check)', heard: 'Testing, testing.' } });
    expect(inserts).toEqual([]);
  });

  it('a form with no file → 400; no token → 401', async () => {
    const { handler } = load('index.ts', AI_ENV, provider(heard('x')));
    const form = new FormData();
    form.append('file', 'not a file');
    const req = new Request('http://fn.test/capture', { method: 'POST', body: form, headers: { 'x-capture-token': TOKEN } });
    expect(await run(handler, req)).toEqual({ status: 400, body: { ok: false, error: 'no audio file' } });
    expect((await run(handler, clip(1000, null))).status).toBe(401);
  });
});
