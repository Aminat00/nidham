import { runCaptureAgent, isCaptureAgentConfigured } from './runCaptureAgent';
import type { CapturePayload } from './captureContract';

const ctx = {
  now: '2026-07-21T13:00:00+03:00', lang: 'en' as const,
  prayerTimes: { fajr: '03:51', dhuhr: '13:15', asr: '17:13', maghrib: '20:39', isha: '22:21' },
  existingItems: [],
};
const p = (capture: string): CapturePayload => ({ capture, context: ctx });

describe('runCaptureAgent (unconfigured → local fallback)', () => {
  it('reports not configured with no URL/KEY set', () => {
    expect(isCaptureAgentConfigured()).toBe(false);
  });
  it('classifies a plain capture as a task with a title', async () => {
    const r = await runCaptureAgent(p('call mom'));
    expect(r.kind).toBe('task');
    if (r.kind === 'task') {
      expect(r.task.title.length).toBeGreaterThan(0);
      expect(r.task.scheduleToday).toBe(false);
    }
  });
  it('flags an explicit "today" capture as scheduleToday', async () => {
    const r = await runCaptureAgent(p('call the bank today'));
    expect(r.kind === 'task' && r.task.scheduleToday).toBe(true);
  });
  it('routes a project-sized goal to the Project agent', async () => {
    const r = await runCaptureAgent(p('start a business'));
    expect(r.kind).toBe('route');
    if (r.kind === 'route') expect(r.to).toBe('project');
  });
});

describe('log sentences (item 6a)', () => {
  it('turns a log sentence into entries: pages, ticks, parts, minutes', async () => {
    const r = await runCaptureAgent(p('Risale 30 pages in 25 minutes, Yasin done, Cevşen 40'));
    expect(r).toEqual({ kind: 'log', entries: [
      { key: 'risale', amount: 30, minutes: 25 },
      { key: 'yasin' },
      { key: 'jawshan', amount: 40 },
    ] });
  });
  it('reads her Turkish and Arabic names', async () => {
    expect(await runCaptureAgent(p("Kur'an 10 sayfa 20 dk ve Mülk okudum, Hizbü'l-Hakaik bitti"))).toEqual({ kind: 'log', entries: [
      { key: 'khatm', amount: 10, minutes: 20 }, { key: 'mulk' }, { key: 'hizbRound' },
    ] });
    expect(await runCaptureAgent(p('قرأت يس، الواقعة تم، دعاء التهجد تم، الجوشن ٢٠'))).toEqual({ kind: 'log', entries: [
      { key: 'yasin' }, { key: 'waqiah' }, { key: 'tahajjudDua' }, { key: 'jawshan', amount: 20 },
    ] });
    expect(await runCaptureAgent(p('Delâil-i Nur done, Vâkıa done, teheccüd duası 1.5 hours'))).toEqual({ kind: 'log', entries: [
      { key: 'dalail' }, { key: 'waqiah' }, { key: 'tahajjudDua', minutes: 90 },
    ] });
  });
  it('a reading said done with no number means the rest of today', async () => {
    expect(await runCaptureAgent(p('Cevşen done'))).toEqual({ kind: 'log', entries: [{ key: 'jawshan' }] });
  });
  it('a task sentence still becomes a task, even when it names a wird', async () => {
    for (const s of ['buy a bag tomorrow', 'buy a new Risale book', 'read Yasin tonight', 'Yasin']) {
      const r = await runCaptureAgent(p(s));
      expect(r.kind).toBe('task');
    }
  });
});

describe('normalize: the AI log result is checked, never trusted', () => {
  it('drops unknown keys and bad numbers, keeps the rest', () => {
    const { normalize } = require('./runCaptureAgent');
    expect(normalize({ output: JSON.stringify({ kind: 'log', entries: [
      { key: 'risale', amount: '30', minutes: 25 },
      { key: 'fatiha' },                        // not one of hers
      { key: 'khatm', amount: -5 },             // bad number: the reading is not logged
      { key: 'jawshan', amount: 400 },          // more parts than Cevşen has
      { key: 'yasin', amount: 7, minutes: 'x' }, // a tick has no amount; bad minutes dropped
      { key: 'mulk', minutes: 9999 },
      'garbage',
    ] }) })).toEqual({ kind: 'log', entries: [
      { key: 'risale', amount: 30, minutes: 25 }, { key: 'yasin' }, { key: 'mulk' },
    ] });
  });
  it('a log with nothing valid is not a log', () => {
    const { normalize } = require('./runCaptureAgent');
    expect(normalize({ kind: 'log', entries: [{ key: 'nope', amount: 3 }] })).toBeNull();
    expect(normalize({ kind: 'log', entries: 'risale 30' })).toBeNull();
  });
});

describe('webhook: the app sends its prompt and accepts a log', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; delete process.env.EXPO_PUBLIC_AGENT_URL; });
  it('posts the system prompt and returns the checked entries', async () => {
    process.env.EXPO_PUBLIC_AGENT_URL = 'https://n8n.test/webhook/nidham';
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ kind: 'log', entries: [{ key: 'waqiah' }, { key: 'risale', amount: 12 }] }) });
    global.fetch = fetchMock as unknown as typeof fetch;
    await jest.isolateModulesAsync(async () => {
      const mod = await import('./runCaptureAgent');
      const { CAPTURE_SYSTEM_PROMPT } = await import('./captureSystemPrompt');
      const r = await mod.runCaptureAgent(p('did vakia and about twelve pages of the risala'));
      expect(r).toEqual({ kind: 'log', entries: [{ key: 'waqiah' }, { key: 'risale', amount: 12 }] });
      expect(JSON.parse(fetchMock.mock.calls[0][1].body).system).toBe(CAPTURE_SYSTEM_PROMPT);
    });
  });
});
