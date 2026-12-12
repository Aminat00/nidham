/**
 * Screen 1 — Capture (talk to Nidham). You just speak or type. Triage routes each
 * capture: a small thing is filed straight into the Tasks backlog (or Today if you said
 * "today"); a big goal opens an inline, adaptive interview (capped at 3 answers) that
 * ends in a project — milestones → steps — added to Projects. The interview thread is
 * ephemeral; only the resulting task/project is saved.
 */

import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { DumpBox } from '../components/DumpBox';
import { ThinkingCard } from '../components/ThinkingCard';
import { FadeInView } from '../components/FadeInView';
import { ProfileButton } from '../components/ProfileButton';
import { CheckIcon } from '../components/Icons';
import { amiri, colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart, writingDirection } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { usePrayerTimes } from '../data/PrayerTimesContext';
import { runCaptureAgent } from '../agent/runCaptureAgent';
import { runProjectAgent } from '../agent/runProjectAgent';
import { fallbackProjectTurn } from '../agent/projectFallback';
import { runScheduleAgent } from '../agent/runScheduleAgent';
import type { ConversationTurn } from '../agent/projectContract';
import type { CaptureTask } from '../agent/captureContract';
import type { Window } from '../types/item';
import { PRAYER_TIMES } from '../data/demo';
import { useClock } from '../state/clock';
import { scheduleChipLabel } from '../utils/schedule';

type Entry =
  | { kind: 'user'; text: string }
  | { kind: 'agent'; text: string }
  | { kind: 'task'; taskId: string; title: string; whenText: string }
  | { kind: 'plan'; projectId: string; title: string; firstStep?: string };

/** Max answers before we force a plan (matches the agent's own cap). */
const MAX_ANSWERS = 3;

export function CaptureScreen({ onOpenProfile, onOpenProject, onOpenTask, breakdown, onBreakdownTaken }: {
  onOpenProfile: () => void;
  onOpenProject: (id: string) => void;
  onOpenTask: (id: string) => void;
  /** A goal shell to break down: the interview starts on its title; the plan replaces it. */
  breakdown?: { id: string; title: string } | null;
  onBreakdownTaken?: () => void;
}) {
  const { strings, isRTL, lang } = useI18n();
  const { addCaptureTask, createProject, deleteProject, scheduledItems, scheduleItem, getItem, today } = useStore();
  const { nowISO } = useClock();
  const { live } = usePrayerTimes();
  const times = live?.times ?? PRAYER_TIMES;

  const [thread, setThread] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const modeRef = useRef<'idle' | 'interview'>('idle');
  const convoRef = useRef<ConversationTurn[]>([]);
  const replaceRef = useRef<string | null>(null); // the goal shell the coming plan replaces

  /** Busy map for the schedule agent — every currently-scheduled item, day included. */
  const buildContext = () => ({
    now: nowISO(),
    lang,
    prayerTimes: times,
    existingItems: scheduledItems().map((i) => ({ id: i.id, title: i.title, window: i.window, day: i.day })),
  });

  const applyPlacements = (placements: { subtaskId: string; day: string; window: Window; time?: string }[]) => {
    for (const p of placements) scheduleItem(p.subtaskId, { date: p.day, window: p.window, time: p.time ?? null });
  };

  /** After a project plan lands, spread its subtasks across the near horizon. */
  const autoScheduleProject = async (subtasks: import('../types/item').Item[]) => {
    const subs = subtasks.map((i) => ({ id: i.id, title: i.title, estimate: i.note ?? undefined, energy: i.energy }));
    if (subs.length === 0) return;
    const { placements } = await runScheduleAgent({ subtasks: subs, context: buildContext(), spread: true });
    applyPlacements(placements);
  };

  // Loose task: only call the scheduler when there's a signal (timeContext or urgency now/today).
  // Returns the day it actually landed on, or null if it stayed in the backlog.
  const scheduleLooseTask = async (taskId: string, task: CaptureTask): Promise<string | null> => {
    const hasSignal = !!task.timeContext || task.urgency === 'now' || task.urgency === 'today';
    if (!hasSignal) return null;
    const { placements } = await runScheduleAgent({
      subtasks: [{ id: taskId, title: task.title, energy: task.energy, timeContext: task.timeContext, urgency: task.urgency }],
      context: buildContext(),
      spread: false,
    });
    applyPlacements(placements);
    return placements.find((p) => p.subtaskId === taskId)?.day ?? null;
  };

  const runTurn = async (convo: ConversationTurn[]) => {
    setBusy(true);
    try {
      const payload = { conversation: convo, context: buildContext() };
      let turn = await runProjectAgent(payload);
      const answers = convo.filter((c) => c.role === 'user').length - 1;
      if (turn.type === 'ask' && answers >= MAX_ANSWERS) turn = fallbackProjectTurn(payload);
      const result = turn; // const snapshot so narrowing survives into the state closures

      if (result.type === 'ask') {
        const q = result.question;
        convoRef.current = [...convo, { role: 'agent', text: q }];
        setThread((t) => [...t, { kind: 'agent', text: q }]);
      } else {
        const { id, subtasks } = createProject(result.project);
        if (replaceRef.current) deleteProject(replaceRef.current); // the shell had no steps; the plan takes its place
        replaceRef.current = null;
        await autoScheduleProject(subtasks);
        const steps = result.project.milestones[0]?.steps ?? [];
        const first = steps.find((s) => s.startHere) ?? steps[0];
        const summary = result.summary;
        const title = result.project.title;
        setThread((t) => [
          ...t,
          { kind: 'agent', text: summary },
          { kind: 'plan', projectId: id, title, firstStep: first?.title },
        ]);
        modeRef.current = 'idle';
        convoRef.current = [];
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    // Mid-interview → this is an answer.
    if (modeRef.current === 'interview') {
      const next = [...convoRef.current, { role: 'user', text: trimmed } as ConversationTurn];
      convoRef.current = next;
      setThread((t) => [...t, { kind: 'user', text: trimmed }]);
      void runTurn(next);
      return;
    }

    // First turn → the capture agent classifies (clean task / interview / rare first-turn plan).
    void firstTurn(trimmed);
  };

  const firstTurn = async (trimmed: string) => {
    setBusy(true);
    try {
      const res = await runCaptureAgent({
        capture: trimmed,
        context: buildContext(),
      });

      if (res.kind === 'task') {
        const id = addCaptureTask(res.task);
        const placedDay = await scheduleLooseTask(id, res.task);
        // Report the REAL outcome: today, the actual day it landed on, or parked in the backlog.
        const item = getItem(id);
        const whenText =
          placedDay && item?.day
            ? placedDay === today
              ? strings.sentToToday
              : scheduleChipLabel(item, lang, today)
            : strings.savedToTasks;
        setThread((t) => [
          ...t,
          { kind: 'user', text: trimmed },
          { kind: 'task', taskId: id, title: res.task.title, whenText },
        ]);
      } else {
        // route → it's a project. Hand the goal straight to the Project agent (the AI Agent),
        // which owns the whole interview + research + plan from question one.
        modeRef.current = 'interview';
        convoRef.current = [{ role: 'user', text: trimmed }];
        setThread((t) => [...t, { kind: 'user', text: trimmed }]);
        await runTurn(convoRef.current);
      }
    } finally {
      setBusy(false);
    }
  };

  // "Break it down" on a goal shell → start the project interview on its title.
  useEffect(() => {
    if (!breakdown || busy) return;
    onBreakdownTaken?.();
    replaceRef.current = breakdown.id;
    modeRef.current = 'interview';
    convoRef.current = [{ role: 'user', text: breakdown.title }];
    setThread((t) => [...t, { kind: 'user', text: breakdown.title }]);
    void runTurn(convoRef.current);
  }, [breakdown]); // eslint-disable-line react-hooks/exhaustive-deps

  const interviewing = modeRef.current === 'interview';
  const scrollRef = useRef<ScrollView>(null);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header — fixed */}
      <View style={styles.headerBlock}>
        <View style={[styles.headerRow, { flexDirection: row(isRTL) }]}>
          <View style={[styles.titleRow, { flexDirection: row(isRTL) }]}>
            <Text style={styles.title}>{strings.capTitle}</Text>
            <Text style={styles.titleScript}>قيد</Text>
          </View>
          <ProfileButton onPress={onOpenProfile} />
        </View>
      </View>

      {/* Conversation — scrolls, sticks to the newest message */}
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        <Text style={[styles.intro, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{strings.capIntro}</Text>

        {thread.map((e, i) => (
          <FadeInView key={i} delay={0}>
            {e.kind === 'user' ? (
              <View style={[styles.bubbleRow, { flexDirection: row(isRTL), justifyContent: 'flex-end' }]}>
                <View style={[styles.bubble, styles.userBubble]}>
                  <Text style={[styles.bubbleText, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{e.text}</Text>
                </View>
              </View>
            ) : e.kind === 'agent' ? (
              <View style={[styles.bubbleRow, { flexDirection: row(isRTL), justifyContent: 'flex-start' }]}>
                <View style={[styles.bubble, styles.agentBubble]}>
                  <Text style={[styles.bubbleText, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{e.text}</Text>
                </View>
              </View>
            ) : e.kind === 'task' ? (
              <Pressable style={[styles.landed, { flexDirection: row(isRTL) }]} onPress={() => onOpenTask(e.taskId)} accessibilityRole="button">
                <View style={styles.check}><CheckIcon size={12} color={colors.white} /></View>
                <View style={styles.landedBody}>
                  <Text style={[styles.landedTitle, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{e.title}</Text>
                  <Text style={[styles.landedMeta, { textAlign: textStart(isRTL) }]}>{e.whenText}</Text>
                </View>
              </Pressable>
            ) : (
              <Pressable style={styles.planCard} onPress={() => onOpenProject(e.projectId)} accessibilityRole="button">
                <Text style={[styles.planKicker, { textAlign: textStart(isRTL) }]}>{strings.projectsSection.toUpperCase()}</Text>
                <Text style={[styles.planTitle, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{e.title}</Text>
                {e.firstStep ? (
                  <View style={[styles.startHereRow, { flexDirection: row(isRTL) }]}>
                    <Text style={styles.startHereTag}>{strings.startHere}</Text>
                    <Text style={[styles.startHereText, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]} numberOfLines={1}>{e.firstStep}</Text>
                  </View>
                ) : null}
                <Text style={[styles.openLink, { textAlign: textStart(isRTL) }]}>{strings.openLabel} →</Text>
              </Pressable>
            )}
          </FadeInView>
        ))}
        {busy && <ThinkingCard />}
      </ScrollView>

      {/* Input — pinned to the bottom, chat-style (answers land right under the question) */}
      <View style={styles.inputBar}>
        <DumpBox
          onSubmit={onSubmit}
          busy={busy}
          placeholder={interviewing ? strings.answerPlaceholder : strings.capPlaceholder}
          hint={strings.talkHint}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  headerBlock: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 6 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { alignItems: 'baseline', gap: 9 },
  title: { fontSize: fs(22), fontFamily: ff('700'), color: colors.ink, letterSpacing: -0.3 },
  titleScript: { fontFamily: amiri(), fontSize: fs(19), color: colors.green },
  scroll: { flex: 1 },
  intro: { fontSize: fs(12.5), fontFamily: ff('500'), color: colors.muted, lineHeight: 19, maxWidth: 320, marginBottom: 4 },
  thread: { paddingHorizontal: space.screen, paddingTop: 4, paddingBottom: 14, gap: 10 },
  inputBar: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 10, borderTopWidth: 1, borderTopColor: colors.hairline2, backgroundColor: colors.cream },
  bubbleRow: { width: '100%' },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.card },
  userBubble: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderBottomRightRadius: 6 },
  agentBubble: { backgroundColor: colors.tint, borderBottomLeftRadius: 6 },
  bubbleText: { fontSize: fs(14.5), fontFamily: ff('500'), color: colors.ink, lineHeight: 21 },
  landed: { alignItems: 'center', gap: 11, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14, paddingVertical: 12 },
  check: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  landedBody: { flex: 1, gap: 2 },
  landedTitle: { fontSize: fs(14), fontFamily: ff('600'), color: colors.ink },
  landedMeta: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.muted },
  planCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.green, borderRadius: radius.cardLg, paddingHorizontal: 16, paddingVertical: 14, gap: 7 },
  planKicker: { fontSize: fs(10), fontFamily: ff('700'), color: colors.green, letterSpacing: 0.6 },
  planTitle: { fontSize: fs(16.5), fontFamily: ff('700'), color: colors.ink, letterSpacing: -0.2 },
  startHereRow: { alignItems: 'center', gap: 8 },
  startHereTag: { fontSize: fs(10), fontFamily: ff('700'), color: colors.white, backgroundColor: colors.green, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  startHereText: { flex: 1, fontSize: fs(13.5), fontFamily: ff('600'), color: colors.ink },
  openLink: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.green, marginTop: 2 },
});
