/**
 * Inline month calendar for picking an arbitrary day — the "Pick a date" branch of Task
 * detail (Nidham Task Detail.dc.html). Month grid with a Gregorian ⇄ Hijri toggle, each
 * cell showing both numbers; past days are dimmed and unpickable; quick chips jump to the
 * weekend / next week / two weeks out; a summary line confirms the choice with its Hijri
 * date. Hijri is the real Umm al-Qurā calendar via Intl (same source as Today), not an
 * approximation. Self-contained: it owns the visible-month state; the parent only holds
 * the selected ISO date.
 */

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { amiri, colors, ff, fs, radius } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useSettings } from '../state/settings';
import { digits, t as fmt, type Lang } from '../i18n/strings';
import { addDays, dayDiff, weekdayIndex } from '../utils/dates';
import { CalendarIcon, ChevronLeftIcon } from './Icons';

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`; // m is 0-based
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const locOf = (lang: Lang) => (lang === 'ar' ? 'ar-SA' : lang === 'tr' ? 'tr-TR' : 'en-US');
const noon = (iso: string) => new Date(`${iso}T12:00:00Z`);

/** Localized Gregorian "Month Year" for the header. */
function gregMonthYear(y: number, m: number, lang: Lang): string {
  return new Intl.DateTimeFormat(locOf(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(noon(isoOf(y, m, 1)));
}

/** Hijri (Umm al-Qurā) parts for an ISO date. */
function hijriParts(iso: string, lang: Lang): { day: string; month: string; year: string } {
  const parts = new Intl.DateTimeFormat(`${locOf(lang)}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatToParts(noon(iso));
  const p: Record<string, string> = {};
  for (const part of parts) p[part.type] = part.value;
  return { day: p.day ?? '', month: p.month ?? '', year: p.year ?? '' };
}

/** Just the Hijri day-of-month number (localized), for a grid cell's sub-label. */
function hijriDay(iso: string, lang: Lang): string {
  return hijriParts(iso, lang).day;
}

interface Cell {
  iso: string | null;
  main: string;
  sub: string;
  selected: boolean;
  isToday: boolean;
  past: boolean;
}

export function MonthCalendar({ value, onChange, today }: { value: string; onChange: (iso: string) => void; today: string }) {
  const { lang, strings, isRTL } = useI18n();
  const [view, setView] = useState(() => ({ y: Number(value.slice(0, 4)), m: Number(value.slice(5, 7)) - 1 }));
  const { hijriOffset } = useSettings();
  const [cal, setCal] = useState<'greg' | 'hijri'>('greg');
  const hijriFirst = cal === 'hijri';

  const shiftMonth = (n: number) => setView((v) => { const d = new Date(Date.UTC(v.y, v.m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });

  /** Jump to an arbitrary date (quick chips) — moves both the selection and the visible month. */
  const jump = (iso: string) => { onChange(iso); setView({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) - 1 }); };

  const weekdayHeads = useMemo(() => {
    const f = new Intl.DateTimeFormat(locOf(lang), { weekday: 'narrow', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2024, 0, 1 + i)))); // 2024-01-01 is a Monday
  }, [lang]);

  const weeks = useMemo<Cell[][]>(() => {
    const { y, m } = view;
    const lead = (weekdayIndex(isoOf(y, m, 1)) + 6) % 7; // Monday-first
    const dim = daysInMonth(y, m);
    const cells: Cell[] = [];
    for (let i = 0; i < lead; i++) cells.push({ iso: null, main: '', sub: '', selected: false, isToday: false, past: false });
    for (let d = 1; d <= dim; d++) {
      const iso = isoOf(y, m, d);
      const hd = hijriDay(addDays(iso, hijriOffset), lang);
      cells.push({
        iso,
        main: hijriFirst ? hd : digits(String(d), lang),
        sub: hijriFirst ? digits(String(d), lang) : hd,
        selected: iso === value,
        isToday: iso === today,
        past: dayDiff(today, iso) < 0,
      });
    }
    while (cells.length % 7 !== 0) cells.push({ iso: null, main: '', sub: '', selected: false, isToday: false, past: false });
    const rows: Cell[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [view, value, today, lang, hijriFirst, hijriOffset]);

  const hijriHeader = useMemo(() => {
    const dim = daysInMonth(view.y, view.m);
    const a = hijriParts(addDays(isoOf(view.y, view.m, 1), hijriOffset), lang);
    const b = hijriParts(addDays(isoOf(view.y, view.m, dim), hijriOffset), lang);
    return a.month === b.month ? `${a.month} ${a.year}` : `${a.month} – ${b.month} ${b.year}`;
  }, [view, lang, hijriOffset]);

  const gregHeader = gregMonthYear(view.y, view.m, lang);

  // selected-day summary
  const selWeekday = new Intl.DateTimeFormat(locOf(lang), { weekday: 'long', timeZone: 'UTC' }).format(noon(value));
  const selDate = new Intl.DateTimeFormat(locOf(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(noon(value));
  const selHijri = (() => { const h = hijriParts(addDays(value, hijriOffset), lang); return `${h.day} ${h.month} ${h.year}${strings.ahSuffix}`; })();
  const diff = dayDiff(today, value);
  const rel = diff === 0 ? strings.today : diff === 1 ? strings.tomorrow : diff === -1 ? strings.yesterday
    : diff > 1 ? fmt(strings.inDaysTmpl, { n: digits(String(diff), lang) })
      : fmt(strings.daysAgoTmpl, { n: digits(String(-diff), lang) });

  const quick: { label: string; iso: string }[] = [
    { label: strings.calThisWeekend, iso: addDays(today, ((6 - weekdayIndex(today) + 7) % 7) || 7) }, // upcoming Saturday
    { label: strings.calNextWeek, iso: addDays(today, ((1 - weekdayIndex(today) + 7) % 7) || 7) },     // upcoming Monday
    { label: strings.calInTwoWeeks, iso: addDays(today, 14) },
  ];

  const seg = (label: string, on: boolean, onPress: () => void) => (
    <Pressable onPress={onPress} style={[styles.seg, on && styles.segOn]} accessibilityRole="button"><Text style={[styles.segText, on && styles.segTextOn]}>{label}</Text></Pressable>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        {/* header: prev · month · next */}
        <View style={[styles.header, { flexDirection: row(isRTL) }]}>
          <Pressable onPress={() => shiftMonth(-1)} style={styles.navBtn} accessibilityLabel={strings.prevDay}><ChevronLeftIcon size={14} color={colors.ink} style={isRTL ? styles.flip : undefined} /></Pressable>
          <View style={styles.headMid}>
            <Text style={styles.headMonth}>{hijriFirst ? hijriHeader : gregHeader}</Text>
            <Text style={styles.headSub}>{hijriFirst ? gregHeader : hijriHeader}</Text>
          </View>
          <Pressable onPress={() => shiftMonth(1)} style={styles.navBtn} accessibilityLabel={strings.nextDay}><ChevronLeftIcon size={14} color={colors.ink} style={isRTL ? undefined : styles.flip} /></Pressable>
        </View>

        {/* Gregorian / Hijri toggle */}
        <View style={styles.segWrap}>
          <View style={[styles.segGroup, { flexDirection: row(isRTL) }]}>
            {seg(strings.calGregorian, !hijriFirst, () => setCal('greg'))}
            {seg(strings.calHijri, hijriFirst, () => setCal('hijri'))}
          </View>
        </View>

        {/* weekday header */}
        <View style={[styles.weekRow, { flexDirection: row(isRTL) }]}>
          {weekdayHeads.map((w, i) => (<Text key={i} style={styles.dow}>{w}</Text>))}
        </View>

        {/* grid */}
        <View style={styles.grid}>
          {weeks.map((week, wi) => (
            <View key={wi} style={[styles.weekRow, { flexDirection: row(isRTL) }]}>
              {week.map((c, ci) => (
                <Pressable
                  key={ci}
                  disabled={!c.iso || c.past}
                  onPress={() => c.iso && onChange(c.iso)}
                  style={[styles.cell, c.isToday && styles.cellToday, c.selected && styles.cellSel]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.cellMain, c.past && styles.cellPast, c.selected && styles.cellSelText]}>{c.main}</Text>
                  {c.iso ? <Text style={[styles.cellSub, c.past && styles.cellPast, c.selected && styles.cellSelSub]}>{c.sub}</Text> : null}
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        {/* quick chips */}
        <View style={[styles.quickRow, { flexDirection: row(isRTL) }]}>
          {quick.map((q) => (
            <Pressable key={q.label} onPress={() => jump(q.iso)} style={styles.quick} accessibilityRole="button"><Text style={styles.quickText} numberOfLines={1}>{q.label}</Text></Pressable>
          ))}
        </View>
      </View>

      {/* selected summary */}
      <View style={[styles.summary, { flexDirection: row(isRTL) }]}>
        <CalendarIcon size={16} color={colors.green} />
        <Text style={[styles.summaryText, { textAlign: textStart(isRTL) }]} numberOfLines={1}>{selWeekday}, {selDate}</Text>
        <Text style={styles.summaryRel}>{rel}</Text>
      </View>
      <View style={[styles.hijriLine, { flexDirection: row(isRTL) }]}>
        <Text style={styles.hijriGlyph}>هـ</Text>
        <Text style={styles.hijriText}>{selHijri}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 7 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 16, gap: 12 },

  header: { alignItems: 'center', gap: 10 },
  navBtn: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  flip: { transform: [{ scaleX: -1 }] },
  headMid: { flex: 1, alignItems: 'center', gap: 1 },
  headMonth: { fontSize: fs(15), fontFamily: ff('700'), color: colors.ink },
  headSub: { fontSize: fs(10.5), fontFamily: ff('500'), color: colors.muted2 },

  segWrap: { alignItems: 'center' },
  segGroup: { gap: 3, backgroundColor: colors.cream, borderRadius: 20, padding: 3 },
  seg: { paddingVertical: 6, paddingHorizontal: 13, borderRadius: 18 },
  segOn: { backgroundColor: colors.green },
  segText: { fontSize: fs(10.5), fontFamily: ff('700'), color: colors.muted },
  segTextOn: { color: colors.white },

  weekRow: { gap: 3 },
  dow: { flex: 1, textAlign: 'center', fontSize: fs(9.5), fontFamily: ff('700'), color: colors.faint, paddingBottom: 2 },

  grid: { gap: 3 },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  cellToday: { backgroundColor: colors.tint, borderWidth: 1.5, borderColor: colors.checkCurrent },
  cellSel: { backgroundColor: colors.green },
  cellMain: { fontSize: fs(13.5), fontFamily: ff('700'), color: colors.ink, lineHeight: 16 },
  cellSub: { fontSize: fs(10), fontFamily: ff('700'), color: colors.green, lineHeight: 12, marginTop: 1 },
  cellPast: { color: colors.faint },
  cellSelText: { color: colors.white },
  cellSelSub: { color: 'rgba(255,255,255,0.85)' },

  quickRow: { gap: 7 },
  quick: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 11, backgroundColor: colors.cream },
  quickText: { fontSize: fs(11.5), fontFamily: ff('600'), color: colors.ink },

  summary: { alignItems: 'center', gap: 10, backgroundColor: colors.tint, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 15 },
  summaryText: { flex: 1, fontSize: fs(13), fontFamily: ff('700'), color: colors.green },
  summaryRel: { fontSize: fs(11), fontFamily: ff('600'), color: '#6E8579' },
  hijriLine: { alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  hijriGlyph: { fontFamily: amiri(), fontSize: fs(15), color: colors.green },
  hijriText: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted },
});
