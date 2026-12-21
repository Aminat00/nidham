/**
 * Ibadah tracker (Phase 1) — a dedicated screen for the daily awrād and the long-running
 * readings. Built from Nidham.dc.html's ibadah tab, wired to the real store: a progress
 * ring for today, cursor cards you log by page (Risale carries a külliyat bar per book +
 * an expandable book list), the binary daily awrād with streaks, and a reading log.
 * Today owns "did I do it"; this screen owns progress + page-logging.
 */

import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { amiri, colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { useSettings } from '../state/settings';
import { digits } from '../i18n/strings';
import { ib, ibt } from '../i18n/ibadahStrings';
import { CheckIcon, ChevronDownIcon, BookIcon, PlayIcon } from '../components/Icons';
import { whereText } from '../components/focusParts';
import { minutesOn, minutesPerPage } from '../state/focusLog';
import { ConsistencyCard } from '../components/ConsistencyCard';
import { RisaleToday } from '../components/RisaleToday';
import {
  RISALE_BOOKS,
  RISALE_TOTAL,
  risaleReadSoFar,
  positionOn,
  segTotal,
  todayPortion,
  type BinaryDef,
  type CursorDef,
  type CursorKey,
} from '../data/ibadah';
import { dailyTarget, readOn, readingDoneOn } from '../data/wird';
import { activeReadings, defOf, fullRisaleOrder, risaleDonePages, risaleOrderOf } from '../data/readingsSetup';
import type { Lang } from '../i18n/strings';
import type { Window } from '../types/item';

const WIN_KEY: Partial<Record<Window, string>> = {
  morning: 'winMorning',
  fajr: 'winFajr',
  asr: 'winAsr',
  maghrib: 'winMaghrib',
  isha: 'winIsha',
};

const paceOf = (def: CursorDef): number => {
  const c = def.cadence;
  return c.kind === 'steady' ? c.perDay : c.kind === 'cycle' ? Math.ceil(def.total / c.periodDays) : c.kind === 'daily' ? c.step : 0;
};

const locOf = (lang: Lang) => (lang === 'ar' ? 'ar-SA' : lang === 'tr' ? 'tr-TR' : 'en-US');

/** The real current Hijri (Umm al-Qurā) date line, from the device clock. */
function hijriLine(lang: Lang, offsetDays: number): string {
  try {
    const f = new Intl.DateTimeFormat(`${locOf(lang)}-u-ca-islamic-umalqura`, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    const read = (d: Date): Record<string, string> => Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
    // The Hijri adjustment moves the Hijri date only, never the weekday.
    const p = read(new Date(Date.now() + offsetDays * 86_400_000));
    if (!p.year) return '';
    return `${read(new Date()).weekday} · ${digits(p.day, lang)} ${p.month} ${digits(p.year, lang)}`;
  } catch {
    return '';
  }
}

export function IbadahScreen() {
  const { lang, isRTL } = useI18n();
  const { ibadahCursors, readingLog, today, logReading, setCursor, toggleWird, isWirdDone, streakOf, focusSessions, startFocus, readingsSetup } = useStore();
  // This person's readings: only the ones they keep on, with their pages a day.
  const order = risaleOrderOf(readingsSetup); // still to read
  const allBooks = fullRisaleOrder(readingsSetup);
  const readBooks = new Set(readingsSetup.risaleDone ?? []);
  const { cursors: CURSOR_ORDER, quran: QURAN_DEFS, awrad: AWRAD_DEFS, total: DAILY_ITEMS } = activeReadings(readingsSetup);
  const { hijriOffset } = useSettings();
  // "Change position" for a page reading other than Risale (the Qur'an): which card is open, and its page.
  const [moving, setMoving] = useState<CursorKey | null>(null);
  const [moveText, setMoveText] = useState('');

  // The input is "pages read today" (a count added to the position), never an absolute
  // page — so a small number can't rewind you. Pre-fills what is left of today's portion
  // (one sitting's step for Cevşen), and 0 once the day's portion is read.
  const defaultCount = (k: CursorKey) => {
    const left = Math.max(0, dailyTarget(k, readingsSetup) - readOn(readingLog, k, today));
    const def = defOf(k, readingsSetup);
    return def.cadence.kind === 'daily' ? Math.min(paceOf(def), left) : left;
  };
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(CURSOR_ORDER.map((k) => [k, defaultCount(k)])));
  const [showBooks, setShowBooks] = useState(false);
  // After a log (the position advances) reset the suggested counts.
  useEffect(() => {
    setCounts(Object.fromEntries(CURSOR_ORDER.map((k) => [k, defaultCount(k)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ibadahCursors, readingLog, today, readingsSetup]);

  const bookName = (i: number) => (lang === 'ar' ? RISALE_BOOKS[i]?.ar : RISALE_BOOKS[i]?.name) ?? '';

  // Where a tick is read today, plus the minutes timed on it today: "Hizb p. 7–14 · 12 min today".
  const whereLine = (a: BinaryDef): string => {
    const min = minutesOn(focusSessions, `ib_${a.key}`, today);
    return [whereText(a, today, lang), min > 0 ? ibt(lang, 'minToday', { n: digits(min, lang) }) : ''].filter(Boolean).join(' · ');
  };

  // One binary-wird row (shared by the Qurʾān + awrād sections): checkbox · name · pages · streak · window.
  const wirdRow = (a: BinaryDef, showBorder: boolean) => {
    const done = isWirdDone(a.key);
    const streak = streakOf(a.key);
    const where = whereLine(a);
    return (
      <View key={a.key} style={[styles.awradRow, { flexDirection: row(isRTL) }, showBorder && styles.awradBorder]}>
        <Pressable onPress={() => toggleWird(a.key)} style={[styles.checkbox, done && styles.checkboxOn]} hitSlop={6}>{done ? <CheckIcon size={11} color={colors.white} /> : null}</Pressable>
        <View style={styles.awradMid}>
          <View style={[styles.awradNameRow, { flexDirection: row(isRTL) }]}>
            <Text style={[styles.awradName, done && styles.awradNameDone]}>{ib(lang, a.key)}</Text>
            <Text style={styles.awradArabic}>{a.ar}</Text>
          </View>
          {where ? <Text style={[styles.awradWhere, { textAlign: textStart(isRTL) }]}>{where}</Text> : null}
          <Text style={[styles.awradStreak, { textAlign: textStart(isRTL) }]}>{streak > 0 ? `${digits(streak, lang)} ${ib(lang, 'streak')}` : ib(lang, 'noStreak')}</Text>
        </View>
        <Text style={styles.winPill}>{ib(lang, a.winKey)}</Text>
        <Pressable onPress={() => startFocus(`ib_${a.key}`, null)} style={styles.playBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel={ib(lang, 'startTimer')}>
          <PlayIcon size={11} color={colors.green} />
        </Pressable>
      </View>
    );
  };

  const quranDone = QURAN_DEFS.filter((a) => isWirdDone(a.key)).length;
  const awradDone = AWRAD_DEFS.filter((a) => isWirdDone(a.key)).length;
  const cursorsDone = CURSOR_ORDER.filter((k) => readingDoneOn(readingLog, k, today, readingsSetup)).length;
  const ibDone = quranDone + awradDone + cursorsDone; // out of DAILY_ITEMS

  const setCount = (k: CursorKey, n: number, remaining: number) => setCounts((c) => ({ ...c, [k]: Math.max(0, Math.min(remaining, n)) }));

  // circular "X/8 today" ring
  const R = 22;
  const C = 2 * Math.PI * R;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* header */}
        <View style={[styles.header, { flexDirection: row(isRTL) }]}>
          <View style={styles.headText}>
            <Text style={styles.dateLine}>{hijriLine(lang, hijriOffset)}</Text>
            <View style={[styles.titleRow, { flexDirection: row(isRTL) }]}>
              <Text style={styles.title}>{ib(lang, 'ibadah')}</Text>
              <Text style={styles.titleAr}>عبادة</Text>
            </View>
          </View>
          <View style={styles.ringWrap}>
            <Svg width={54} height={54}>
              <Circle cx={27} cy={27} r={R} stroke={colors.border} strokeWidth={4} fill="none" />
              <Circle cx={27} cy={27} r={R} stroke={colors.green} strokeWidth={4} fill="none" strokeDasharray={C} strokeDashoffset={C * (1 - ibDone / DAILY_ITEMS)} strokeLinecap="round" transform="rotate(-90 27 27)" />
            </Svg>
            <View style={styles.ringInner}>
              <Text style={styles.ringNum}>{digits(ibDone, lang)}/{digits(DAILY_ITEMS, lang)}</Text>
              <Text style={styles.ringWord}>{ib(lang, 'todayWord')}</Text>
            </View>
          </View>
        </View>

        {/* readings */}
        <View style={[styles.sectionHead, { flexDirection: row(isRTL) }]}>
          <Text style={styles.sectionTitle}>{ib(lang, 'readings')}</Text>
          <Text style={styles.sectionHint}>{ib(lang, 'readingsHint')}</Text>
        </View>

        <View style={styles.cards}>
          {CURSOR_ORDER.map((key) => {
            const def = defOf(key, readingsSetup);
            const pos = positionOn(key, ibadahCursors, readingLog, today);
            const total = segTotal(key, pos);
            const pct = Math.min(100, Math.round((pos.page / total) * 100));
            const logged = readingDoneOn(readingLog, key, today, readingsSetup);
            const remaining = total - pos.page;
            const count = Math.min(remaining, counts[key] ?? 0);
            const pace = paceOf(def);

            // human-readable spot + subline per cursor
            let spot = '';
            let spotSub = '';
            if (key === 'risale') {
              spot = bookName(pos.seg);
              const at = order.indexOf(pos.seg);
              spotSub = ibt(lang, 'bookOf', { n: digits(at + 1 + readBooks.size, lang), t: digits(allBooks.length, lang) }) + (at === order.length - 1 ? ` · ${ib(lang, 'lastBook')}` : '');
            } else if (key === 'khatm') {
              const j = pos.page === 0 ? 1 : Math.min(30, Math.floor(pos.page / (604 / 30)) + 1);
              const p = todayPortion(readingLog, pos, today, pace, 'khatm');
              spot = ibt(lang, 'juzOf', { j: digits(j, lang) });
              spotSub = `${ibt(lang, 'todayPages', { a: digits(p.start.page, lang), b: digits(p.end.page, lang) })} · ${digits(p.read, lang)}/${digits(p.target, lang)}`;
            } else if (def.cadence.kind === 'daily') {
              spot = ibt(lang, 'partsDay', { n: digits(total, lang) });
              spotSub = ib(lang, 'resetsDaily');
            } else {
              spot = ibt(lang, 'ppDay', { n: digits(pace, lang) });
              spotSub = ibt(lang, 'ppTotal', { n: digits(def.total, lang) });
            }

            const corpusRead = risaleReadSoFar(pos, order) + risaleDonePages(readingsSetup);
            const booksDone = Math.max(0, order.indexOf(pos.seg)) + readBooks.size;
            const isRead = (i: number) => readBooks.has(i) || (order.includes(i) && order.indexOf(i) < order.indexOf(pos.seg));
            const corpusPct = Math.round((corpusRead / RISALE_TOTAL) * 1000) / 10;

            return (
              <View key={key} style={styles.card}>
                <View style={[styles.cardTop, { flexDirection: row(isRTL) }]}>
                  <Text style={styles.cardName}>{ib(lang, key)}</Text>
                  <Text style={styles.cardAr}>{def.ar}</Text>
                  <Text style={styles.winPill}>{ib(lang, WIN_KEY[def.window] ?? 'winFajr')}</Text>
                </View>

                <View style={[styles.spotRow, { flexDirection: row(isRTL) }]}>
                  <View style={styles.spotLeft}>
                    <Text style={[styles.spot, { textAlign: textStart(isRTL) }]}>{spot}</Text>
                    <Text style={[styles.spotSub, { textAlign: textStart(isRTL) }]}>{spotSub}</Text>
                  </View>
                  <View style={styles.spotRight}>
                    <Text style={styles.pageLabel}>{digits(pos.page, lang)} / {digits(total, lang)}</Text>
                    <Text style={styles.remainLabel}>{digits(total - pos.page, lang)} {ib(lang, 'left')}</Text>
                  </View>
                </View>

                <View style={styles.track}><View style={[styles.fill, { width: `${pct}%` }]} /></View>

                {key === 'risale' ? (
                  <View style={styles.corpus}>
                    <View style={[styles.corpusHead, { flexDirection: row(isRTL) }]}>
                      <Text style={styles.corpusLabel}>{ib(lang, 'corpus')}</Text>
                      <Text style={styles.corpusPct}>{digits(corpusPct, lang)}%</Text>
                    </View>
                    <View style={[styles.segBar, { flexDirection: row(isRTL) }]}>
                      {allBooks.map((i) => {
                        const b = RISALE_BOOKS[i];
                        const fillPct = isRead(i) ? 100 : i === pos.seg ? Math.round((pos.page / b.pages) * 100) : 0;
                        return (
                          <View key={i} style={[styles.seg, { flex: b.pages }]}>
                            <View style={{ height: '100%', borderRadius: 2, width: `${fillPct}%`, backgroundColor: i === pos.seg ? '#4C7D66' : colors.green }} />
                          </View>
                        );
                      })}
                    </View>
                    <Text style={[styles.corpusLine, { textAlign: textStart(isRTL) }]}>{digits(corpusRead.toLocaleString('en-US'), lang)} / {digits(RISALE_TOTAL.toLocaleString('en-US'), lang)} {ib(lang, 'pp')}</Text>
                    <Pressable onPress={() => setShowBooks((s) => !s)} style={[styles.booksBox, { flexDirection: row(isRTL) }]} accessibilityRole="button">
                      <BookIcon size={14} color={colors.green} />
                      <Text style={styles.booksToggle}>{showBooks ? ib(lang, 'hideBooks') : ibt(lang, 'showBooks', { n: digits(RISALE_BOOKS.length, lang) })}</Text>
                      <Text style={styles.booksProgress}>{digits(booksDone, lang)}/{digits(allBooks.length, lang)} {ib(lang, 'booksDone')}</Text>
                      <View style={showBooks ? styles.chevUp : undefined}><ChevronDownIcon size={11} color={colors.muted} /></View>
                    </Pressable>
                    {showBooks ? (
                      <View style={styles.bookList}>
                        {allBooks.map((i, n) => {
                          const b = RISALE_BOOKS[i];
                          const done = isRead(i);
                          const cur = i === pos.seg;
                          return (
                            <View key={i} style={[styles.bookRow, { flexDirection: row(isRTL) }]}>
                              <Text style={styles.bookNum}>{digits(n + 1, lang)}</Text>
                              <View style={[styles.bookMark, done && styles.bookMarkDone, cur && styles.bookMarkCur]}>{done ? <CheckIcon size={8} color={colors.white} /> : null}</View>
                              <Text style={[styles.bookName, cur && styles.bookNameCur, !done && !cur && styles.bookNameFuture, { textAlign: textStart(isRTL) }]} numberOfLines={1}>{bookName(i)}</Text>
                              <Text style={styles.bookPages}>{cur ? `${digits(pos.page, lang)} / ${digits(b.pages, lang)}` : digits(b.pages, lang)}</Text>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {key === 'risale' ? (
                  <RisaleToday variant="inline" />
                ) : (
                  <>
                    <Pressable
                      onPress={() => {
                        const mpp = minutesPerPage(focusSessions, `ib_${key}`);
                        const left = Math.max(0, dailyTarget(key, readingsSetup) - readOn(readingLog, key, today));
                        startFocus(`ib_${key}`, mpp && left ? Math.round(mpp * left) : null);
                      }}
                      style={[styles.startBtn, { flexDirection: row(isRTL) }]}
                      accessibilityRole="button"
                    >
                      <PlayIcon size={11} color={colors.green} />
                      <Text style={styles.startText}>{ib(lang, 'startTimer')}</Text>
                    </Pressable>
                    {/* stepper + log */}
                    <View style={[styles.logRow, { flexDirection: row(isRTL) }]}>
                      <View style={[styles.stepper, { flexDirection: row(isRTL) }]}>
                        <Pressable onPress={() => setCount(key, count - 1, remaining)} style={styles.stepBtn} hitSlop={4}><Text style={styles.stepSign}>−</Text></Pressable>
                        <TextInput
                          value={String(count)}
                          onChangeText={(t) => setCount(key, parseInt(t.replace(/[^0-9]/g, '') || '0', 10), remaining)}
                          inputMode="numeric"
                          keyboardType="number-pad"
                          style={styles.stepInput}
                        />
                        <Pressable onPress={() => setCount(key, count + 1, remaining)} style={styles.stepBtn} hitSlop={4}><Text style={styles.stepSign}>+</Text></Pressable>
                      </View>
                      <Pressable onPress={() => logReading(key, count)} style={[styles.logBtn, logged && count === 0 ? styles.logBtnDone : styles.logBtnActive]} accessibilityRole="button">
                        {logged && count === 0 ? <CheckIcon size={13} color={colors.green} /> : null}
                        <Text style={[styles.logText, { color: logged && count === 0 ? colors.green : colors.white }]}>
                          {logged && count === 0 ? ib(lang, 'loggedBtn') : `${ib(lang, def.unit === 'part' ? 'logParts' : 'logPages')}${count > 0 ? `  +${digits(count, lang)}` : ''}`}
                        </Text>
                      </Pressable>
                    </View>
                    <View style={[styles.targetRow, { flexDirection: row(isRTL) }]}>
                      <Text style={styles.targetLine}>
                        {pace === 0 ? ib(lang, 'openPace') : ibt(lang, def.unit === 'part' ? 'partsAim' : 'perDayAim', { n: digits(pace, lang) })}
                        {minutesOn(focusSessions, `ib_${key}`, today) > 0 ? ` · ${ibt(lang, 'minToday', { n: digits(minutesOn(focusSessions, `ib_${key}`, today), lang) })}` : ''}
                      </Text>
                      {def.cadence.kind === 'steady' && moving !== key ? (
                        <Pressable onPress={() => { setMoving(key); setMoveText(String(pos.page)); }} hitSlop={8} accessibilityRole="button">
                          <Text style={styles.moveLink}>{ib(lang, 'changePos')}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    {moving === key ? (
                      <View style={[styles.logRow, { flexDirection: row(isRTL) }]}>
                        <Text style={styles.targetLine}>{ib(lang, 'pageWord')}</Text>
                        <TextInput value={moveText} onChangeText={setMoveText} inputMode="numeric" keyboardType="number-pad" style={styles.stepInput} selectTextOnFocus autoFocus />
                        <Text style={styles.targetLine}>/ {digits(total, lang)}</Text>
                        <Pressable onPress={() => { setCursor(key, { seg: 0, page: Math.min(total, parseInt(moveText.replace(/[^0-9]/g, '') || '0', 10)) }); setMoving(null); }} style={[styles.logBtn, styles.logBtnActive]} accessibilityRole="button">
                          <Text style={[styles.logText, { color: colors.white }]}>{ib(lang, 'setPos')}</Text>
                        </Pressable>
                        <Pressable onPress={() => setMoving(null)} hitSlop={8} accessibilityRole="button">
                          <Text style={styles.moveLink}>{ib(lang, 'cancel')}</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </>
                )}
              </View>
            );
          })}
        </View>

        {/* daily Qurʾān */}
        <View style={[styles.sectionHead, { flexDirection: row(isRTL) }]}>
          <Text style={styles.sectionTitle}>{ib(lang, 'quranTitle')}</Text>
          <Text style={styles.sectionCount}>{digits(quranDone, lang)} / {digits(QURAN_DEFS.length, lang)}</Text>
        </View>
        <View style={styles.awradCard}>
          {QURAN_DEFS.map((a, i) => wirdRow(a, i < QURAN_DEFS.length - 1))}
        </View>

        {/* daily awrād */}
        <View style={[styles.sectionHead, { flexDirection: row(isRTL) }]}>
          <Text style={styles.sectionTitle}>{ib(lang, 'awradTitle')}</Text>
          <Text style={styles.sectionCount}>{digits(awradDone, lang)} / {digits(AWRAD_DEFS.length, lang)}</Text>
        </View>
        <View style={styles.awradCard}>
          {AWRAD_DEFS.map((a, i) => wirdRow(a, i < AWRAD_DEFS.length - 1))}
        </View>

        {/* consistency — heatmap / chain / bars + tap-a-day */}
        <ConsistencyCard />
      </ScrollView>
    </View>
  );
}

const CARD_BORDER = colors.border2;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 40, gap: 0 },

  header: { alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  headText: { gap: 3 },
  dateLine: { fontSize: fs(12), fontFamily: ff('500'), color: colors.muted, letterSpacing: 0.3 },
  titleRow: { alignItems: 'baseline', gap: 9 },
  title: { fontSize: fs(21), fontFamily: ff('700'), color: colors.ink, letterSpacing: -0.2 },
  titleAr: { fontFamily: amiri(), fontSize: fs(18), color: colors.green },
  ringWrap: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  ringInner: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ringNum: { fontSize: fs(13), fontFamily: ff('700'), color: colors.ink, lineHeight: 15 },
  ringWord: { fontSize: fs(8), fontFamily: ff('600'), color: colors.muted2, letterSpacing: 0.3 },

  sectionHead: { alignItems: 'baseline', justifyContent: 'space-between', marginTop: 22, marginBottom: 9 },
  sectionTitle: { fontSize: fs(15), fontFamily: ff('700'), color: colors.ink },
  sectionHint: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.muted2 },
  sectionCount: { fontSize: fs(12), fontFamily: ff('500'), color: colors.muted },

  cards: { gap: 11 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: CARD_BORDER, borderRadius: 18, padding: 14, gap: 11 },
  cardTop: { alignItems: 'center', gap: 8 },
  cardName: { flex: 1, fontSize: fs(14.5), fontFamily: ff('700'), color: colors.ink, letterSpacing: -0.1 },
  cardAr: { fontFamily: amiri(), fontSize: fs(14), color: colors.faint },
  winPill: { fontSize: fs(9), fontFamily: ff('700'), letterSpacing: 0.4, color: '#5E7267', backgroundColor: colors.tint, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, overflow: 'hidden' },

  spotRow: { alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  spotLeft: { flex: 1 },
  spot: { fontSize: fs(16), fontFamily: ff('700'), color: colors.green, letterSpacing: -0.2 },
  spotSub: { fontSize: fs(11), fontFamily: ff('500'), color: colors.muted2, marginTop: 2 },
  spotRight: { alignItems: 'flex-end' },
  pageLabel: { fontSize: fs(13), fontFamily: ff('700'), color: colors.ink },
  remainLabel: { fontSize: fs(10), fontFamily: ff('500'), color: colors.faint },

  track: { height: 7, backgroundColor: colors.ringTrack, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.green, borderRadius: 5 },

  corpus: { borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 13, gap: 8 },
  corpusHead: { alignItems: 'baseline', justifyContent: 'space-between' },
  corpusLabel: { fontSize: fs(10), fontFamily: ff('600'), letterSpacing: 0.6, color: colors.muted2 },
  corpusPct: { fontSize: fs(11.5), fontFamily: ff('700'), color: colors.green },
  segBar: { height: 11, gap: 2 },
  seg: { height: '100%', borderRadius: 2, backgroundColor: colors.ringTrack, overflow: 'hidden' },
  corpusLine: { fontSize: fs(11), fontFamily: ff('500'), color: colors.muted },
  booksBox: { alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#F7F4ED', borderWidth: 1, borderColor: '#E8E3D8' },
  booksToggle: { flex: 1, fontSize: fs(11.5), fontFamily: ff('700'), color: colors.green },
  booksProgress: { fontSize: fs(10.5), fontFamily: ff('600'), color: colors.muted2 },
  chevUp: { transform: [{ rotate: '180deg' }] },
  bookList: { gap: 1 },
  bookRow: { alignItems: 'center', gap: 9, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.hairline2 },
  bookNum: { width: 17, fontSize: fs(10), fontFamily: ff('600'), color: colors.nodeUpGlyph },
  bookMark: { width: 14, height: 14, borderRadius: 5, backgroundColor: colors.ringTrack, alignItems: 'center', justifyContent: 'center' },
  bookMarkDone: { backgroundColor: colors.green },
  bookMarkCur: { backgroundColor: colors.white, borderWidth: 2, borderColor: colors.green },
  bookName: { flex: 1, fontSize: fs(12), fontFamily: ff('600'), color: colors.ink },
  bookNameCur: { color: colors.green, fontFamily: ff('700') },
  bookNameFuture: { color: colors.muted2 },
  bookPages: { fontSize: fs(10.5), fontFamily: ff('600'), color: colors.muted2 },

  logRow: { alignItems: 'center', gap: 9 },
  stepper: { alignItems: 'center', backgroundColor: '#F7F4ED', borderWidth: 1, borderColor: colors.border, borderRadius: 13, overflow: 'hidden' },
  stepBtn: { width: 34, height: 38, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontSize: fs(17), fontFamily: ff('700'), color: colors.muted },
  stepInput: { width: 58, height: 38, textAlign: 'center', fontFamily: ff('700'), fontSize: fs(15), color: colors.ink, padding: 0 },
  logBtn: { flex: 1, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  logBtnActive: { backgroundColor: colors.green },
  logBtnDone: { backgroundColor: colors.tint },
  logText: { fontSize: fs(12.5), fontFamily: ff('700') },
  targetLine: { fontSize: fs(10.5), fontFamily: ff('500'), color: colors.faint },
  targetRow: { alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  startBtn: { height: 38, borderRadius: 13, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', gap: 7 },
  startText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.green },
  playBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  moveLink: { fontSize: fs(11), fontFamily: ff('600'), color: colors.green, textDecorationLine: 'underline' },

  awradCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: CARD_BORDER, borderRadius: 18, paddingHorizontal: 15 },
  awradRow: { alignItems: 'center', gap: 12, paddingVertical: 12 },
  awradBorder: { borderBottomWidth: 1, borderBottomColor: colors.hairline2 },
  checkbox: { width: 20, height: 20, borderRadius: 7, borderWidth: 1.5, borderColor: colors.checkBorder, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: colors.green, borderColor: colors.green },
  awradMid: { flex: 1, gap: 2 },
  awradNameRow: { alignItems: 'baseline', gap: 7 },
  awradName: { fontSize: fs(13.5), fontFamily: ff('600'), color: colors.ink },
  awradNameDone: { color: '#AAA396', textDecorationLine: 'line-through' },
  awradArabic: { fontFamily: amiri(), fontSize: fs(13), color: colors.faint },
  awradWhere: { fontSize: fs(11), fontFamily: ff('600'), color: colors.ink },
  awradStreak: { fontSize: fs(10.5), fontFamily: ff('500'), color: colors.faint },
});
