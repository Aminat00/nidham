/**
 * Ibadah screen vocabulary. Kept out of the main `strings.ts` because it's a large,
 * self-contained set only this screen uses. `ib(lang, key)` resolves a triple. Practice
 * names (Risale, khatm, …) and the awrād live here too so the screen stays declarative.
 */

import type { Lang } from './strings';

type Triple = [en: string, tr: string, ar: string];

const T: Record<string, Triple> = {
  ibadah: ['Ibadah', 'İbadet', 'عبادة'],
  todayWord: ['today', 'bugün', 'اليوم'],
  readings: ['Readings', 'Okumalar', 'القراءات'],
  readingsHint: ['how many pages today', 'bugün kaç sayfa', 'كم صفحة اليوم'],
  awradTitle: ['Daily awrād', 'Günlük evrâd', 'الأوراد اليومية'],
  history: ['Log', 'Kayıt', 'السجل'],
  historyHint: ['newest first', 'en yeni önce', 'الأحدث أولاً'],
  historyEmpty: ['No readings logged yet.', 'Henüz okuma kaydı yok.', 'لا قراءات مسجّلة بعد.'],
  corpus: ['KÜLLİYAT', 'KÜLLİYAT', 'الكليات'],
  showBooks: ['15 books', '15 kitap', '١٥ كتاباً'],
  hideBooks: ['hide', 'gizle', 'إخفاء'],
  logBtn: ['Log page', 'Sayfayı kaydet', 'سجّل الصفحة'],
  loggedBtn: ['Logged today', 'Bugün kaydedildi', 'سُجّل اليوم'],
  left: ['left', 'kaldı', 'متبقٍ'],
  pp: ['pp', 'sf', 'ص'],
  read: ['read', 'okundu', 'مقروء'],
  winMorning: ['MORNING', 'SABAH', 'الصباح'],
  winFajr: ['AFTER FAJR', 'SABAHTAN SONRA', 'بعد الفجر'],
  winAsr: ['AFTER ʿASR', 'İKİNDİDEN SONRA', 'بعد العصر'],
  winMaghrib: ['AFTER MAGHRIB', 'AKŞAMDAN SONRA', 'بعد المغرب'],
  winIsha: ['AFTER ʿISHĀʾ', 'YATSIDAN SONRA', 'بعد العشاء'],
  openPace: ['Open pace — log what you read', 'Serbest tempo — okuduğunu yaz', 'بلا هدف — سجّل ما قرأت'],
  perDayAim: ['+{n} pp a day', 'günde +{n} sf', '+{n} ص يومياً'],
  bookOf: ['book {n} of 15', '{n}. kitap / 15', 'الكتاب {n} من ١٥'],
  lastBook: ['the last one', 'sonuncusu', 'الأخير'],
  juzOf: ['Juz {j} of 30', '{j}. cüz / 30', 'الجزء {j} من ٣٠'],
  khatmNo: ['khatm {n}', '{n}. hatim', 'الختمة {n}'],
  dayOf: ['Day {d} of 14', '{d}. gün / 14', 'اليوم {d} من ١٤'],
  ppTotal: ['{n} pp total', '{n} sf toplam', '{n} ص إجمالاً'],
  ppDay: ['{n} pp a day', 'günde {n} sf', '{n} ص يومياً'],
  cycleLine: ['Cycle {c} · day {d} of 14', '{c}. devre · {d}. gün / 14', 'الدورة {c} · اليوم {d} من ١٤'],
  resetsLine: ['resets each cycle', 'her devrede sıfırlanır', 'تُعاد كل دورة'],
  streak: ['day streak', 'günlük seri', 'يوم متتابع'],
  noStreak: ['not yet today', 'bugün henüz değil', 'ليس اليوم بعد'],
  // practice names
  risale: ['Risale-i Nur', 'Risale-i Nur', 'رسائل النور'],
  khatm: ['Qurʾān khatm', 'Kur’an hatmi', 'ختمة القرآن'],
  hizb: ['Hizb al-Ḥaqāʾiq', 'Hizb-ül Hakaik', 'حزب الحقائق'],
  baqarah: ['Sūrat al-Baqarah', 'Bakara Sûresi', 'سورة البقرة'],
  mulk: ['Sūrat al-Mulk', 'Mülk Sûresi', 'سورة الملك'],
  waqiah: ['Sūrat al-Wāqiʿah', 'Vâkıa Sûresi', 'سورة الواقعة'],
  dalail: ['Dalāʾil an-Nūr', 'Delâil-i Nur', 'دلائل النور'],
  jawshan: ['Jawshan al-Kabīr', 'Cevşen-ül Kebîr', 'الجوشن الكبير'],
  // short labels for the history chips
  mulkShort: ['al-Mulk', 'Mülk', 'الملك'],
  waqiahShort: ['al-Wāqiʿah', 'Vâkıa', 'الواقعة'],
  dalailShort: ['Dalāʾil', 'Delâil', 'دلائل'],
  jawshanShort: ['Jawshan', 'Cevşen', 'جوشن'],
};

const idx = (lang: Lang) => (lang === 'tr' ? 1 : lang === 'ar' ? 2 : 0);

export function ib(lang: Lang, key: string): string {
  const v = T[key];
  return v ? v[idx(lang)] : key;
}

/** ib() with {token} substitution. */
export function ibt(lang: Lang, key: string, vars: Record<string, string | number>): string {
  return ib(lang, key).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
