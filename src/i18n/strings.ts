/**
 * Trilingual copy for Nidham — English, Turkish, Arabic (RTL). Strings are taken
 * verbatim from the Claude Design source (Nidham.dc.html). `lang` drives both these
 * UI strings and the agent's generated text (summary + step titles).
 */

export type Lang = 'en' | 'ar' | 'tr';

export const LANGS: Lang[] = ['en', 'tr', 'ar'];

/** Which languages render right-to-left. */
export const isRTL = (lang: Lang): boolean => lang === 'ar';

/** Label shown on the language toggle. */
export const LANG_LABEL: Record<Lang, string> = { en: 'EN', tr: 'TR', ar: 'ع' };

export interface Strings {
  // Capture
  capTitle: string;
  capIntro: string;
  capPlaceholder: string;
  capHint: string;
  listening: string;
  thinking: string;
  recentLabel: string;
  scheduledBy: string;
  projectChip: string;
  brokenSteps: string;
  startHere: string;
  urgent: string;
  // Today
  dateLine: string;
  greeting: string;
  nowStripSub: string;
  now: string;
  flowTitle: string;
  done: string; // suffix in "2 / 7 done"
  // tesbihat card: "<Prayer><suffix>" (ar wraps as "تسبيحات <Prayer>")
  tesbihatSuffix: string;
  // schedule-chip words
  today: string;
  tomorrow: string;
  nextWeek: string;
  after: string; // "after {prayer}"
  upNext: string; // NOW-strip label once the Fajr window has passed
  deepLabel: string;   // "{n} deep" load word
  overCapacity: string; // factual mark when deep tasks exceed the daily cap
  onlyPrayers: string;  // day line when nothing worldly is due today
  // manual controls
  pushToTomorrow: string;
  // stop-before-salah reminder (phone notification)
  salahChannel: string; // the Android notification category name
  salahSoonTitle: string; // "{prayer} in {n} min · {time}"
  salahSoonBody: string;
  pushedToast: string;
  undo: string;
  // nav
  navToday: string;
  navCapture: string;
  navTasks: string;
  navIbadah: string;
  // Tasks backlog
  tasksTitle: string;
  tasksIntro: string;
  projectsSection: string;
  doToday: string;
  savedToTasks: string;
  sentToToday: string;
  stepsOfLabel: string; // "{done} / {total} steps"
  onMilestone: string; // "on {name}"
  emptyTasks: string;
  emptyTasksTitle: string;
  reschedule: string;
  // Tasks — time buckets + filter
  upcomingSection: string;
  backlogSection: string;
  overdue: string;
  thisWeek: string;
  later: string;
  allAreas: string;
  // Tasks — zone headers (title + one-line purpose)
  schedZoneTitle: string; schedZoneSub: string;
  projZoneTitle: string; projZoneSub: string;
  backZoneTitle: string; backZoneSub: string;
  // Goals tab — goals (projects) + ideas
  navGoals: string;
  goalsTitle: string;
  goalsIntro: string;
  ideasZoneTitle: string; ideasZoneSub: string;
  makeTask: string;
  makeGoal: string;
  breakItDown: string;
  noStepsYet: string;
  emptyGoalsTitle: string;
  emptyGoals: string;
  // Rhythms (repeating chores and care): Goals-tab list, edit sheet, Today rows
  rhythmsZoneTitle: string; rhythmsZoneSub: string;
  addRhythm: string;
  newRhythm: string;
  editRhythm: string;
  rhythmTitlePh: string;
  rhythmRepeats: string;   // section label, and the label of the "repeats" mark on Today
  weekN: string;           // "Week {n}" of a plan, on a rhythm
  ruleWeekdays: string;
  ruleEvery: string;
  everyDaysTmpl: string;   // "every {n} days"
  everyHint: string;
  onSetDay: string;
  areaSection: string;
  rhythmNote: string;
  rhythmNotePh: string;
  // Project interview
  planReady: string;
  projectCreated: string;
  answerPlaceholder: string;
  talkHint: string;
  // Do-today window picker
  whenToday: string;
  openLabel: string;
  // Voice
  micBlocked: string;
  transcribing: string;
  // Task detail
  taskDetailTitle: string;
  youSaid: string;          // "You said: {text}"
  dayLabel: string;
  pickDate: string;
  setExactTime: string;
  editTaskKicker: string;
  whichDay: string;
  prayerWindowSection: string;
  pinExactTime: string;
  reminderTime: string;
  saveChanges: string;
  energyDeep: string;
  energyLight: string;
  energyAdmin: string;
  anytimeToday: string;
  noFixedWindow: string;
  exactOnSub: string;
  exactOffSub: string;
  windowHint: string;      // "Do it any time in this window"
  save: string;
  markDone: string;
  deleteTask: string;
  delete: string;
  cancel: string;
  deleteProjectTitle: string;
  deleteProjectBody: string;
  scheduledFor: string;     // "{day} · after {prayer}"
  unscheduleLabel: string;
  prevDay: string;
  nextDay: string;
  calGregorian: string;
  calHijri: string;
  calThisWeekend: string;
  calNextWeek: string;
  calInTwoWeeks: string;
  yesterday: string;
  inDaysTmpl: string;   // "in {n} days"
  daysAgoTmpl: string;  // "{n} days ago"
  ahSuffix: string;     // Hijri-year suffix, e.g. " AH"
  placeNone: string;        // no place for prayer times yet (Today + Profile)
  placeChoose: string;      // Today: opens Profile to choose one
  placeFromPhone: string;   // "Times for {place}, from the phone's location"
  placeChosen: string;      // "Times for {place}" (a city chosen in Profile)
  placeUseLocation: string;
  placeCityHint: string;    // city search placeholder
  placeSet: string;
  placeNotFound: string;
  asrRule: string;
  asrStandard: string;
  asrHanafi: string;
  hijriCalendar: string;
  hijriUmmAlQura: string;
  hijriEarlier: string;     // Umm al-Qura minus one day
  hijriLater: string;       // Umm al-Qura plus one day
}

export const UI: Record<Lang, Strings> = {
  en: {
    capTitle: 'Capture',
    capIntro: 'Empty your mind. Nidham finds the right time for each — around your prayers.',
    capPlaceholder: 'What’s on your mind?',
    capHint: 'Type or hold to speak — no lists, no fields.',
    listening: 'Listening…',
    thinking: 'Nidham is thinking…',
    recentLabel: 'Just captured',
    scheduledBy: 'Nidham scheduled',
    projectChip: 'Project',
    brokenSteps: 'BROKEN INTO STEPS',
    startHere: 'start here',
    urgent: 'urgent',
    dateLine: 'Wed · 9 Muḥarram 1448',
    greeting: 'Salām, {name}',
    nowStripSub: 'Tesbihat after {prayer}',
    now: 'NOW',
    flowTitle: 'Today’s flow',
    done: ' done',
    tesbihatSuffix: ' tesbihat',
    today: 'Today',
    tomorrow: 'Tomorrow',
    nextWeek: 'next wk',
    after: 'after {prayer}',
    upNext: 'Up next',
    deepLabel: 'deep',
    overCapacity: 'over capacity',
    onlyPrayers: 'Only prayers today',
    pushToTomorrow: 'Push to tomorrow',
    salahChannel: 'Salah reminders',
    salahSoonTitle: '{prayer} in {n} min · {time}',
    salahSoonBody: 'Stop here and prepare for salah.',
    pushedToast: 'Moved to tomorrow.',
    undo: 'Undo',
    navToday: 'Today',
    navCapture: 'Capture',
    navTasks: 'Tasks',
    navIbadah: 'Ibadah',
    tasksTitle: 'Tasks',
    tasksIntro: 'Everything you captured — parked by area until you’re ready.',
    projectsSection: 'Projects',
    doToday: 'Do today',
    savedToTasks: 'Saved to Tasks.',
    sentToToday: 'Added to today.',
    stepsOfLabel: '{done} / {total} steps',
    onMilestone: 'on {name}',
    emptyTasks: 'Capture a task with the ＋ button — it lands here.',
    emptyTasksTitle: 'No tasks yet',
    reschedule: 'Reschedule',
    upcomingSection: 'Scheduled',
    backlogSection: 'Backlog',
    overdue: 'Overdue',
    thisWeek: 'This week',
    later: 'Later',
    allAreas: 'All',
    schedZoneTitle: 'On your plate', schedZoneSub: 'committed to a day',
    projZoneTitle: 'Goals in motion', projZoneSub: 'tap one for its steps',
    navGoals: 'Goals',
    goalsTitle: 'Goals',
    goalsIntro: 'Your goals, and the ideas you parked until you decide.',
    ideasZoneTitle: 'Ideas', ideasZoneSub: 'newest first',
    makeTask: 'Make it a task',
    makeGoal: 'Make it a goal',
    breakItDown: 'Break it down',
    noStepsYet: 'No steps yet',
    emptyGoalsTitle: 'No goals or ideas yet',
    emptyGoals: 'Say a goal, or “idea: …”, in a capture — it lands here.',
    rhythmsZoneTitle: 'Rhythms', rhythmsZoneSub: 'back on Today on their day',
    addRhythm: 'Add a rhythm',
    newRhythm: 'New rhythm',
    editRhythm: 'Edit rhythm',
    rhythmTitlePh: 'What to do',
    rhythmRepeats: 'Repeats',
    weekN: 'Week {n}',
    ruleWeekdays: 'On set days',
    ruleEvery: 'Every few days',
    everyDaysTmpl: 'every {n} days',
    everyHint: 'Counted from the day it was done.',
    onSetDay: 'On which day (optional)',
    areaSection: 'Area',
    rhythmNote: 'What it prepares for (optional)',
    rhythmNotePh: 'e.g. for Friday night',
    backZoneTitle: 'Parked', backZoneSub: 'pull one in when ready',
    planReady: 'Here’s a plan — start with the first step.',
    projectCreated: 'Added to Projects.',
    answerPlaceholder: 'Type your answer…',
    talkHint: 'Say a task, or a big goal to break down.',
    whenToday: 'When today?',
    openLabel: 'Open',
    micBlocked: 'Mic blocked — allow access, or type',
    transcribing: 'Transcribing…',
    taskDetailTitle: 'Task',
    youSaid: 'You said: {text}',
    dayLabel: 'Day',
    pickDate: 'Pick a date',
    setExactTime: 'Set exact time',
    editTaskKicker: 'Edit task',
    whichDay: 'Which day',
    prayerWindowSection: 'Prayer window',
    pinExactTime: 'Pin an exact time?',
    reminderTime: 'Reminder time',
    saveChanges: 'Save changes',
    energyDeep: 'Deep focus',
    energyLight: 'Light',
    energyAdmin: 'Admin',
    anytimeToday: 'Anytime today',
    noFixedWindow: 'No fixed window — Nidham fits it in',
    exactOnSub: 'A reminder will fire at this time',
    exactOffSub: 'Off — Nidham picks a free slot',
    windowHint: 'Do it any time in this window',
    save: 'Save',
    markDone: 'Mark done',
    deleteTask: 'Delete',
    delete: 'Delete',
    cancel: 'Cancel',
    deleteProjectTitle: 'Delete project?',
    deleteProjectBody: 'This removes the project and all its steps. This cannot be undone.',
    scheduledFor: '{day} · {when}',
    unscheduleLabel: 'Unschedule',
    prevDay: 'Previous day',
    nextDay: 'Next day',
    calGregorian: 'Gregorian',
    calHijri: 'Hijri',
    calThisWeekend: 'This weekend',
    calNextWeek: 'Next week',
    calInTwoWeeks: 'In 2 weeks',
    yesterday: 'Yesterday',
    inDaysTmpl: 'in {n} days',
    daysAgoTmpl: '{n} days ago',
    ahSuffix: ' AH',
    placeNone: 'No place for prayer times yet',
    placeChoose: 'Choose place',
    placeFromPhone: 'Times for {place}, from the phone’s location',
    placeChosen: 'Times for {place}',
    placeUseLocation: 'Use my location',
    placeCityHint: 'City',
    placeSet: 'Set',
    placeNotFound: 'City not found',
    asrRule: 'Asr time',
    asrStandard: 'Standard (Shafiʿi, Maliki, Hanbali)',
    asrHanafi: 'Hanafi',
    hijriCalendar: 'Hijri date',
    hijriUmmAlQura: 'Umm al-Qura',
    hijriEarlier: 'Umm al-Qura, 1 day earlier',
    hijriLater: 'Umm al-Qura, 1 day later',
  },
  tr: {
    capTitle: 'Yakala',
    capIntro: 'Zihnini boşalt. Nidham her biri için doğru vakti bulur — namazlarının etrafında.',
    capPlaceholder: 'Aklında ne var?',
    capHint: 'Yaz ya da basılı tut — liste yok, alan yok.',
    listening: 'Dinliyor…',
    thinking: 'Nidham düşünüyor…',
    recentLabel: 'Az önce yakalanan',
    scheduledBy: 'Nidham planladı',
    projectChip: 'Proje',
    brokenSteps: 'ADIMLARA BÖLÜNDÜ',
    startHere: 'buradan başla',
    urgent: 'acil',
    dateLine: 'Çar · 9 Muharrem 1448',
    greeting: 'Selam, {name}',
    nowStripSub: '{prayer} tesbihatı',
    now: 'ŞİMDİ',
    flowTitle: 'Günün akışı',
    done: ' tamam',
    tesbihatSuffix: ' tesbihatı',
    today: 'Bugün',
    tomorrow: 'Yarın',
    nextWeek: 'gelecek hf',
    after: '{prayer} sonrası',
    upNext: 'Sıradaki',
    deepLabel: 'derin',
    overCapacity: 'kapasite aşıldı',
    onlyPrayers: 'Bugün sadece namazlar',
    pushToTomorrow: 'Yarına ertele',
    salahChannel: 'Namaz hatırlatmaları',
    salahSoonTitle: '{prayer} {n} dk sonra · {time}',
    salahSoonBody: 'Burada dur, namaza hazırlan.',
    pushedToast: 'Yarına taşındı.',
    undo: 'Geri al',
    navToday: 'Bugün',
    navCapture: 'Yakala',
    navTasks: 'Görevler',
    navIbadah: 'İbadet',
    tasksTitle: 'Görevler',
    tasksIntro: 'Yakaladığın her şey — hazır olana dek alanına göre bekliyor.',
    projectsSection: 'Projeler',
    doToday: 'Bugün yap',
    savedToTasks: 'Görevlere kaydedildi.',
    sentToToday: 'Bugüne eklendi.',
    stepsOfLabel: '{done} / {total} adım',
    onMilestone: '{name} aşamasında',
    emptyTasks: '＋ ile bir görev yakala — burada belirir.',
    emptyTasksTitle: 'Henüz görev yok',
    reschedule: 'Yeniden planla',
    upcomingSection: 'Planlanan',
    backlogSection: 'Bekleyen',
    overdue: 'Gecikmiş',
    thisWeek: 'Bu hafta',
    later: 'Sonra',
    allAreas: 'Hepsi',
    schedZoneTitle: 'Gündeminde', schedZoneSub: 'bir güne söz verildi',
    projZoneTitle: 'Yolda olan hedefler', projZoneSub: 'adımları için dokun',
    navGoals: 'Hedefler',
    goalsTitle: 'Hedefler',
    goalsIntro: 'Hedeflerin ve karar verene dek beklettiğin fikirler.',
    ideasZoneTitle: 'Fikirler', ideasZoneSub: 'en yenisi üstte',
    makeTask: 'Görev yap',
    makeGoal: 'Hedef yap',
    breakItDown: 'Adımlara böl',
    noStepsYet: 'Henüz adım yok',
    emptyGoalsTitle: 'Henüz hedef ya da fikir yok',
    emptyGoals: 'Yakalarken bir hedef ya da “fikir: …” söyle — burada belirir.',
    rhythmsZoneTitle: 'Düzenli işler', rhythmsZoneSub: 'günü gelince Bugün’de',
    addRhythm: 'Düzenli iş ekle',
    newRhythm: 'Yeni düzenli iş',
    editRhythm: 'Düzenli işi düzenle',
    rhythmTitlePh: 'Ne yapılacak',
    rhythmRepeats: 'Tekrar',
    weekN: '{n}. hafta',
    ruleWeekdays: 'Belirli günlerde',
    ruleEvery: 'Birkaç günde bir',
    everyDaysTmpl: '{n} günde bir',
    everyHint: 'Yapıldığı günden itibaren sayılır.',
    onSetDay: 'Hangi gün (isteğe bağlı)',
    areaSection: 'Alan',
    rhythmNote: 'Ne için hazırlık (isteğe bağlı)',
    rhythmNotePh: 'ör. Cuma gecesi için',
    backZoneTitle: 'Beklemede', backZoneSub: 'hazır olunca çek',
    planReady: 'İşte bir plan — ilk adımla başla.',
    projectCreated: 'Projelere eklendi.',
    answerPlaceholder: 'Cevabını yaz…',
    talkHint: 'Bir görev söyle ya da bölünecek büyük bir hedef.',
    whenToday: 'Bugün ne zaman?',
    openLabel: 'Aç',
    micBlocked: 'Mikrofon engelli — izin ver ya da yaz',
    transcribing: 'Yazıya çevriliyor…',
    taskDetailTitle: 'Görev',
    youSaid: 'Şöyle dedin: {text}',
    dayLabel: 'Gün',
    pickDate: 'Tarih seç',
    setExactTime: 'Kesin saat belirle',
    editTaskKicker: 'Görevi düzenle',
    whichDay: 'Hangi gün',
    prayerWindowSection: 'Namaz vakti',
    pinExactTime: 'Kesin saat sabitlensin mi?',
    reminderTime: 'Hatırlatma saati',
    saveChanges: 'Değişiklikleri kaydet',
    energyDeep: 'Derin odak',
    energyLight: 'Hafif',
    energyAdmin: 'İdari',
    anytimeToday: 'Bugün herhangi bir zaman',
    noFixedWindow: 'Sabit vakit yok — Nidham yerleştirir',
    exactOnSub: 'Bu saatte bir hatırlatma gelir',
    exactOffSub: 'Kapalı — Nidham boş bir slot seçer',
    windowHint: 'Bu vakit içinde istediğin zaman yap',
    save: 'Kaydet',
    markDone: 'Tamamlandı',
    deleteTask: 'Sil',
    delete: 'Sil',
    cancel: 'Vazgeç',
    deleteProjectTitle: 'Proje silinsin mi?',
    deleteProjectBody: 'Bu, projeyi ve tüm adımlarını kaldırır. Geri alınamaz.',
    scheduledFor: '{day} · {when}',
    unscheduleLabel: 'Programdan çıkar',
    prevDay: 'Önceki gün',
    nextDay: 'Sonraki gün',
    calGregorian: 'Miladi',
    calHijri: 'Hicri',
    calThisWeekend: 'Bu hafta sonu',
    calNextWeek: 'Gelecek hafta',
    calInTwoWeeks: '2 hafta sonra',
    yesterday: 'Dün',
    inDaysTmpl: '{n} gün sonra',
    daysAgoTmpl: '{n} gün önce',
    ahSuffix: ' H',
    placeNone: 'Namaz vakitleri için henüz yer yok',
    placeChoose: 'Yer seç',
    placeFromPhone: 'Vakitler {place} için, telefonun konumundan',
    placeChosen: 'Vakitler {place} için',
    placeUseLocation: 'Konumumu kullan',
    placeCityHint: 'Şehir',
    placeSet: 'Ayarla',
    placeNotFound: 'Şehir bulunamadı',
    asrRule: 'İkindi vakti',
    asrStandard: 'Asr-ı evvel (Şafiî, Mâlikî, Hanbelî)',
    asrHanafi: 'Asr-ı sânî (Hanefî)',
    hijriCalendar: 'Hicri tarih',
    hijriUmmAlQura: 'Ümmü’l-Kurâ',
    hijriEarlier: 'Ümmü’l-Kurâ, 1 gün önce',
    hijriLater: 'Ümmü’l-Kurâ, 1 gün sonra',
  },
  ar: {
    capTitle: 'التقاط',
    capIntro: 'أفرغ ذهنك. نظام يجد الوقت المناسب لكلٍّ منها — حول أوقات صلواتك.',
    capPlaceholder: 'ما الذي يشغل بالك؟',
    capHint: 'اكتب أو اضغط للتحدث — لا قوائم، لا حقول.',
    listening: 'يستمع…',
    thinking: 'نظام يفكّر…',
    recentLabel: 'التُقط للتو',
    scheduledBy: 'نظام جدوَل',
    projectChip: 'مشروع',
    brokenSteps: 'مقسّم إلى خطوات',
    startHere: 'ابدأ هنا',
    urgent: 'عاجل',
    dateLine: 'الأربعاء · ٩ محرّم ١٤٤٨',
    greeting: 'السلام عليكم يا {name}',
    nowStripSub: 'تسبيحات بعد {prayer}',
    now: 'الآن',
    flowTitle: 'مسار اليوم',
    done: ' مكتمل',
    tesbihatSuffix: '', // handled specially (prefix) for Arabic
    today: 'اليوم',
    tomorrow: 'غداً',
    nextWeek: 'الأسبوع القادم',
    after: 'بعد {prayer}',
    upNext: 'التالي',
    deepLabel: 'عميق',
    overCapacity: 'فوق الطاقة',
    onlyPrayers: 'اليوم صلوات فقط',
    pushToTomorrow: 'أجّل إلى الغد',
    salahChannel: 'تنبيهات الصلاة',
    salahSoonTitle: '{prayer} بعد {n} دقيقة · {time}',
    salahSoonBody: 'توقّف هنا واستعدّ للصلاة.',
    pushedToast: 'نُقلت إلى الغد.',
    undo: 'تراجع',
    navToday: 'اليوم',
    navCapture: 'التقاط',
    navTasks: 'المهام',
    navIbadah: 'عبادة',
    tasksTitle: 'المهام',
    tasksIntro: 'كل ما التقطته — مُرتّب حسب المجال حتى تكون مستعدًّا.',
    projectsSection: 'المشاريع',
    doToday: 'افعلها اليوم',
    savedToTasks: 'حُفظت في المهام.',
    sentToToday: 'أُضيفت إلى اليوم.',
    stepsOfLabel: '{done} / {total} خطوات',
    onMilestone: 'عند {name}',
    emptyTasks: 'التقط مهمة بزر ＋ — ستظهر هنا.',
    emptyTasksTitle: 'لا مهام بعد',
    reschedule: 'إعادة الجدولة',
    upcomingSection: 'مجدول',
    backlogSection: 'قائمة الانتظار',
    overdue: 'متأخر',
    thisWeek: 'هذا الأسبوع',
    later: 'لاحقًا',
    allAreas: 'الكل',
    schedZoneTitle: 'على جدولك', schedZoneSub: 'مُلتزَم بيوم',
    projZoneTitle: 'أهداف قيد التنفيذ', projZoneSub: 'اضغط هدفاً لترى خطواته',
    navGoals: 'الأهداف',
    goalsTitle: 'الأهداف',
    goalsIntro: 'أهدافك، والأفكار التي أجّلتها حتى تقرّر.',
    ideasZoneTitle: 'أفكار', ideasZoneSub: 'الأحدث أولاً',
    makeTask: 'اجعلها مهمة',
    makeGoal: 'اجعلها هدفاً',
    breakItDown: 'قسّمه إلى خطوات',
    noStepsYet: 'لا خطوات بعد',
    emptyGoalsTitle: 'لا أهداف ولا أفكار بعد',
    emptyGoals: 'قل هدفاً أو «فكرة: …» عند الالتقاط — سيظهر هنا.',
    rhythmsZoneTitle: 'أعمال متكررة', rhythmsZoneSub: 'تعود إلى اليوم في موعدها',
    addRhythm: 'أضف عملًا متكررًا',
    newRhythm: 'عمل متكرر جديد',
    editRhythm: 'تعديل العمل المتكرر',
    rhythmTitlePh: 'ماذا ستفعل',
    rhythmRepeats: 'يتكرر',
    weekN: 'الأسبوع {n}',
    ruleWeekdays: 'في أيام محددة',
    ruleEvery: 'كل بضعة أيام',
    everyDaysTmpl: 'كل {n} أيام',
    everyHint: 'يُحسب من يوم إنجازه.',
    onSetDay: 'في أي يوم (اختياري)',
    areaSection: 'المجال',
    rhythmNote: 'استعدادًا لماذا (اختياري)',
    rhythmNotePh: 'مثلًا: لليلة الجمعة',
    backZoneTitle: 'مؤجّل', backZoneSub: 'اسحبه عندما تكون مستعداً',
    planReady: 'إليك خطة — ابدأ بالخطوة الأولى.',
    projectCreated: 'أُضيف إلى المشاريع.',
    answerPlaceholder: 'اكتب إجابتك…',
    talkHint: 'قل مهمة، أو هدفًا كبيرًا لتقسيمه.',
    whenToday: 'متى اليوم؟',
    openLabel: 'افتح',
    micBlocked: 'الميكروفون محظور — اسمح بالوصول أو اكتب',
    transcribing: 'جارٍ التفريغ…',
    taskDetailTitle: 'مهمة',
    youSaid: 'قلت: {text}',
    dayLabel: 'اليوم',
    pickDate: 'اختر تاريخًا',
    setExactTime: 'حدّد وقتًا دقيقًا',
    editTaskKicker: 'تعديل المهمة',
    whichDay: 'أي يوم',
    prayerWindowSection: 'وقت الصلاة',
    pinExactTime: 'تثبيت وقت دقيق؟',
    reminderTime: 'وقت التذكير',
    saveChanges: 'حفظ التغييرات',
    energyDeep: 'تركيز عميق',
    energyLight: 'خفيف',
    energyAdmin: 'إداري',
    anytimeToday: 'في أي وقت اليوم',
    noFixedWindow: 'لا وقت ثابت — يرتّبه نِظام',
    exactOnSub: 'سيصلك تذكير في هذا الوقت',
    exactOffSub: 'مغلق — يختار نِظام وقتاً فارغاً',
    windowHint: 'افعلها في أي وقت ضمن هذه النافذة',
    save: 'حفظ',
    markDone: 'تمّ',
    deleteTask: 'حذف',
    delete: 'حذف',
    cancel: 'إلغاء',
    deleteProjectTitle: 'حذف المشروع؟',
    deleteProjectBody: 'سيؤدي هذا إلى إزالة المشروع وجميع خطواته. لا يمكن التراجع.',
    scheduledFor: '{day} · {when}',
    unscheduleLabel: 'إلغاء الجدولة',
    prevDay: 'اليوم السابق',
    nextDay: 'اليوم التالي',
    calGregorian: 'ميلادي',
    calHijri: 'هجري',
    calThisWeekend: 'نهاية الأسبوع',
    calNextWeek: 'الأسبوع القادم',
    calInTwoWeeks: 'بعد أسبوعين',
    yesterday: 'أمس',
    inDaysTmpl: 'بعد {n} يومًا',
    daysAgoTmpl: 'قبل {n} يومًا',
    ahSuffix: ' هـ',
    placeNone: 'لا يوجد مكان لمواقيت الصلاة بعد',
    placeChoose: 'اختر المكان',
    placeFromPhone: 'أوقات {place}، حسب موقع الهاتف',
    placeChosen: 'أوقات {place}',
    placeUseLocation: 'استخدم موقعي',
    placeCityHint: 'المدينة',
    placeSet: 'تعيين',
    placeNotFound: 'لم يتم العثور على المدينة',
    asrRule: 'وقت العصر',
    asrStandard: 'الجمهور (الشافعي والمالكي والحنبلي)',
    asrHanafi: 'الحنفي',
    hijriCalendar: 'التاريخ الهجري',
    hijriUmmAlQura: 'أم القرى',
    hijriEarlier: 'أم القرى، قبل يوم',
    hijriLater: 'أم القرى، بعد يوم',
  },
};

/** Life-area labels for the Tasks backlog section headers. */
export const AREA_LABEL: Record<Lang, Record<import('../types/item').Area, string>> = {
  en: { chore: 'Chores', admin: 'Admin', personal: 'Personal', 'self-dev': 'Self-dev', spiritual: 'Spiritual', errand: 'Errands', project: 'Projects' },
  tr: { chore: 'Ev işleri', admin: 'İdari', personal: 'Kişisel', 'self-dev': 'Gelişim', spiritual: 'Manevi', errand: 'Ayak işleri', project: 'Projeler' },
  ar: { chore: 'أعمال منزلية', admin: 'إداري', personal: 'شخصي', 'self-dev': 'تطوير الذات', spiritual: 'روحاني', errand: 'مشاوير', project: 'مشاريع' },
};

/** Calm, muted dot color per life area — for the category chip on task rows. */
export const AREA_COLOR: Record<import('../types/item').Area, string> = {
  chore: '#9C8B4E',      // olive gold
  admin: '#6E8CA0',      // slate blue
  personal: '#B27A6B',   // dusty rose
  'self-dev': '#5E8C7B', // sage teal
  spiritual: '#2D5A4A',  // brand green
  errand: '#B08A57',     // tan
  project: '#8A8275',    // muted (rarely used here)
};

/** Fill `{name}`-style placeholders. */
export function t(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Render Western digits as Arabic-Indic when lang = ar. */
export function digits(value: string | number, lang: Lang): string {
  const s = String(value);
  return lang === 'ar' ? s.replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)]) : s;
}

/** Short weekday names, index 0 = Sunday. */
export const WEEKDAYS: Record<Lang, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  tr: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
};

/** Non-prayer window words used in schedule chips. */
export const WINDOW_WORD: Record<Lang, Record<'morning' | 'afternoon' | 'evening' | 'anytime', string>> = {
  en: { morning: 'morning', afternoon: 'afternoon', evening: 'evening', anytime: 'anytime' },
  tr: { morning: 'sabah', afternoon: 'öğleden sonra', evening: 'akşam', anytime: 'istediğin zaman' },
  ar: { morning: 'صباحًا', afternoon: 'بعد الظهر', evening: 'مساءً', anytime: 'في أي وقت' },
};
