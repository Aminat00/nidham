/**
 * Ibadah tracker (Phase 1) — a dedicated screen for the daily awrād and the long-running
 * readings. Built from Nidham.dc.html's ibadah tab, wired to the real store: a progress
 * ring for today, cursor cards you log by page (Risale carries a 15-book külliyat bar +
 * an expandable book list), the binary daily awrād with streaks, and a reading log.
 * Today owns "did I do it"; this screen owns progress + page-logging.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { amiri, colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { digits } from '../i18n/strings';
import { ib, ibt } from '../i18n/ibadahStrings';
import { CheckIcon } from '../components/Icons';
import {
  AWRAD_DEFS,
  CURSOR_DEFS,
  CURSOR_ORDER,
  RISALE_BOOKS,
  RISALE_TOTAL,
  segTotal,
  type CursorDef,
  type CursorKey,
} from '../data/ibadah';
import type { Lang } from '../i18n/strings';
import type { Window } from '../types/item';

const WIN_KEY: Partial<Record<Window, string>> = {
  morning: 'winMorning',
  fajr: 'winFajr',
  asr: 'winAsr',
  maghrib: 'winMaghrib',
  isha: 'winIsha',
};

const paceOf = (def: CursorDef): number =>
  def.cadence.kind === 'steady' ? def.cadence.perDay : def.cadence.kind === 'cycle' ? Math.ceil(def.total / def.cadence.periodDays) : 0;

const noon = (isoDate: string) => new Date(`${isoDate}T12:00:00Z`);
const locOf = (lang: Lang) => (lang === 'ar' ? 'ar-SA' : lang === 'tr' ? 'tr-TR' : 'en-US');

/** The real current Hijri (Umm al-Qurā) date line, from the device clock. */
function hijriLine(lang: Lang): string {
  try {
    const parts = new Intl.DateTimeFormat(`${locOf(lang)}-u-ca-islamic-umalqura`, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(new Date());
    const p: Record<string, string> = {};
    for (const part of parts) p[part.type] = part.value;
    if (!p.year) return '';
    return `${p.weekday} · ${digits(p.day, lang)} ${p.month} ${digits(p.year, lang)}`;
  } catch {
    return '';
  }
}

export function IbadahScreen() {
  const { lang, isRTL, strings } = useI18n();
  const { ibadahCursors, readingLog, logReading, toggleWird, isWirdDone, wirdDoneOn, isCursorLoggedToday, streakOf, today } = useStore();

  // The input is "pages read today" (a count added to the position), never an absolute
  // page — so a small number can't rewind you. Pre-fills the day's suggested pace (0 once
  // logged, or for an open-pace reading like Risale where you just type what you read).
  const defaultCount = (k: CursorKey) => (isCursorLoggedToday(k) ? 0 : paceOf(CURSOR_DEFS[k]));
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(CURSOR_ORDER.map((k) => [k, defaultCount(k)])));
  const [showBooks, setShowBooks] = useState(false);
  // After a log (the position advances) reset the suggested counts.
  useEffect(() => {
    setCounts(Object.fromEntries(CURSOR_ORDER.map((k) => [k, defaultCount(k)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ibadahCursors]);

  const bookName = (i: number) => (lang === 'ar' ? RISALE_BOOKS[i].ar : RISALE_BOOKS[i].name);
  const arrow = lang === 'ar' ? ' ← ' : ' → ';

  const awradDone = AWRAD_DEFS.filter((a) => isWirdDone(a.key)).length;
  const cursorsDone = CURSOR_ORDER.filter((k) => isCursorLoggedToday(k)).length;
  const ibDone = awradDone + cursorsDone;

  // history grouped by date, newest first (readingLog is prepended)
  const history = useMemo(() => {
    const order: string[] = [];
    const byDate: Record<string, typeof readingLog> = {};
    for (const e of readingLog) {
      if (!byDate[e.date]) { byDate[e.date] = []; order.push(e.date); }
      byDate[e.date].push(e);
    }
    return order.map((date) => ({ date, entries: byDate[date] }));
  }, [readingLog]);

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
            <Text style={styles.dateLine}>{hijriLine(lang)}</Text>
            <View style={[styles.titleRow, { flexDirection: row(isRTL) }]}>
              <Text style={styles.title}>{ib(lang, 'ibadah')}</Text>
              <Text style={styles.titleAr}>عبادة</Text>
            </View>
          </View>
          <View style={styles.ringWrap}>
            <Svg width={54} height={54}>
              <Circle cx={27} cy={27} r={R} stroke={colors.border} strokeWidth={4} fill="none" />
              <Circle cx={27} cy={27} r={R} stroke={colors.green} strokeWidth={4} fill="none" strokeDasharray={C} strokeDashoffset={C * (1 - ibDone / 8)} strokeLinecap="round" transform="rotate(-90 27 27)" />
            </Svg>
            <View style={styles.ringInner}>
              <Text style={styles.ringNum}>{digits(ibDone, lang)}/{digits(8, lang)}</Text>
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
            const def = CURSOR_DEFS[key];
            const pos = ibadahCursors[key];
            const total = segTotal(key, pos);
            const pct = Math.min(100, Math.round((pos.page / total) * 100));
            const logged = isCursorLoggedToday(key);
            const remaining = total - pos.page;
            const count = Math.min(remaining, counts[key] ?? 0);
            const pace = paceOf(def);

            // human-readable spot + subline per cursor
            let spot = '';
            let spotSub = '';
            if (key === 'risale') {
              spot = bookName(pos.seg);
              spotSub = ibt(lang, 'bookOf', { n: digits(pos.seg + 1, lang) }) + (pos.seg === RISALE_BOOKS.length - 1 ? ` · ${ib(lang, 'lastBook')}` : '');
            } else if (key === 'khatm') {
              const j = pos.page === 0 ? 1 : Math.min(30, Math.floor(pos.page / (604 / 30)) + 1);
              spot = ibt(lang, 'juzOf', { j: digits(j, lang) });
              spotSub = ibt(lang, 'khatmNo', { n: digits(1, lang) });
            } else if (key === 'hizb') {
              const d = pos.page === 0 ? 1 : Math.min(14, Math.ceil(pos.page / (173 / 14)));
              spot = ibt(lang, 'dayOf', { d: digits(d, lang) });
              spotSub = ib(lang, 'resetsLine');
            } else {
              spot = ibt(lang, 'ppDay', { n: digits(pace, lang) });
              spotSub = ibt(lang, 'ppTotal', { n: digits(def.total, lang) });
            }

            const corpusRead = RISALE_BOOKS.slice(0, pos.seg).reduce((a, b) => a + b.pages, 0) + pos.page;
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
                      {RISALE_BOOKS.map((b, i) => {
                        const fillPct = i < pos.seg ? 100 : i === pos.seg ? Math.round((pos.page / b.pages) * 100) : 0;
                        return (
                          <View key={i} style={[styles.seg, { flex: b.pages }]}>
                            <View style={{ height: '100%', borderRadius: 2, width: `${fillPct}%`, backgroundColor: i === pos.seg ? '#4C7D66' : colors.green }} />
                          </View>
                        );
                      })}
                    </View>
                    <View style={[styles.corpusFoot, { flexDirection: row(isRTL) }]}>
                      <Text style={styles.corpusLine}>{digits(corpusRead.toLocaleString('en-US'), lang)} / {digits(RISALE_TOTAL.toLocaleString('en-US'), lang)} {ib(lang, 'pp')}</Text>
                      <Pressable onPress={() => setShowBooks((s) => !s)} hitSlop={6}><Text style={styles.booksToggle}>{ib(lang, showBooks ? 'hideBooks' : 'showBooks')}</Text></Pressable>
                    </View>
                    {showBooks ? (
                      <View style={styles.bookList}>
                        {RISALE_BOOKS.map((b, i) => {
                          const done = i < pos.seg;
                          const cur = i === pos.seg;
                          return (
                            <View key={i} style={[styles.bookRow, { flexDirection: row(isRTL) }]}>
                              <Text style={styles.bookNum}>{digits(i + 1, lang)}</Text>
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
                      {logged && count === 0 ? ib(lang, 'loggedBtn') : count > 0 ? `${ib(lang, 'logBtn')}  +${digits(count, lang)}` : ib(lang, 'logBtn')}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.targetLine}>{pace === 0 ? ib(lang, 'openPace') : ibt(lang, 'perDayAim', { n: digits(pace, lang) })}</Text>
              </View>
            );
          })}
        </View>

        {/* daily awrād */}
        <View style={[styles.sectionHead, { flexDirection: row(isRTL) }]}>
          <Text style={styles.sectionTitle}>{ib(lang, 'awradTitle')}</Text>
          <Text style={styles.sectionCount}>{digits(awradDone, lang)} / {digits(4, lang)}</Text>
        </View>
        <View style={styles.awradCard}>
          {AWRAD_DEFS.map((a, i) => {
            const done = isWirdDone(a.key);
            const streak = streakOf(a.key);
            return (
              <View key={a.key} style={[styles.awradRow, { flexDirection: row(isRTL) }, i < AWRAD_DEFS.length - 1 && styles.awradBorder]}>
                <Pressable onPress={() => toggleWird(a.key)} style={[styles.checkbox, done && styles.checkboxOn]} hitSlop={6}>{done ? <CheckIcon size={11} color={colors.white} /> : null}</Pressable>
                <View style={styles.awradMid}>
                  <View style={[styles.awradNameRow, { flexDirection: row(isRTL) }]}>
                    <Text style={[styles.awradName, done && styles.awradNameDone]}>{ib(lang, a.key)}</Text>
                    <Text style={styles.awradArabic}>{a.ar}</Text>
                  </View>
                  <Text style={[styles.awradStreak, { textAlign: textStart(isRTL) }]}>{streak > 0 ? `${digits(streak, lang)} ${ib(lang, 'streak')}` : ib(lang, 'noStreak')}</Text>
                </View>
                <Text style={styles.winPill}>{ib(lang, WIN_KEY[a.window] ?? 'winFajr')}</Text>
              </View>
            );
          })}
        </View>

        {/* log */}
        <View style={[styles.sectionHead, { flexDirection: row(isRTL) }]}>
          <Text style={styles.sectionTitle}>{ib(lang, 'history')}</Text>
          <Text style={styles.sectionHint}>{ib(lang, 'historyHint')}</Text>
        </View>
        {history.length === 0 ? (
          <Text style={styles.empty}>{ib(lang, 'historyEmpty')}</Text>
        ) : (
          <View style={styles.cards}>
            {history.map(({ date, entries }) => {
              const totalPp = entries.reduce((a, e) => a + (e.to - e.from), 0);
              const isToday = date === today;
              const dayLabel = isToday
                ? `${strings.today} · ${hijriLine(lang).split('·')[1]?.trim() ?? ''}`
                : new Intl.DateTimeFormat(locOf(lang), { weekday: 'short', day: 'numeric', month: 'short' }).format(noon(date));
              const dayAwrad = AWRAD_DEFS.filter((a) => wirdDoneOn(a.key, date));
              return (
                <View key={date} style={styles.logCard}>
                  <View style={[styles.logCardTop, { flexDirection: row(isRTL) }]}>
                    <Text style={[styles.logDay, isToday && styles.logDayToday]}>{dayLabel}</Text>
                    <Text style={styles.logTotal}>{digits(totalPp, lang)} {ib(lang, 'pp')}</Text>
                  </View>
                  <View style={styles.logEntries}>
                    {entries.map((e, i) => (
                      <View key={i} style={[styles.logEntry, { flexDirection: row(isRTL) }]}>
                        <View style={styles.logDot} />
                        <Text style={[styles.logName, { textAlign: textStart(isRTL) }]} numberOfLines={1}>{e.book !== undefined ? bookName(e.book) : ib(lang, e.key)}</Text>
                        <Text style={styles.logRange}>{digits(e.from, lang)}{arrow}{digits(e.to, lang)}</Text>
                        <Text style={styles.logPp}>+{digits(e.to - e.from, lang)}</Text>
                      </View>
                    ))}
                  </View>
                  {dayAwrad.length > 0 ? (
                    <View style={[styles.logChips, { flexDirection: row(isRTL) }]}>
                      {dayAwrad.map((a) => (
                        <Text key={a.key} style={styles.logChip}>{ib(lang, `${a.key}Short`)}</Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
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
  corpusFoot: { alignItems: 'center', justifyContent: 'space-between' },
  corpusLine: { fontSize: fs(11), fontFamily: ff('500'), color: colors.muted },
  booksToggle: { fontSize: fs(11), fontFamily: ff('700'), color: colors.green },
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
  awradStreak: { fontSize: fs(10.5), fontFamily: ff('500'), color: colors.faint },

  empty: { fontSize: fs(12.5), fontFamily: ff('500'), color: colors.muted2, paddingVertical: 6 },
  logCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: CARD_BORDER, borderRadius: 16, padding: 12, gap: 9 },
  logCardTop: { alignItems: 'baseline', justifyContent: 'space-between' },
  logDay: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.ink },
  logDayToday: { color: colors.green },
  logTotal: { fontSize: fs(10.5), fontFamily: ff('600'), color: colors.faint },
  logEntries: { gap: 6 },
  logEntry: { alignItems: 'center', gap: 9 },
  logDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.green },
  logName: { flex: 1, fontSize: fs(12), fontFamily: ff('600'), color: colors.ink },
  logRange: { fontSize: fs(11), fontFamily: ff('600'), color: colors.muted },
  logPp: { fontSize: fs(10), fontFamily: ff('700'), color: colors.green, backgroundColor: colors.tint, paddingVertical: 2, paddingHorizontal: 7, borderRadius: 8, overflow: 'hidden' },
  logChips: { flexWrap: 'wrap', gap: 5, marginTop: 1, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.hairline2 },
  logChip: { fontSize: fs(10), fontFamily: ff('600'), color: '#3E5B4E', backgroundColor: colors.tint, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, overflow: 'hidden' },
});
