/**
 * Consistency card — a 35-day view of ibadah activity, from the real reading log +
 * completion history (no faked data; it fills in as you log). Three toggle views:
 *  • Chain   — a dot per day, linked while the streak holds
 *  • Pages   — stacked daily bars by stream (Risale / Qurʾān / Ḥizb) + totals
 *  • Heat    — a GitHub-style weekday × week heatmap by how much you did that day
 * Tap any day to see what was read + which awrād were kept. From Nidham.dc.html.
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { amiri, colors, ff, fs } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { ib, ibt } from '../i18n/ibadahStrings';
import { digits, type Lang } from '../i18n/strings';
import { addDays, weekdayIndex } from '../utils/dates';
import { CURSOR_DEFS, RISALE_BOOKS, RISALE_TOTAL, risaleReadSoFar, type BinaryDef, type ReadingEntry } from '../data/ibadah';
import { readingDoneOn } from '../data/wird';
import { activeReadings, risaleDonePages, risaleOrderOf } from '../data/readingsSetup';

const WINDOW = 35;
const GROUP_COLOR = { risale: colors.green, quran: '#6E947F', other: '#C7D6CD' } as const;
type Group = keyof typeof GROUP_COLOR;
const groupOf = (e: ReadingEntry): Group => (e.book !== undefined ? 'risale' : e.key === 'hizb' ? 'other' : 'quran');

const heatColor = (v: number, total: number) => {
  const r = v / Math.max(1, total);
  return v === 0 ? '#EFEBE1' : r <= 0.3 ? '#D3DED7' : r <= 0.5 ? '#A8C2B4' : r <= 0.7 ? '#6E947F' : r < 1 ? '#43705C' : colors.green;
};
const locOf = (lang: Lang) => (lang === 'ar' ? 'ar-SA' : lang === 'tr' ? 'tr-TR' : 'en-US');
const noon = (iso: string) => new Date(`${iso}T12:00:00Z`);
const WEEKDAYS: Record<Lang, string[]> = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  tr: ['P', 'P', 'S', 'Ç', 'P', 'C', 'C'],
  ar: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'],
};

interface Day {
  date: string;
  entries: ReadingEntry[];
  quranDone: BinaryDef[];
  awrad: BinaryDef[];
  v: number; // items done, 0–DAILY_ITEMS
  kept: boolean;
  pp: number;
  risale: number;
  quran: number;
  other: number;
}

export function ConsistencyCard() {
  const { lang, isRTL, strings } = useI18n();
  const { readingLog, wirdDoneOn, ibadahCursors, readingsSetup } = useStore();
  const { cursors: CURSOR_ORDER, quran: QURAN_DEFS, awrad: AWRAD_DEFS, total: DAILY_ITEMS } = activeReadings(readingsSetup);
  const today = useStore().today;
  const [view, setView] = useState<'chain' | 'bars' | 'heat'>('heat');
  const [selIdx, setSelIdx] = useState(WINDOW - 1); // default: today

  // Build the 35-day window from real data (cheap; recomputes each render so it reacts
  // to logging + awrād toggles).
  const days: Day[] = [];
  for (let i = 0; i < WINDOW; i++) {
    const date = addDays(today, i - (WINDOW - 1));
    // Cevşen is counted in parts, so its entries stay out of the page totals.
    const entries = readingLog.filter((e) => e.date === date && CURSOR_DEFS[e.key]?.unit !== 'part');
    const quranDone = QURAN_DEFS.filter((a) => wirdDoneOn(a.key, date));
    const awrad = AWRAD_DEFS.filter((a) => wirdDoneOn(a.key, date));
    const v = CURSOR_ORDER.filter((k) => readingDoneOn(readingLog, k, date, readingsSetup)).length + quranDone.length + awrad.length;
    const grp = (g: Group) => entries.reduce((a, e) => a + (groupOf(e) === g ? e.to - e.from : 0), 0);
    days.push({ date, entries, quranDone, awrad, v, kept: v >= 1 || entries.length > 0, pp: entries.reduce((a, e) => a + (e.to - e.from), 0), risale: grp('risale'), quran: grp('quran'), other: grp('other') });
  }

  let streak = 0;
  for (let i = WINDOW - 1; i >= 0 && days[i].kept; i--) streak++;
  let best = 0;
  let run = 0;
  for (const d of days) { run = d.kept ? run + 1 : 0; if (run > best) best = run; }
  const keptCount = days.filter((d) => d.kept).length;
  const winPp = days.reduce((a, d) => a + d.pp, 0);
  const risalePp = days.reduce((a, d) => a + d.risale, 0);
  const risaleAvg = Math.round(risalePp / WINDOW);
  const corpusRead = risaleReadSoFar(ibadahCursors.risale, risaleOrderOf(readingsSetup)) + risaleDonePages(readingsSetup);
  const corpusLeftDays = Math.max(1, Math.ceil((RISALE_TOTAL - corpusRead) / Math.max(1, risaleAvg)));
  const maxPp = Math.max(1, ...days.map((d) => d.pp));

  const isBars = view === 'bars';
  const headNum = isBars ? risalePp : streak;
  const headLabel = isBars ? ib(lang, 'kulliyatPages') : ib(lang, 'unbroken');
  const headSub = isBars
    ? `${digits(risaleAvg, lang)} ${ib(lang, 'pp')} ${ib(lang, 'perDay')} · ${digits(winPp, lang)} ${ib(lang, 'allStreams')}`
    : `${ib(lang, 'best')} ${digits(best, lang)} · ${digits(keptCount, lang)}/${digits(WINDOW, lang)} ${ib(lang, 'kept')}`;

  // heatmap: calendar-align by real weekday (Sun-first), pad the leading blanks
  const lead = weekdayIndex(days[0].date);
  const cells: (number | null)[] = [...Array(lead).fill(null), ...days.map((_, i) => i)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let r = 0; r * 7 < cells.length; r++) weeks.push(cells.slice(r * 7, r * 7 + 7));

  const sel = days[selIdx];
  const selIsToday = sel.date === today;
  const selLabel = selIsToday
    ? strings.today
    : new Intl.DateTimeFormat(locOf(lang), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(noon(sel.date));
  const bookName = (i: number) => (lang === 'ar' ? RISALE_BOOKS[i]?.ar : RISALE_BOOKS[i]?.name) ?? '';
  const arrow = lang === 'ar' ? ' ← ' : ' → ';

  const tab = (label: string, on: boolean, onPress: () => void) => (
    <Pressable onPress={onPress} style={[styles.tab, on && styles.tabOn]}><Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text></Pressable>
  );

  return (
    <View>
      <View style={[styles.head, { flexDirection: row(isRTL) }]}>
        <Text style={styles.headTitle}>{ib(lang, 'history')}</Text>
        <Text style={styles.headHint}>{ib(lang, 'historyHint')}</Text>
      </View>

      <View style={styles.card}>
        {/* stat + view toggle */}
        <View style={[styles.statRow, { flexDirection: row(isRTL) }]}>
          <View style={styles.stat}>
            <View style={[styles.statNumRow, { flexDirection: row(isRTL) }]}>
              <Text style={styles.statNum}>{digits(headNum, lang)}</Text>
              <Text style={styles.statLabel}>{headLabel}</Text>
            </View>
            <Text style={styles.statSub}>{headSub}</Text>
          </View>
          <View style={[styles.tabs, { flexDirection: row(isRTL) }]}>
            {tab(ib(lang, 'viewChain'), view === 'chain', () => setView('chain'))}
            {tab(ib(lang, 'viewBars'), isBars, () => setView('bars'))}
            {tab(ib(lang, 'viewHeat'), view === 'heat', () => setView('heat'))}
          </View>
        </View>

        {/* CHAIN */}
        {view === 'chain' ? (
          <View style={[styles.chain, { flexDirection: row(isRTL) }]}>
            {days.map((d, i) => (
              <Pressable key={i} onPress={() => setSelIdx(i)} style={styles.chainCell}>
                {i > 0 ? <View style={[styles.link, { backgroundColor: d.kept && days[i - 1].kept ? '#A9C3B5' : colors.ringTrack }]} /> : null}
                <View style={[styles.dot, { width: d.v === 0 ? 4 : 6, height: d.v === 0 ? 4 : 6, backgroundColor: d.v === 0 ? '#DDD6C6' : d.kept ? colors.green : '#B7CCC0' }, i === selIdx && styles.ringSel]} />
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* PAGES (bars) */}
        {isBars ? (
          <>
            <View style={[styles.bars, { flexDirection: row(isRTL) }]}>
              {days.map((d, i) => (
                <Pressable key={i} onPress={() => setSelIdx(i)} style={[styles.bar, i === selIdx && styles.barSel]}>
                  <View style={{ height: Math.round((d.other / maxPp) * 46), backgroundColor: GROUP_COLOR.other }} />
                  <View style={{ height: Math.round((d.quran / maxPp) * 46), backgroundColor: GROUP_COLOR.quran }} />
                  <View style={{ height: Math.round((d.risale / maxPp) * 46), backgroundColor: GROUP_COLOR.risale }} />
                </Pressable>
              ))}
            </View>
            <View style={[styles.legend, { flexDirection: row(isRTL) }]}>
              {([['risale', 'gRisale'], ['quran', 'gQuran'], ['other', 'gOther']] as const).map(([g, key]) => (
                <View key={g} style={[styles.legendItem, { flexDirection: row(isRTL) }]}>
                  <View style={[styles.legendSwatch, { backgroundColor: GROUP_COLOR[g] }]} />
                  <Text style={styles.legendLabel}>{ib(lang, key)}</Text>
                  <Text style={styles.legendVal}>{digits(days.reduce((a, d) => a + d[g], 0), lang)}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {/* HEAT */}
        {view === 'heat' ? (
          <View style={styles.heat}>
            <View style={[styles.heatWd, { flexDirection: row(isRTL) }]}>
              {WEEKDAYS[lang].map((w, i) => (<Text key={i} style={styles.wd}>{w}</Text>))}
            </View>
            {weeks.map((wk, wi) => (
              <View key={wi} style={[styles.heatRow, { flexDirection: row(isRTL) }]}>
                {wk.map((idx, ci) => (
                  <Pressable
                    key={ci}
                    disabled={idx === null}
                    onPress={() => idx !== null && setSelIdx(idx)}
                    style={[styles.heatCell, { backgroundColor: idx === null ? 'transparent' : heatColor(days[idx].v, DAILY_ITEMS) }, idx === selIdx && styles.ringSel]}
                  />
                ))}
              </View>
            ))}
          </View>
        ) : null}

        {/* scale */}
        <View style={[styles.scale, { flexDirection: row(isRTL) }]}>
          <Text style={styles.scaleText}>{ib(lang, 'fiveWeeks')}</Text>
          <Text style={styles.scaleText}>{ib(lang, 'todayWord')}</Text>
        </View>
        {isBars ? <Text style={styles.pace}>{ib(lang, 'finishIn')}{digits(corpusLeftDays, lang)} {ib(lang, 'daysWord')}</Text> : null}

        {/* selected day */}
        <View style={styles.selPanel}>
          <View style={[styles.selTop, { flexDirection: row(isRTL) }]}>
            <Text style={[styles.selLabel, selIsToday && styles.selLabelToday]}>{selLabel}</Text>
            <Text style={styles.selTotal}>{digits(sel.pp, lang)} {ib(lang, 'pp')}</Text>
          </View>
          {sel.entries.length === 0 && sel.quranDone.length === 0 && sel.awrad.length === 0 ? (
            <Text style={styles.selEmpty}>{ib(lang, 'nothingLogged')}</Text>
          ) : (
            <>
              {sel.entries.length > 0 ? (
                <View style={styles.selEntries}>
                  {sel.entries.map((e, i) => (
                    <View key={i} style={[styles.selEntry, { flexDirection: row(isRTL) }]}>
                      <View style={[styles.selDot, { backgroundColor: GROUP_COLOR[groupOf(e)] }]} />
                      <Text style={[styles.selName, { textAlign: textStart(isRTL) }]} numberOfLines={1}>{e.book !== undefined ? bookName(e.book) : ib(lang, e.key)}</Text>
                      <Text style={styles.selRange}>{digits(e.from, lang)}{arrow}{digits(e.to, lang)}</Text>
                      <Text style={styles.selPp}>+{digits(e.to - e.from, lang)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {sel.quranDone.length > 0 ? (
                <View style={[styles.selChips, { flexDirection: row(isRTL) }]}>
                  <Text style={styles.chipLabel}>{ib(lang, 'quranLabel')}</Text>
                  {sel.quranDone.map((a) => (<Text key={a.key} style={styles.selChip}>{ib(lang, `${a.key}Short`)}</Text>))}
                </View>
              ) : null}
              {sel.awrad.length > 0 ? (
                <View style={[styles.selChips, { flexDirection: row(isRTL) }]}>
                  <Text style={styles.chipLabel}>{ib(lang, 'awradLabel')}</Text>
                  {sel.awrad.map((a) => (<Text key={a.key} style={styles.selChip}>{ib(lang, `${a.key}Short`)}</Text>))}
                </View>
              ) : null}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'baseline', justifyContent: 'space-between', marginTop: 22, marginBottom: 9 },
  headTitle: { fontSize: fs(15), fontFamily: ff('700'), color: colors.ink },
  headHint: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.muted2 },

  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border2, borderRadius: 18, padding: 15, gap: 0 },
  statRow: { alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  stat: { gap: 5 },
  statNumRow: { alignItems: 'baseline', gap: 7 },
  statNum: { fontSize: fs(29), fontFamily: ff('700'), color: colors.green, lineHeight: 30 },
  statLabel: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted },
  statSub: { fontSize: fs(10.5), fontFamily: ff('600'), color: colors.faint },
  tabs: { gap: 2, backgroundColor: '#F7F4ED', borderWidth: 1, borderColor: colors.border2, borderRadius: 11, padding: 2 },
  tab: { paddingVertical: 5, paddingHorizontal: 8, borderRadius: 9 },
  tabOn: { backgroundColor: colors.green },
  tabText: { fontSize: fs(10), fontFamily: ff('700'), color: colors.slate },
  tabTextOn: { color: colors.white },

  chain: { alignItems: 'center', height: 24, marginTop: 16 },
  chainCell: { flex: 1, height: 24, alignItems: 'center', justifyContent: 'center' },
  link: { position: 'absolute', top: 11, left: 0, right: 0, height: 2 },
  dot: { borderRadius: 5 },
  ringSel: { borderWidth: 1.7, borderColor: colors.ink },

  bars: { alignItems: 'flex-end', gap: 2, height: 52, marginTop: 16, borderBottomWidth: 1, borderBottomColor: colors.ringTrack },
  bar: { flex: 1, justifyContent: 'flex-end', height: '100%', overflow: 'hidden', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  barSel: { backgroundColor: '#F1EDE3' },
  legend: { gap: 12, flexWrap: 'wrap', marginTop: 9 },
  legendItem: { alignItems: 'center', gap: 5 },
  legendSwatch: { width: 7, height: 7, borderRadius: 2 },
  legendLabel: { fontSize: fs(10), fontFamily: ff('600'), color: colors.muted },
  legendVal: { fontSize: fs(10), fontFamily: ff('700'), color: colors.ink },

  heat: { marginTop: 14, gap: 4 },
  heatWd: { gap: 4 },
  wd: { flex: 1, textAlign: 'center', fontSize: fs(9), fontFamily: ff('700'), color: colors.nodeUpGlyph },
  heatRow: { gap: 4 },
  heatCell: { flex: 1, aspectRatio: 1, borderRadius: 5 },

  scale: { justifyContent: 'space-between', marginTop: 8 },
  scaleText: { fontSize: fs(9.5), fontFamily: ff('500'), color: colors.nodeUpGlyph },
  pace: { fontSize: fs(10.5), fontFamily: ff('600'), color: colors.muted, marginTop: 9 },

  selPanel: { marginTop: 13, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1EDE3', gap: 10 },
  selTop: { alignItems: 'baseline', justifyContent: 'space-between' },
  selLabel: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.ink },
  selLabelToday: { color: colors.green },
  selTotal: { fontSize: fs(10.5), fontFamily: ff('600'), color: colors.faint },
  selEmpty: { fontSize: fs(12), fontFamily: ff('500'), color: colors.muted2 },
  selEntries: { gap: 6 },
  selEntry: { alignItems: 'center', gap: 9 },
  selDot: { width: 5, height: 5, borderRadius: 3 },
  selName: { flex: 1, fontSize: fs(12), fontFamily: ff('600'), color: colors.ink },
  selRange: { fontSize: fs(11), fontFamily: ff('600'), color: colors.muted },
  selPp: { fontSize: fs(10), fontFamily: ff('700'), color: colors.green, backgroundColor: colors.tint, paddingVertical: 2, paddingHorizontal: 7, borderRadius: 8, overflow: 'hidden' },
  selChips: { alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  chipLabel: { fontSize: fs(9), fontFamily: ff('700'), letterSpacing: 0.5, color: colors.nodeUpGlyph, marginEnd: 2 },
  selChip: { fontSize: fs(10), fontFamily: ff('600'), color: '#3E5B4E', backgroundColor: colors.tint, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, overflow: 'hidden' },
});
