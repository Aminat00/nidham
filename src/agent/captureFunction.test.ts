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

describe('prompt drift', () => {
  it("the function's prompt is the app's CAPTURE_INBOX_PROMPT, word for word", () => {
    // If this fails: paste the app's resolved CAPTURE_INBOX_PROMPT into brain.ts INBOX_PROMPT.
    expect(brain.INBOX_PROMPT).toBe(CAPTURE_INBOX_PROMPT);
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
