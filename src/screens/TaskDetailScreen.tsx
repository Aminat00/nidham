/**
 * Task detail — edit a task: rename, choose the day, choose the prayer window (an inline
 * expanding picker showing each window's real time range), optionally pin an exact time
 * when it's "anytime", then Save / Mark done, with Unschedule + Delete stepped down to
 * quiet text. Redesigned from Nidham Task Detail.dc.html. Full-screen modal.
 */

import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDownIcon, CheckIcon, FolderIcon } from '../components/Icons';
import { amiri, colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart, writingDirection } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { usePrayerTimes } from '../data/PrayerTimesContext';
import { t as fmt, AREA_LABEL, digits } from '../i18n/strings';
import { addDays } from '../utils/dates';
import { PRAYER_NAMES, type PrayerKey } from '../data/prayers';
import { PRAYER_TIMES } from '../data/demo';
import type { Item, Window, Energy } from '../types/item';

type DayMode = 'today' | 'tomorrow' | 'pick';
/** The windows offered here — the five prayers plus "anytime". */
type PickWindow = PrayerKey | 'anytime';
const PICK_ORDER: PickWindow[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'anytime'];
const NEXT: Record<PrayerKey, PrayerKey> = { tahajjud: 'fajr', fajr: 'dhuhr', dhuhr: 'asr', asr: 'maghrib', maghrib: 'isha', isha: 'fajr', witr: 'fajr' };

function modeFor(date: string, today: string): DayMode {
  if (date === today) return 'today';
  if (date === addDays(today, 1)) return 'tomorrow';
  return 'pick';
}

/** Map any stored Window onto one of the picker's options (day-part words → anytime). */
function toPick(w: Window): PickWindow {
  return w === 'fajr' || w === 'dhuhr' || w === 'asr' || w === 'maghrib' || w === 'isha' ? w : 'anytime';
}

export function TaskDetailScreen({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { strings, lang, isRTL } = useI18n();
  const { getItem, scheduleItem, unschedule, deleteItem, toggleDone, renameItem, today } = useStore();
  const { live } = usePrayerTimes();
  const times = live?.times ?? PRAYER_TIMES;
  const item = getItem(taskId);

  const [draftTitle, setDraftTitle] = useState(item?.title ?? '');
  const [selectedDate, setSelectedDate] = useState(item?.day ?? today);
  const [dayMode, setDayMode] = useState<DayMode>(modeFor(item?.day ?? today, today));
  const [win, setWin] = useState<PickWindow>(toPick(item?.window ?? 'anytime'));
  const [open, setOpen] = useState(false);
  const [exactOn, setExactOn] = useState(Boolean(item?.time));
  const [selectedTime, setSelectedTime] = useState(item?.time ?? '');

  // Project + phase context (only for a project's step).
  const projectCtx = useMemo(() => {
    if (!item?.parentId) return null;
    const milestone = getItem(item.parentId);
    const project = milestone?.parentId ? getItem(milestone.parentId) : undefined;
    if (!project) return null;
    return { title: project.title };
  }, [item, getItem]);

  const dg = (t: string) => t.replace(/\d/g, (d) => digits(d, lang)); // localize digits in a time string
  const range = (k: PrayerKey): string =>
    k === 'isha' ? `${strings.after.replace(' {prayer}', '')} ${PRAYER_NAMES.isha[lang]}`.trim() : `${dg(times[k as keyof typeof times])} – ${dg(times[NEXT[k] as keyof typeof times])}`;
  const winLabel = (k: PickWindow): string => (k === 'anytime' ? strings.anytimeToday : PRAYER_NAMES[k][lang]);

  const isAnytime = win === 'anytime';
  const selLabel = isAnytime
    ? strings.anytimeToday
    : win === 'isha'
      ? `${strings.after.replace(' {prayer}', '')} ${PRAYER_NAMES.isha[lang]}`.trim()
      : `${PRAYER_NAMES[win][lang]} → ${PRAYER_NAMES[NEXT[win]][lang]}`;
  const selSub = isAnytime ? strings.noFixedWindow : range(win as PrayerKey);
  const selAr = isAnytime ? '' : PRAYER_NAMES[win as PrayerKey].ar;

  const energyLabel = (e?: Energy) => (e === 'deep' ? strings.energyDeep : e === 'admin' ? strings.energyAdmin : strings.energyLight);

  const selectMode = (mode: DayMode) => {
    if (mode === 'today') setSelectedDate(today);
    else if (mode === 'tomorrow') setSelectedDate(addDays(today, 1));
    setDayMode(mode);
  };

  const pickWindow = (k: PickWindow) => {
    setWin(k);
    setOpen(false);
    if (k !== 'anytime') { setExactOn(false); setSelectedTime(''); } // the window anchors it
  };

  const timeValid = /^([01]\d|2[0-3]):[0-5]\d$/.test(selectedTime);
  const saveDisabled = isAnytime && exactOn && !timeValid;

  const handleSave = () => {
    if (saveDisabled) return;
    const time = isAnytime && exactOn && timeValid ? selectedTime : null;
    scheduleItem(taskId, { date: selectedDate, window: win as Window, time });
    onClose();
  };

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Pressable onPress={onPress} style={[styles.dayChip, on && styles.dayChipOn]} accessibilityRole="button">
      <Text style={[styles.dayChipText, on && styles.dayChipTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={[styles.top, { flexDirection: row(isRTL) }]}>
        <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
        <Text style={styles.kicker}>{strings.editTaskKicker.toUpperCase()}</Text>
      </View>

      {!item ? (
        <View style={styles.content} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* project context */}
          {projectCtx ? (
            <View style={[styles.projCtx, { flexDirection: row(isRTL) }]}>
              <View style={styles.projIcon}><FolderIcon size={12} color={colors.green} /></View>
              <Text style={styles.projTitle} numberOfLines={1}>{projectCtx.title}</Text>
            </View>
          ) : null}

          {/* title */}
          <TextInput
            value={draftTitle}
            onChangeText={setDraftTitle}
            onBlur={() => renameItem(taskId, draftTitle)}
            multiline
            style={[styles.title, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}
          />

          {/* meta chips */}
          <View style={[styles.metaRow, { flexDirection: row(isRTL) }]}>
            <View style={[styles.energyChip, { flexDirection: row(isRTL) }]}>
              <View style={styles.energyDot} />
              <Text style={styles.energyText}>{energyLabel(item.energy)}</Text>
            </View>
            {item.area ? (
              <View style={styles.areaChip}><Text style={styles.areaChipText}>{AREA_LABEL[lang][item.area]}</Text></View>
            ) : null}
          </View>

          {item.timeContext ? (
            <Text style={[styles.context, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{fmt(strings.youSaid, { text: item.timeContext })}</Text>
          ) : null}

          {/* WHICH DAY */}
          <Text style={[styles.sectionLabel, { textAlign: textStart(isRTL) }]}>{strings.whichDay.toUpperCase()}</Text>
          <View style={[styles.dayRow, { flexDirection: row(isRTL) }]}>
            {chip(strings.today, dayMode === 'today', () => selectMode('today'))}
            {chip(strings.tomorrow, dayMode === 'tomorrow', () => selectMode('tomorrow'))}
            {chip(strings.pickDate, dayMode === 'pick', () => selectMode('pick'))}
          </View>
          {dayMode === 'pick' ? (
            <View style={[styles.stepperRow, { flexDirection: row(isRTL) }]}>
              <Pressable onPress={() => setSelectedDate((d) => addDays(d, -1))} style={styles.stepBtn} accessibilityLabel={strings.prevDay}><Text style={styles.stepBtnText}>−1</Text></Pressable>
              <Text style={styles.stepperDate}>{selectedDate}</Text>
              <Pressable onPress={() => setSelectedDate((d) => addDays(d, 1))} style={styles.stepBtn} accessibilityLabel={strings.nextDay}><Text style={styles.stepBtnText}>+1</Text></Pressable>
            </View>
          ) : null}

          {/* PRAYER WINDOW */}
          <Text style={[styles.sectionLabel, { textAlign: textStart(isRTL) }]}>{strings.prayerWindowSection.toUpperCase()}</Text>
          <Pressable onPress={() => setOpen((o) => !o)} style={[styles.selRow, { flexDirection: row(isRTL) }]} accessibilityRole="button">
            <View style={[styles.selDot, isAnytime && styles.selDotAny]} />
            <View style={styles.selMid}>
              <Text style={[styles.selLabel, { textAlign: textStart(isRTL) }]} numberOfLines={1}>{selLabel}</Text>
              <Text style={[styles.selSub, { textAlign: textStart(isRTL) }]} numberOfLines={1}>{selSub}</Text>
            </View>
            {selAr ? <Text style={styles.selAr}>{selAr}</Text> : null}
            <View style={open ? styles.caretUp : undefined}><ChevronDownIcon size={15} color={colors.muted2} /></View>
          </Pressable>

          {open ? (
            <View style={styles.pickerList}>
              {PICK_ORDER.map((k, i) => {
                const on = win === k;
                return (
                  <Pressable key={k} onPress={() => pickWindow(k)} style={[styles.pickRow, { flexDirection: row(isRTL) }, on && styles.pickRowOn, i < PICK_ORDER.length - 1 && styles.pickRowBorder]} accessibilityRole="button">
                    <View style={[styles.pickDot, on && styles.pickDotOn]} />
                    <Text style={[styles.pickName, on && styles.pickNameOn, { textAlign: textStart(isRTL) }]}>{winLabel(k)}</Text>
                    <Text style={styles.pickRange}>{k === 'anytime' ? strings.noFixedWindow.split('—')[0].trim() : range(k)}</Text>
                    {k !== 'anytime' ? <Text style={styles.pickAr}>{PRAYER_NAMES[k].ar}</Text> : null}
                    {on ? <CheckIcon size={13} color={colors.green} /> : <View style={{ width: 13 }} />}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* anytime → exact time card */}
          {isAnytime ? (
            <View style={styles.exactCard}>
              <View style={[styles.exactTop, { flexDirection: row(isRTL) }]}>
                <View style={styles.exactMid}>
                  <Text style={[styles.exactTitle, { textAlign: textStart(isRTL) }]}>{strings.pinExactTime}</Text>
                  <Text style={[styles.exactSub, { textAlign: textStart(isRTL) }]}>{exactOn ? strings.exactOnSub : strings.exactOffSub}</Text>
                </View>
                <Pressable onPress={() => setExactOn((v) => !v)} style={[styles.switchTrack, exactOn && styles.switchTrackOn]} accessibilityRole="switch" accessibilityState={{ checked: exactOn }}>
                  <View style={[styles.switchKnob, exactOn && styles.switchKnobOn]} />
                </Pressable>
              </View>
              {exactOn ? (
                <View style={[styles.exactInputRow, { flexDirection: row(isRTL) }]}>
                  <Text style={styles.exactInputLabel}>{strings.reminderTime}</Text>
                  <TextInput
                    value={selectedTime}
                    onChangeText={setSelectedTime}
                    placeholder="HH:mm"
                    placeholderTextColor={colors.faint}
                    maxLength={5}
                    keyboardType="numbers-and-punctuation"
                    style={styles.timeInput}
                  />
                </View>
              ) : null}
            </View>
          ) : (
            /* prayer-window hint */
            <View style={[styles.hintRow, { flexDirection: row(isRTL) }]}>
              <Text style={styles.hintStar}>✦</Text>
              <Text style={[styles.hintText, { textAlign: textStart(isRTL) }]}>{selSub} · {strings.windowHint}</Text>
            </View>
          )}

          {/* primary + secondary */}
          <Pressable onPress={handleSave} disabled={saveDisabled} style={[styles.primary, saveDisabled && styles.primaryDisabled]} accessibilityRole="button">
            <Text style={styles.primaryText}>{strings.saveChanges}</Text>
          </Pressable>
          <Pressable onPress={() => { toggleDone(taskId); onClose(); }} style={[styles.secondary, { flexDirection: row(isRTL) }]} accessibilityRole="button">
            <CheckIcon size={14} color={colors.green} />
            <Text style={styles.secondaryText}>{strings.markDone}</Text>
          </Pressable>

          {/* quiet destructive row */}
          <View style={[styles.destructiveRow, { flexDirection: row(isRTL) }]}>
            {item.day ? (
              <>
                <Pressable onPress={() => { unschedule(taskId); onClose(); }} hitSlop={6}><Text style={styles.unschedule}>{strings.unscheduleLabel}</Text></Pressable>
                <View style={styles.destructiveDot} />
              </>
            ) : null}
            <Pressable onPress={() => { deleteItem(taskId); onClose(); }} hitSlop={6}><Text style={styles.delete}>{strings.deleteTask}</Text></Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream, paddingHorizontal: space.screen },
  top: { alignItems: 'center', gap: 12, paddingTop: 8 },
  close: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: fs(15), fontFamily: ff('600'), color: colors.muted },
  kicker: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted2, letterSpacing: 1.4 },
  content: { paddingTop: 14, paddingBottom: 44, gap: 14 },

  projCtx: { alignSelf: 'flex-start', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 },
  projIcon: { width: 22, height: 22, borderRadius: 7, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  projTitle: { fontSize: fs(11.5), fontFamily: ff('700'), color: colors.green, maxWidth: 200 },

  title: { fontSize: fs(23), fontFamily: ff('800'), color: colors.ink, letterSpacing: -0.4, lineHeight: 30, padding: 0 },

  metaRow: { alignItems: 'center', gap: 9 },
  energyChip: { alignItems: 'center', gap: 7, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 },
  energyDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.green, borderWidth: 3, borderColor: colors.tint },
  energyText: { fontSize: fs(12), fontFamily: ff('600'), color: colors.ink },
  areaChip: { backgroundColor: colors.tint, borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 13 },
  areaChipText: { fontSize: fs(12), fontFamily: ff('600'), color: colors.green },
  context: { fontSize: fs(12.5), fontFamily: ff('500'), color: colors.muted },

  sectionLabel: { fontSize: fs(11), fontFamily: ff('700'), color: colors.muted2, letterSpacing: 1, marginTop: 10 },
  dayRow: { gap: 8 },
  dayChip: { flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  dayChipOn: { backgroundColor: colors.green, borderColor: colors.green },
  dayChipText: { fontSize: fs(13), fontFamily: ff('700'), color: colors.ink },
  dayChipTextOn: { color: colors.white },
  stepperRow: { alignItems: 'center', gap: 12 },
  stepBtn: { borderRadius: radius.inner, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.white },
  stepBtnText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.green },
  stepperDate: { flex: 1, textAlign: 'center', fontSize: fs(14), fontFamily: ff('600'), color: colors.ink },

  selRow: { alignItems: 'center', gap: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 },
  selDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.green, borderWidth: 3, borderColor: colors.tint },
  selDotAny: { backgroundColor: colors.muted2, borderColor: colors.border },
  selMid: { flex: 1, gap: 1 },
  selLabel: { fontSize: fs(14.5), fontFamily: ff('700'), color: colors.ink },
  selSub: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.muted2 },
  selAr: { fontFamily: amiri(), fontSize: fs(16), color: colors.faint },
  caretUp: { transform: [{ rotate: '180deg' }] },

  pickerList: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, overflow: 'hidden' },
  pickRow: { alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 15 },
  pickRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  pickRowOn: { backgroundColor: colors.tint },
  pickDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.checkBorder },
  pickDotOn: { backgroundColor: colors.green, borderWidth: 3, borderColor: colors.tint, width: 9, height: 9, borderRadius: 5 },
  pickName: { flex: 1, fontSize: fs(14), fontFamily: ff('700'), color: colors.ink },
  pickNameOn: { color: colors.ink },
  pickRange: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.muted2 },
  pickAr: { fontFamily: amiri(), fontSize: fs(15), color: colors.faint },

  exactCard: { backgroundColor: '#EDF2EE', borderWidth: 1, borderColor: '#DCE6DF', borderRadius: 16, padding: 15, gap: 13 },
  exactTop: { alignItems: 'center', gap: 11 },
  exactMid: { flex: 1, gap: 1 },
  exactTitle: { fontSize: fs(13.5), fontFamily: ff('700'), color: colors.ink },
  exactSub: { fontSize: fs(11.5), fontFamily: ff('500'), color: '#6E8579' },
  switchTrack: { width: 46, height: 27, borderRadius: 20, backgroundColor: '#C6D0C8', justifyContent: 'center', padding: 3 },
  switchTrackOn: { backgroundColor: colors.green },
  switchKnob: { width: 21, height: 21, borderRadius: 11, backgroundColor: colors.white, alignSelf: 'flex-start' },
  switchKnobOn: { alignSelf: 'flex-end' },
  exactInputRow: { alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#DCE6DF', paddingTop: 13 },
  exactInputLabel: { flex: 1, fontSize: fs(13), fontFamily: ff('600'), color: '#33564A' },
  timeInput: { minWidth: 84, textAlign: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: '#C6D6CB', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: fs(15), fontFamily: ff('700'), color: colors.green },

  hintRow: { alignItems: 'center', gap: 10, backgroundColor: '#EDF2EE', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 15 },
  hintStar: { fontSize: fs(14), color: colors.green },
  hintText: { flex: 1, fontSize: fs(12.5), fontFamily: ff('600'), color: '#33564A', lineHeight: 18 },

  primary: { marginTop: 8, backgroundColor: colors.green, borderRadius: 16, paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  primaryDisabled: { opacity: 0.5 },
  primaryText: { color: colors.white, fontSize: fs(15), fontFamily: ff('700') },
  secondary: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.green, borderRadius: 16, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', gap: 8 },
  secondaryText: { color: colors.green, fontSize: fs(14), fontFamily: ff('700') },

  destructiveRow: { alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8 },
  destructiveDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.checkBorder },
  unschedule: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.muted, paddingVertical: 8, paddingHorizontal: 12 },
  delete: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.rust, paddingVertical: 8, paddingHorizontal: 12 },
});
