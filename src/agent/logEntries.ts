/**
 * Log sentences ("Risale 30 pages in 25 minutes, Yasin done, Cevşen 40"), on the app side:
 * - `toLogEntries` checks what the AI sent back. Nothing from it is trusted: unknown keys and
 *   bad numbers are dropped.
 * - `parseLogSentence` reads a plain log sentence without the AI, so logging still works when
 *   the webhook is down. It is strict on purpose: one unknown word and the capture stays a task.
 */
import { LOG_READINGS, LOG_TICKS, type LogEntry, type LogKey } from './captureContract';

const KEYS = new Set<string>([...LOG_READINGS, ...LOG_TICKS]);
const isReading = (k: LogKey) => (LOG_READINGS as readonly string[]).includes(k);
/** Most a single log can say per reading: the Qur'an has 604 pages, Cevşen 100 parts. */
const MAX_AMOUNT: Record<string, number> = { risale: 1000, khatm: 604, jawshan: 100 };
const MAX_MINUTES = 12 * 60;

/** A whole number in 1..max, from a number or a numeric string; otherwise undefined. */
function count(v: unknown, max: number): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(v) ? Number(v) : NaN;
  const r = Math.round(n);
  return Number.isFinite(n) && r >= 1 && r <= max ? r : undefined;
}

export function toLogEntries(raw: unknown): LogEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: LogEntry[] = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const { key, amount, minutes } = e as Record<string, unknown>;
    if (typeof key !== 'string' || !KEYS.has(key)) continue;
    const k = key as LogKey;
    const entry: LogEntry = { key: k };
    if (isReading(k) && amount != null) {
      const a = count(amount, MAX_AMOUNT[k]);
      if (a == null) continue; // a reading with a bad number is not logged at all
      entry.amount = a;
    }
    const m = minutes == null ? undefined : count(minutes, MAX_MINUTES);
    if (m != null) entry.minutes = m;
    out.push(entry);
  }
  return out;
}

/* ---------------------------------------------------------------- offline parser --- */

/** Lowercase, no accents or harakat, ı→i, Arabic-Indic digits → 0-9, no apostrophes. */
const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/['’‘ʼ`]/g, '').replace(/[-_]/g, ' ');

const ALIASES: Array<[string, LogKey]> = ([
  ['Risale-i Nur', 'risale'], ['Risale', 'risale'], ['Nur', 'risale'], ['رسائل النور', 'risale'], ['الرسائل', 'risale'],
  ['Kur’an', 'khatm'], ['Quran', 'khatm'], ['Koran', 'khatm'], ['khatm', 'khatm'], ['hatim', 'khatm'], ['mushaf', 'khatm'], ['القرآن', 'khatm'], ['قرآن', 'khatm'], ['ختمة', 'khatm'],
  ['Cevşen-ül Kebîr', 'jawshan'], ['Cevşen', 'jawshan'], ['Jawshan', 'jawshan'], ['Joshan', 'jawshan'], ['الجوشن', 'jawshan'], ['جوشن', 'jawshan'],
  ['Yâsîn', 'yasin'], ['Ya-Sin', 'yasin'], ['Yaseen', 'yasin'], ['يس', 'yasin'], ['ياسين', 'yasin'],
  ['Waqiah', 'waqiah'], ['Waqia', 'waqiah'], ['Vâkıa', 'waqiah'], ['الواقعة', 'waqiah'], ['الواقعه', 'waqiah'],
  ['Mülk', 'mulk'], ['Tebareke', 'mulk'], ['Tabarak', 'mulk'], ['الملك', 'mulk'], ['تبارك', 'mulk'],
  ['Delâil-i Nur', 'dalail'], ['Delâil', 'dalail'], ['Dalail', 'dalail'], ['دلائل النور', 'dalail'], ['دلائل', 'dalail'],
  ['teheccüd duası', 'tahajjudDua'], ['tahajjud dua', 'tahajjudDua'], ['دعاء التهجد', 'tahajjudDua'],
  ['Hizbü’l-Hakaik', 'hizbRound'], ['Hizb-ül Hakaik', 'hizbRound'], ['Hizb', 'hizbRound'], ['حزب الحقائق', 'hizbRound'], ['حزب', 'hizbRound'],
] as Array<[string, LogKey]>).map(([a, k]): [string, LogKey] => [fold(a), k]).sort((a, b) => b[0].length - a[0].length);

const words = (s: string) => new Set(fold(s).split(/\s+/));
/** Words that say it is done, so "Yasin done" is a log and a bare "Yasin" stays a task. */
const DONE = words('done finished did completed ✓ okudum okundu bitti bitirdim tamam tamamladım yaptım قرأت تم انتهيت');
const FILLER = words('i ive have read the of it also today and surah sura page pages p pp parts part times in for ' +
  'sayfa sayfayı bölüm kısım parça sure suresi ve de da bugün kez kere ' +
  'صفحة صفحات جزء أجزاء سورة في اليوم مرات');
const MINUTE = words('m min mins minute minutes dk dakika dakikada د دقيقة دقائق');
const HOUR = words('h hr hrs hour hours saat ساعة ساعات');

/** One clause → one entry, or null when anything in it is not understood. */
function parseClause(clause: string): { entry: LogEntry; said: boolean } | null {
  let rest = ` ${clause} `;
  const hit = ALIASES.find(([a]) => rest.includes(` ${a} `));
  if (!hit) return null;
  rest = rest.replace(` ${hit[0]} `, ' ');
  const tokens = rest.replace(/(\d)(\p{L})/gu, '$1 $2').replace(/(\p{L})(\d)/gu, '$1 $2').split(/\s+/).filter(Boolean);
  const entry: LogEntry = { key: hit[1] };
  let said = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (/^\d+([.,]\d+)?$/.test(t)) {
      const n = Number(t.replace(',', '.'));
      const unit = tokens[i + 1];
      if (unit && (MINUTE.has(unit) || HOUR.has(unit))) {
        if (entry.minutes != null) return null;
        entry.minutes = Math.round(HOUR.has(unit) ? n * 60 : n);
        i++;
      } else {
        if (entry.amount != null) return null; // two counts for one thing: not sure which
        entry.amount = n;
      }
      said = true;
    } else if (DONE.has(t)) said = true;
    else if (!FILLER.has(t)) return null;
  }
  return { entry, said };
}

/** Entries for a sentence that is only a log, or null so the capture is handled as today. */
export function parseLogSentence(text: string): LogEntry[] | null {
  const clauses = fold(text).split(/[,;،\n+&]|\.(?!\d)|\s(?:and|then|ve|sonra|و|ثم)\s/).map((c) => c.trim()).filter(Boolean);
  if (!clauses.length) return null;
  const parsed = clauses.map(parseClause);
  if (parsed.some((p) => !p) || !parsed.some((p) => p!.said)) return null;
  const entries = toLogEntries(parsed.map((p) => p!.entry));
  return entries.length === parsed.length ? entries : null;
}
