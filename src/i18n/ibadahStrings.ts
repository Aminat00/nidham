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
  quranTitle: ['Daily Qurʾān', 'Günlük Kur’an', 'القرآن اليومي'],
  quranHint: ['recited sūrahs', 'okunan sûreler', 'السور المقروءة'],
  quranLabel: ['QURʾĀN', 'KUR’AN', 'قرآن'],
  awradLabel: ['AWRĀD', 'EVRÂD', 'أوراد'],
  history: ['Consistency', 'Süreklilik', 'الاستمرارية'],
  historyHint: ['tap a day', 'bir güne dokun', 'اضغط على يوم'],
  historyEmpty: ['No readings logged yet.', 'Henüz okuma kaydı yok.', 'لا قراءات مسجّلة بعد.'],
  // consistency card
  unbroken: ['days unbroken', 'gün üst üste', 'يوماً بلا انقطاع'],
  best: ['best', 'en iyi', 'الأفضل'],
  kept: ['kept', 'tutuldu', 'محفوظ'],
  fiveWeeks: ['5 weeks ago', '5 hafta önce', 'قبل ٥ أسابيع'],
  nothingLogged: ['nothing logged', 'kayıt yok', 'لا شيء مسجّل'],
  viewChain: ['Chain', 'Zincir', 'السلسلة'],
  viewBars: ['Pages', 'Sayfa', 'الصفحات'],
  viewHeat: ['Heat', 'Isı', 'الحرارة'],
  kulliyatPages: ['Risale-i Nur pages', 'Risale-i Nur sayfası', 'صفحة من رسائل النور'],
  allStreams: ['all streams', 'tüm türler', 'مجموع الكل'],
  perDay: ['a day', 'günde', 'يومياً'],
  daysWord: ['days', 'gün', 'أيام'],
  finishIn: ['Risale-i Nur in ~', 'Risale-i Nur ~', 'رسائل النور في ~'],
  gRisale: ['Risale-i Nur', 'Risale-i Nur', 'رسائل النور'],
  gQuran: ['Qurʾān', 'Kur’an', 'القرآن'],
  gOther: ['Ḥizb', 'Hizb', 'الحزب'],
  corpus: ['KÜLLİYAT', 'KÜLLİYAT', 'الكليات'],
  showBooks: ['See all {n} books in the plan', 'Plandaki {n} kitabı gör', 'اعرض كتب الخطة الـ{n}'],
  hideBooks: ['Hide the book list', 'Kitap listesini gizle', 'إخفاء قائمة الكتب'],
  booksDone: ['finished', 'bitti', 'خُتم'],
  logBtn: ['Log page', 'Sayfayı kaydet', 'سجّل الصفحة'],
  logParts: ['Log parts', 'Bölüm kaydet', 'سجّل الأجزاء'],
  startTimer: ['Start timer', 'Zamanlayıcıyı başlat', 'ابدأ المؤقت'],
  doneBtn: ['Done', 'Bitti', 'تم'],
  notFinished: ['Not finished', 'Bitmedi', 'لم يكتمل'],
  partsRead: ['Parts read', 'Okunan bölüm', 'الأجزاء المقروءة'],
  estimateMin: ['estimate {n} min', 'tahmini {n} dk', 'تقدير {n} د'],
  minToday: ['{n} min today', 'bugün {n} dk', '{n} د اليوم'],
  minLogged: ['{n} min logged', '{n} dk kaydedildi', '{n} د مسجّلة'],
  loggedBtn: ['Logged today', 'Bugün kaydedildi', 'سُجّل اليوم'],
  left: ['left', 'kaldı', 'متبقٍ'],
  pp: ['pp', 'sf', 'ص'],
  read: ['read', 'okundu', 'مقروء'],
  winMorning: ['MORNING', 'SABAH', 'الصباح'],
  winFajr: ['AFTER FAJR', 'SABAHTAN SONRA', 'بعد الفجر'],
  winAsr: ['AFTER ʿASR', 'İKİNDİDEN SONRA', 'بعد العصر'],
  winMaghrib: ['AFTER MAGHRIB', 'AKŞAMDAN SONRA', 'بعد المغرب'],
  winIsha: ['AFTER ʿISHĀʾ', 'YATSIDAN SONRA', 'بعد العشاء'],
  winSleep: ['BEFORE SLEEP', 'YATMADAN ÖNCE', 'قبل النوم'],
  winEvening: ['EVENING', 'AKŞAM', 'المساء'],
  winTahajjud: ['TAHAJJUD', 'TEHECCÜD', 'التهجد'],
  partsDay: ['{n} parts a day', 'günde {n} bölüm', '{n} جزءاً يومياً'],
  resetsDaily: ['starts again each day', 'her gün baştan başlar', 'تبدأ من جديد كل يوم'],
  partsAim: ['+{n} after each prayer', 'her namazdan sonra +{n}', '+{n} بعد كل صلاة'],
  inHizb: ['Hizb p.', 'Hizb s.', 'الحزب ص'],
  inMushaf: ['Mushaf p.', 'Mushaf s.', 'المصحف ص'],
  roundDay: ['Day {d} of 7', '{d}. gün / 7', 'اليوم {d} من ٧'],
  todayPages: ['today p. {a} → p. {b}', 'bugün s. {a} → s. {b}', 'اليوم ص {a} ← ص {b}'],
  openPace: ['Open pace — log what you read', 'Serbest tempo — okuduğunu yaz', 'بلا هدف — سجّل ما قرأت'],
  perDayAim: ['+{n} pp a day', 'günde +{n} sf', '+{n} ص يومياً'],
  bookOf: ['book {n} of {t}', '{n}. kitap / {t}', 'الكتاب {n} من {t}'],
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
  // Risale today + reading timer
  rToday: ['Risale-i Nur today', 'Bugün Risale-i Nur', 'رسائل النور اليوم'],
  startReading: ['Start reading', 'Okumaya başla', 'ابدأ القراءة'],
  readingFor: ['Reading · {m} min', 'Okunuyor · {m} dk', 'قراءة · {m} د'],
  stop: ['Stop', 'Bitir', 'إيقاف'],
  discard: ['Discard timer', 'Süreyi sil', 'احذف المؤقّت'],
  pagesRead: ['Pages read', 'Okunan sayfa', 'الصفحات المقروءة'],
  save: ['Save', 'Kaydet', 'حفظ'],
  back: ['Back', 'Geri', 'رجوع'],
  pageShort: ['p. {n}', 's. {n}', 'ص {n}'],
  paceLine: ['{mpp} min a page · {left} pages left ≈ {dur} min', 'sayfa başı {mpp} dk · {left} sayfa kaldı ≈ {dur} dk', '{mpp} د للصفحة · بقي {left} صفحة ≈ {dur} د'],
  paceDone: ["Today's {n} pages read", 'Bugünün {n} sayfası okundu', 'قُرئت صفحات اليوم الـ{n}'],
  paceUnknown: ['{left} pages left · minutes a page shows after the first timed reading', '{left} sayfa kaldı · sayfa başı süre ilk zamanlı okumadan sonra çıkar', 'بقي {left} صفحة · تظهر الدقائق لكل صفحة بعد أول قراءة موقّتة'],
  logPages: ['Log pages', 'Sayfa yaz', 'سجّل الصفحات'],
  changePos: ['Change position', 'Konumu değiştir', 'غيّر الموضع'],
  pageWord: ['Page', 'Sayfa', 'الصفحة'],
  setPos: ['Set', 'Ayarla', 'تعيين'],
  cancel: ['Cancel', 'Vazgeç', 'إلغاء'],
  captureThought: ['Capture a thought', 'Aklına geleni yaz', 'دوّن خاطرة'],
  thoughtHint: ['A thought, for later', 'Sonraya bir düşünce', 'خاطرة لوقت لاحق'],
  thoughtsSaved: ['{n} saved to Tasks', '{n} tanesi Görevlere kaydedildi', 'حُفظ {n} في المهام'],
  // practice names
  risale: ['Risale-i Nur', 'Risale-i Nur', 'رسائل النور'],
  khatm: ['Qurʾān khatm', 'Kur’an hatmi', 'ختمة القرآن'],
  hizb: ['Hizb al-Ḥaqāʾiq', 'Hizb-ül Hakaik', 'حزب الحقائق'],
  baqarah: ['Sūrat al-Baqarah', 'Bakara Sûresi', 'سورة البقرة'],
  fath: ['Sūrat al-Fatḥ', 'Fetih Sûresi', 'سورة الفتح'],
  yasin: ['Sūrat Yāsīn', 'Yâsîn Sûresi', 'سورة يس'],
  mulk: ['Sūrat al-Mulk', 'Mülk Sûresi', 'سورة الملك'],
  waqiah: ['Sūrat al-Wāqiʿah', 'Vâkıa Sûresi', 'سورة الواقعة'],
  dalail: ['Dalāʾil an-Nūr', 'Delâil-i Nur', 'دلائل النور'],
  jawshan: ['Jawshan al-Kabīr', 'Cevşen-ül Kebîr', 'الجوشن الكبير'],
  hizbRound: ['Hizb al-Ḥaqāʾiq', 'Hizbü’l-Hakaik', 'حزب الحقائق'],
  tahajjudDua: ['Tahajjud duʿāʾ', 'Teheccüd duası', 'دعاء التهجد'],
  // short labels for the history chips
  fathShort: ['al-Fatḥ', 'Fetih', 'الفتح'],
  yasinShort: ['Yāsīn', 'Yâsîn', 'يس'],
  mulkShort: ['al-Mulk', 'Mülk', 'الملك'],
  waqiahShort: ['al-Wāqiʿah', 'Vâkıa', 'الواقعة'],
  dalailShort: ['Dalāʾil', 'Delâil', 'دلائل'],
  jawshanShort: ['Jawshan', 'Cevşen', 'جوشن'],
  // Say it, Nidham logs it
  minN: ['{n} min', '{n} dk', '{n} د'],
  logUndone: ['Undone', 'Geri alındı', 'تم التراجع'],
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
