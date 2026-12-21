/**
 * Project detail — opened from the Tasks tab or a freshly-created plan. Shows the project
 * as milestones (collapsible) → steps rendered as tappable sub-task cards. Tapping a card
 * opens the shared Task detail (rename, schedule, mark done, delete). The current "start
 * here" step is highlighted and carries a "Do today". A scheduled step shows its day +
 * window inline. Delete (whole project) sits at the very bottom behind a confirm dialog.
 * A goal with no steps yet (a voice-captured shell) offers "Break it down": the project
 * interview on its title, whose plan then replaces the shell.
 */

import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WindowPicker } from '../components/WindowPicker';
import { CheckIcon, ChevronDownIcon } from '../components/Icons';
import { BackButton } from '../components/BackButton';
import { colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart, writingDirection } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { t as fmt, digits, WEEKDAYS, WINDOW_WORD } from '../i18n/strings';
import { weekdayIndex } from '../utils/dates';
import { prayerName, type PrayerKey } from '../data/prayers';
import type { Item, Window } from '../types/item';

const PRAYER_WINDOWS = new Set<Window>(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);

export function ProjectDetailScreen({
  projectId,
  onClose,
  onOpenTask,
  onBreakDown,
}: {
  projectId: string;
  onClose: () => void;
  onOpenTask: (id: string) => void;
  onBreakDown: (id: string, title: string) => void;
}) {
  const { strings, isRTL, lang } = useI18n();
  const {
    getItem,
    progressOf,
    projectMilestones,
    milestoneSteps,
    currentStepOf,
    toggleDone,
    scheduleToday,
    deleteProject,
    today,
  } = useStore();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const project = getItem(projectId);
  const milestones = projectMilestones(projectId);
  const current = currentStepOf(projectId);
  const prog = progressOf(projectId);

  const toggleCollapse = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const pick = (w: Window) => {
    if (pickerFor) scheduleToday(pickerFor, w);
    setPickerFor(null);
  };

  /** "Wed · ʿAsr · 15:00" — the day/window (+ exact time) a step is scheduled to. */
  const whenLabel = (s: Item): string => {
    const wd = s.day ? WEEKDAYS[lang][weekdayIndex(s.day)] : '';
    const w = PRAYER_WINDOWS.has(s.window)
      ? prayerName(s.window as PrayerKey, lang)
      : WINDOW_WORD[lang][s.window as 'morning' | 'afternoon' | 'evening' | 'anytime'] ?? '';
    const time = s.time ? ` · ${digits(s.time, lang)}` : '';
    return `${wd} · ${w}${time}`;
  };

  const doDelete = () => {
    setConfirming(false);
    deleteProject(projectId);
    onClose();
  };

  // "PROJECT · 0 / 11 STEPS" — the design folds progress into the kicker.
  const kicker = `${strings.projectChip} · ${fmt(strings.stepsOfLabel, {
    done: digits(prog.done, lang),
    total: digits(prog.total, lang),
  })}`.toUpperCase();

  // Phases past the one you're on render dimmed.
  const activePhase = Math.max(0, milestones.findIndex((m) => m.title === prog.milestoneTitle));

  return (
    <SafeAreaView style={styles.screen}>
      <View style={[styles.top, { flexDirection: row(isRTL) }]}>
        <BackButton onPress={onClose} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <Text style={[styles.kicker, { textAlign: textStart(isRTL) }]}>{kicker}</Text>
          <Text style={[styles.title, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{project?.title ?? ''}</Text>
        </View>

        {project && milestones.length === 0 && prog.total === 0 ? (
          <Pressable onPress={() => onBreakDown(project.id, project.title)} style={styles.breakDown} accessibilityRole="button">
            <Text style={styles.breakDownText}>{strings.breakItDown}</Text>
          </Pressable>
        ) : null}

        {milestones.map((m, phaseIndex) => {
          const isCollapsed = collapsed.has(m.id);
          const steps = milestoneSteps(m.id);
          const ahead = phaseIndex > activePhase; // a phase you haven't reached yet → dimmed
          return (
            <View key={m.id} style={styles.milestone}>
              <Pressable style={[styles.mHeader, { flexDirection: row(isRTL) }, ahead && styles.mHeaderAhead]} onPress={() => toggleCollapse(m.id)}>
                <View style={[styles.mDot, ahead && styles.mDotAhead]} />
                <Text style={[styles.mTitle, ahead && styles.mTitleAhead, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{m.title}</Text>
                <View style={!isCollapsed ? styles.chevUp : undefined}><ChevronDownIcon size={15} color={ahead ? colors.faint : colors.muted} /></View>
              </Pressable>

              {!isCollapsed && steps.length > 0 ? (
                <View style={styles.stepsRail}>
                  {steps.map((s) => {
                    const done = s.status === 'done';
                    const isCurrent = current?.id === s.id && !done;
                    const scheduledToday = s.day === today;
                    return (
                      <Pressable key={s.id} style={[styles.stepCard, isCurrent && styles.stepCardCurrent]} onPress={() => onOpenTask(s.id)} accessibilityRole="button">
                        <View style={[styles.stepTop, { flexDirection: row(isRTL) }]}>
                          <Pressable
                            onPress={() => toggleDone(s.id)}
                            style={[styles.checkbox, isCurrent && styles.checkboxCurrent, done && styles.checkboxOn]}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: done }}
                          >
                            {done ? <CheckIcon size={11} color={colors.white} /> : null}
                          </Pressable>
                          <View style={styles.stepBody}>
                            <Text style={[styles.stepText, done && styles.stepTextDone, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{s.title}</Text>
                            {s.note && !done ? (
                              <Text style={[styles.stepNote, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{s.note}</Text>
                            ) : null}
                          </View>
                        </View>

                        {!done ? (
                          <View style={[styles.stepMeta, { flexDirection: row(isRTL) }]}>
                            {isCurrent ? <Text style={styles.startHereTag}>{strings.startHere.toUpperCase()}</Text> : null}
                            {s.day ? <Text style={styles.stepWhen}>{whenLabel(s)}</Text> : null}
                            {isCurrent && !scheduledToday ? (
                              <Pressable onPress={() => setPickerFor(s.id)} style={styles.doToday}>
                                <Text style={styles.doTodayText}>{strings.doToday}</Text>
                              </Pressable>
                            ) : null}
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}

        <Pressable onPress={() => setConfirming(true)} style={styles.deleteButton} accessibilityRole="button" accessibilityLabel={strings.delete}>
          <Text style={styles.deleteButtonText}>{strings.delete}</Text>
        </Pressable>
      </ScrollView>

      <WindowPicker visible={pickerFor !== null} onSelect={pick} onClose={() => setPickerFor(null)} />

      <Modal visible={confirming} transparent animationType="fade" onRequestClose={() => setConfirming(false)}>
        <Pressable style={styles.backdrop} onPress={() => setConfirming(false)}>
          <Pressable style={styles.dialog} onPress={() => {}}>
            <Text style={[styles.dialogTitle, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{strings.deleteProjectTitle}</Text>
            <Text style={[styles.dialogBody, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{strings.deleteProjectBody}</Text>
            <View style={[styles.dialogActions, { flexDirection: row(isRTL) }]}>
              <Pressable onPress={() => setConfirming(false)} style={[styles.dialogBtn, styles.dialogCancel]} accessibilityRole="button">
                <Text style={styles.dialogCancelText}>{strings.cancel}</Text>
              </Pressable>
              <Pressable onPress={doDelete} style={[styles.dialogBtn, styles.dialogDelete]} accessibilityRole="button">
                <Text style={styles.dialogDeleteText}>{strings.delete}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream, paddingHorizontal: space.screen },
  top: { alignItems: 'center', justifyContent: 'flex-start', paddingTop: 8 },
  content: { paddingTop: 12, paddingBottom: 40, gap: 16 },
  head: { gap: 4 },
  kicker: { fontSize: fs(10), fontFamily: ff('600'), color: colors.muted2, letterSpacing: 1.2 },
  title: { fontSize: fs(22), fontFamily: ff('800'), color: colors.ink, letterSpacing: -0.4 },

  // Phase header — dot + title, dimmed once you're past the phase you're on.
  milestone: { gap: 8 },
  mHeader: { alignItems: 'center', gap: 9 },
  mHeaderAhead: { opacity: 0.7 },
  mDot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: colors.green },
  mDotAhead: { borderColor: colors.nodeUpGlyph },
  mTitle: { flex: 1, fontSize: fs(13.5), fontFamily: ff('700'), color: colors.ink },
  mTitleAhead: { color: colors.phaseDim },
  chevUp: { transform: [{ rotate: '180deg' }] },

  // Steps hang off a vertical rule under their phase (RTL-aware).
  stepsRail: { borderStartWidth: 2, borderStartColor: colors.border, marginStart: 5, paddingStart: 16, gap: 8 },
  stepCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.hairline, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, gap: 8 },
  stepCardCurrent: { backgroundColor: colors.tint, borderColor: colors.tint },
  stepTop: { alignItems: 'flex-start', gap: 10 },
  checkbox: { width: 19, height: 19, borderRadius: 6, borderWidth: 1.5, borderColor: colors.checkBorder, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkboxCurrent: { borderColor: colors.checkCurrent },
  checkboxOn: { backgroundColor: colors.green, borderColor: colors.green },
  stepBody: { flex: 1, gap: 4 },
  stepText: { fontSize: fs(13), fontFamily: ff('600'), color: colors.ink, lineHeight: 18 },
  stepNote: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.muted, lineHeight: 16 },
  stepTextDone: { color: colors.muted2, textDecorationLine: 'line-through' },
  stepMeta: { alignItems: 'center', gap: 8, marginStart: 29 },
  stepWhen: { fontSize: fs(10.5), fontFamily: ff('600'), color: colors.muted },
  startHereTag: { fontSize: fs(9), fontFamily: ff('700'), color: colors.white, backgroundColor: colors.green, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, letterSpacing: 0.4, overflow: 'hidden' },
  doToday: { borderWidth: 1, borderColor: colors.green, borderRadius: radius.inner, paddingHorizontal: 11, paddingVertical: 6 },
  doTodayText: { fontSize: fs(11.5), fontFamily: ff('700'), color: colors.green },
  breakDown: { backgroundColor: colors.green, borderRadius: radius.inner, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  breakDownText: { fontSize: fs(14), fontFamily: ff('700'), color: colors.white },
  deleteButton: { borderWidth: 1, borderColor: colors.rust, borderRadius: radius.inner, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  deleteButtonText: { fontSize: fs(14), fontFamily: ff('700'), color: colors.rust },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  dialog: { width: '100%', backgroundColor: colors.cream, borderRadius: radius.cardLg, padding: 20, gap: 12 },
  dialogTitle: { fontSize: fs(17), fontFamily: ff('800'), color: colors.ink },
  dialogBody: { fontSize: fs(13.5), fontFamily: ff('500'), color: colors.muted, lineHeight: 20 },
  dialogActions: { gap: 10, justifyContent: 'flex-end' },
  dialogBtn: { borderRadius: radius.inner, paddingHorizontal: 18, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' },
  dialogCancel: { borderWidth: 1, borderColor: colors.border },
  dialogCancelText: { fontSize: fs(14), fontFamily: ff('700'), color: colors.ink },
  dialogDelete: { backgroundColor: colors.rust },
  dialogDeleteText: { fontSize: fs(14), fontFamily: ff('700'), color: colors.white },
});
