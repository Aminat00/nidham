/**
 * Add or edit one rhythm: title, rule (set weekdays, or every N days since done), prayer
 * window, area and an optional note. A modal sheet styled like the window picker. RTL-aware.
 */

import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, ff, fs, radius } from '../theme/tokens';
import { row, textStart, writingDirection } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { AREA_LABEL, UI, WEEKDAYS, WINDOW_WORD, digits, t as fmt, type Lang } from '../i18n/strings';
import { prayerName, type PrayerKey } from '../data/prayers';
import { useStore } from '../state/store';
import type { Area, Window } from '../types/item';
import type { Rhythm } from '../data/rhythms';

const WINDOWS: Window[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'anytime'];
const AREAS: Area[] = ['chore', 'personal', 'admin', 'self-dev', 'spiritual', 'errand'];
const DAYS = [0, 1, 2, 3, 4, 5, 6];

const windowWord = (w: Window, lang: Lang) =>
  WINDOWS.includes(w) && w !== 'anytime' ? fmt(UI[lang].after, { prayer: prayerName(w as PrayerKey, lang) }) : WINDOW_WORD[lang].anytime;

/** "Sat · after Dhuhr", "every 14 days · Sat · anytime". */
export function rhythmWhen(r: Pick<Rhythm, 'rule' | 'window'>, lang: Lang): string {
  const day = (i: number) => WEEKDAYS[lang][i];
  const rule =
    r.rule.kind === 'weekdays'
      ? [...r.rule.days].sort().map(day).join(lang === 'ar' ? '، ' : ', ')
      : [fmt(UI[lang].everyDaysTmpl, { n: digits(r.rule.days, lang) }), ...(r.rule.weekday !== undefined ? [day(r.rule.weekday)] : [])].join(' · ');
  return `${rule} · ${windowWord(r.window, lang)}`;
}

/** `rhythm`: the one to edit, 'new' to add one, null when closed. */
export function RhythmSheet({ rhythm, onClose }: { rhythm: Rhythm | 'new' | null; onClose: () => void }) {
  const { strings, lang, isRTL } = useI18n();
  const { saveRhythm, deleteRhythm } = useStore();
  const editing = rhythm && rhythm !== 'new' ? rhythm : null;

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'weekdays' | 'every'>('weekdays');
  const [days, setDays] = useState<number[]>([]);
  const [every, setEvery] = useState('7');
  const [onDay, setOnDay] = useState<number | undefined>(undefined);
  const [win, setWin] = useState<Window>('anytime');
  const [area, setArea] = useState<Area>('chore');
  const [note, setNote] = useState('');

  // Fill the form each time the sheet opens.
  useEffect(() => {
    if (!rhythm) return;
    const r = editing;
    setTitle(r?.title ?? '');
    setKind(r?.rule.kind ?? 'weekdays');
    setDays(r?.rule.kind === 'weekdays' ? r.rule.days : []);
    setEvery(String(r?.rule.kind === 'every' ? r.rule.days : 7));
    setOnDay(r?.rule.kind === 'every' ? r.rule.weekday : undefined);
    setWin(r?.window ?? 'anytime');
    setArea(r?.area ?? 'chore');
    setNote(r?.note ?? '');
  }, [rhythm]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = parseInt(every, 10);
  const ruleOk = kind === 'weekdays' ? days.length > 0 : Number.isInteger(n) && n >= 1 && n <= 365;
  const canSave = title.trim().length > 0 && ruleOk;

  const save = () => {
    if (!canSave) return;
    saveRhythm({
      id: editing?.id,
      title,
      area,
      window: win,
      rule: kind === 'weekdays' ? { kind, days } : { kind, days: n, ...(onDay !== undefined ? { weekday: onDay } : {}) },
      note,
    });
    onClose();
  };

  const start = { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) } as const;
  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} style={[styles.chip, on && styles.chipOn]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
  const section = (label: string, body: React.ReactNode) => (
    <View style={styles.group}>
      <Text style={[styles.section, { textAlign: textStart(isRTL) }]}>{label.toUpperCase()}</Text>
      {body}
    </View>
  );
  const [everyPre, everyPost] = strings.everyDaysTmpl.split('{n}');

  return (
    <Modal visible={rhythm !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.group}>
              <Text style={[styles.kicker, { textAlign: textStart(isRTL) }]}>{(editing ? strings.editRhythm : strings.newRhythm).toUpperCase()}</Text>
              <TextInput value={title} onChangeText={setTitle} placeholder={strings.rhythmTitlePh} placeholderTextColor={colors.faint} style={[styles.input, styles.titleInput, start]} />
            </View>

            {section(strings.rhythmRepeats, <>
            <View style={[styles.chips, { flexDirection: row(isRTL) }]}>
              {chip('weekdays', strings.ruleWeekdays, kind === 'weekdays', () => setKind('weekdays'))}
              {chip('every', strings.ruleEvery, kind === 'every', () => setKind('every'))}
            </View>
            {kind === 'weekdays' ? (
              <View style={[styles.chips, { flexDirection: row(isRTL) }]}>
                {DAYS.map((d) => chip(`d${d}`, WEEKDAYS[lang][d], days.includes(d), () => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d]))))}
              </View>
            ) : (
              <>
                <View style={[styles.everyRow, { flexDirection: row(isRTL) }]}>
                  {everyPre.trim() ? <Text style={styles.everyWord}>{everyPre.trim()}</Text> : null}
                  <TextInput value={every} onChangeText={setEvery} keyboardType="number-pad" maxLength={3} style={[styles.input, styles.numInput]} accessibilityLabel={strings.ruleEvery} />
                  {everyPost.trim() ? <Text style={styles.everyWord}>{everyPost.trim()}</Text> : null}
                </View>
                <Text style={[styles.hint, start]}>{strings.everyHint}</Text>
                <Text style={[styles.subLabel, start]}>{strings.onSetDay}</Text>
                <View style={[styles.chips, { flexDirection: row(isRTL) }]}>
                  {DAYS.map((d) => chip(`o${d}`, WEEKDAYS[lang][d], onDay === d, () => setOnDay((cur) => (cur === d ? undefined : d))))}
                </View>
              </>
            )}
            </>)}

            {section(strings.prayerWindowSection, (
              <View style={[styles.chips, { flexDirection: row(isRTL) }]}>
                {WINDOWS.map((w) => chip(w, windowWord(w, lang), win === w, () => setWin(w)))}
              </View>
            ))}

            {section(strings.areaSection, (
              <View style={[styles.chips, { flexDirection: row(isRTL) }]}>
                {AREAS.map((a) => chip(a, AREA_LABEL[lang][a], area === a, () => setArea(a)))}
              </View>
            ))}

            {section(strings.rhythmNote, (
              <TextInput value={note} onChangeText={setNote} placeholder={strings.rhythmNotePh} placeholderTextColor={colors.faint} style={[styles.input, start]} />
            ))}

            <View style={styles.group}>
            <Pressable onPress={save} disabled={!canSave} style={[styles.primary, !canSave && styles.primaryOff]} accessibilityRole="button">
              <Text style={styles.primaryText}>{strings.save}</Text>
            </Pressable>
            <View style={[styles.quietRow, { flexDirection: row(isRTL) }]}>
              <Pressable onPress={onClose} hitSlop={6}><Text style={styles.cancel}>{strings.cancel}</Text></Pressable>
              {editing ? (
                <Pressable onPress={() => { deleteRhythm(editing.id); onClose(); }} hitSlop={6}><Text style={styles.delete}>{strings.delete}</Text></Pressable>
              ) : null}
            </View>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28,26,22,0.35)', justifyContent: 'center', paddingHorizontal: 18 },
  sheet: { backgroundColor: colors.cream, borderRadius: radius.card, maxHeight: '90%', overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  body: { padding: 18, gap: 18 },
  group: { gap: 9 },
  kicker: { fontSize: fs(12), fontFamily: ff('700'), color: colors.muted2, letterSpacing: 1.2 },
  section: { fontSize: fs(11), fontFamily: ff('700'), color: colors.muted2, letterSpacing: 1 },
  subLabel: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.inner, paddingHorizontal: 14, paddingVertical: 12, fontSize: fs(14), fontFamily: ff('600'), color: colors.ink },
  titleInput: { fontSize: fs(16), fontFamily: ff('700') },
  chips: { flexWrap: 'wrap', gap: 7 },
  chip: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.green, borderColor: colors.green },
  chipText: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.ink },
  chipTextOn: { color: colors.white },
  everyRow: { alignItems: 'center', gap: 10 },
  everyWord: { fontSize: fs(14), fontFamily: ff('600'), color: colors.ink },
  numInput: { width: 64, textAlign: 'center', fontSize: fs(15), fontFamily: ff('700'), color: colors.green },
  hint: { fontSize: fs(12), fontFamily: ff('500'), color: colors.muted },
  primary: { backgroundColor: colors.green, borderRadius: 16, paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  primaryOff: { opacity: 0.5 },
  primaryText: { color: colors.white, fontSize: fs(15), fontFamily: ff('700') },
  quietRow: { justifyContent: 'center', gap: 18 },
  cancel: { fontSize: fs(13), fontFamily: ff('600'), color: colors.muted, paddingVertical: 8, paddingHorizontal: 12 },
  delete: { fontSize: fs(13), fontFamily: ff('600'), color: colors.rust, paddingVertical: 8, paddingHorizontal: 12 },
});
