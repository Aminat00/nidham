/**
 * Goals tab. Two zones:
 *   • GOALS — projects with progress + next step (moved here from the Tasks tab). A goal
 *     captured by voice is a shell with just a title until she breaks it down.
 *   • IDEAS — thoughts kept for later, newest first, each with "Make it a task" and
 *     "Make it a goal".
 *   • RHYTHMS — her repeating chores and care (item 10): tap one to edit, or add one.
 *     They live here, not in Profile, because they are her own list, like goals and ideas.
 */

import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { ProfileButton } from '../components/ProfileButton';
import { ZoneHeader } from '../components/ZoneHeader';
import { FolderIcon, PlusIcon, RepeatIcon } from '../components/Icons';
import { RhythmSheet, rhythmWhen } from '../components/RhythmSheet';
import type { Rhythm } from '../data/rhythms';
import { amiri, colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart, writingDirection } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { t as fmt, digits } from '../i18n/strings';
import { whenLabel } from '../utils/schedule';

export function GoalsScreen({ onOpenProfile, onOpenProject }: { onOpenProfile: () => void; onOpenProject: (id: string) => void }) {
  const { strings, isRTL, lang } = useI18n();
  const { projects, ideas, ideaToTask, ideaToGoal, progressOf, currentStepOf, projectMilestones, rhythms } = useStore();
  const [editing, setEditing] = useState<Rhythm | 'new' | null>(null);
  const empty = projects.length === 0 && ideas.length === 0;
  const start = { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) } as const;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, empty && rhythms.length === 0 && styles.contentEmpty]} showsVerticalScrollIndicator={false}>
      <View style={styles.headerBlock}>
        <View style={[styles.headerRow, { flexDirection: row(isRTL) }]}>
          <View style={[styles.titleRow, { flexDirection: row(isRTL) }]}>
            <Text style={styles.title}>{strings.goalsTitle}</Text>
            <Text style={styles.titleScript}>أهداف</Text>
          </View>
          <ProfileButton onPress={onOpenProfile} />
        </View>
        <Text style={[styles.intro, start]}>{strings.goalsIntro}</Text>
      </View>

      {empty && (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}><FolderIcon size={26} color={colors.green} /></View>
          <Text style={styles.emptyTitle}>{strings.emptyGoalsTitle}</Text>
          <Text style={[styles.empty, { textAlign: 'center', writingDirection: writingDirection(isRTL) }]}>{strings.emptyGoals}</Text>
        </View>
      )}

      {projects.length > 0 && (
        <View style={styles.zone}>
          <ZoneHeader tone="medium" title={strings.projZoneTitle} subtitle={strings.projZoneSub} count={projects.length} isRTL={isRTL} lang={lang} />
          <View style={styles.group}>
            {projects.map((p) => {
              const prog = progressOf(p.id);
              const next = currentStepOf(p.id);
              const phases = projectMilestones(p.id);
              const activePhase = Math.max(0, phases.findIndex((m) => m.title === prog.milestoneTitle));
              const pct = prog.total > 0 ? prog.done / prog.total : 0;
              return (
                <Pressable key={p.id} style={styles.projectCard} onPress={() => onOpenProject(p.id)} accessibilityRole="button">
                  <View style={[styles.projHead, { flexDirection: row(isRTL) }]}>
                    <ProgressRing pct={pct} />
                    <View style={styles.projHeadText}>
                      <Text style={[styles.projKicker, { textAlign: textStart(isRTL) }]}>{strings.projectChip.toUpperCase()}</Text>
                      <Text style={[styles.projectTitle, start]}>{p.title}</Text>
                    </View>
                  </View>

                  {phases.length > 1 ? <PhasePath count={phases.length} active={activePhase} isRTL={isRTL} /> : null}

                  <View style={[styles.phaseMetaRow, { flexDirection: row(isRTL) }]}>
                    <Text style={[styles.phaseName, start]} numberOfLines={1}>{prog.milestoneTitle ?? ''}</Text>
                    <Text style={styles.phaseCount}>
                      {prog.total === 0
                        ? strings.noStepsYet
                        : fmt(strings.stepsOfLabel, { done: digits(prog.done, lang), total: digits(prog.total, lang) })}
                    </Text>
                  </View>

                  {next ? (
                    <View style={styles.nextBlock}>
                      <View style={[styles.nextTop, { flexDirection: row(isRTL) }]}>
                        <Text style={styles.startHereTag}>{strings.startHere.toUpperCase()}</Text>
                        {next.day ? <Text style={styles.nextWhen}>{whenLabel(next, lang)}</Text> : null}
                      </View>
                      <Text style={[styles.nextText, start]}>{next.title}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {ideas.length > 0 && (
        <View style={styles.zone}>
          <ZoneHeader tone="quiet" title={strings.ideasZoneTitle} subtitle={strings.ideasZoneSub} count={ideas.length} isRTL={isRTL} lang={lang} />
          <View style={styles.group}>
            {ideas.map((it) => (
              <View key={it.id} style={styles.ideaCard}>
                <Text style={[styles.ideaTitle, start]}>{it.title}</Text>
                <View style={[styles.ideaActions, { flexDirection: row(isRTL) }]}>
                  <Pressable style={styles.action} onPress={() => ideaToTask(it.id)} accessibilityRole="button" accessibilityLabel={`${strings.makeTask}: ${it.title}`}>
                    <Text style={styles.actionText}>{strings.makeTask}</Text>
                  </Pressable>
                  <Pressable style={styles.action} onPress={() => ideaToGoal(it.id)} accessibilityRole="button" accessibilityLabel={`${strings.makeGoal}: ${it.title}`}>
                    <Text style={styles.actionText}>{strings.makeGoal}</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.zone}>
        <ZoneHeader tone="medium" title={strings.rhythmsZoneTitle} subtitle={strings.rhythmsZoneSub} count={rhythms.length} isRTL={isRTL} lang={lang} />
        <View style={styles.rhythmCard}>
          {rhythms.map((r, i) => (
            <Pressable key={r.id} onPress={() => setEditing(r)} style={[styles.rhythmRow, { flexDirection: row(isRTL) }, i > 0 && styles.rhythmDivider]} accessibilityRole="button">
              <RepeatIcon size={13} color={colors.green} />
              <View style={styles.rhythmMain}>
                <Text style={[styles.rhythmTitle, start]}>{r.title}</Text>
                <Text style={[styles.rhythmMeta, start]}>{[rhythmWhen(r, lang), r.note].filter(Boolean).join(' · ')}</Text>
              </View>
            </Pressable>
          ))}
          <Pressable onPress={() => setEditing('new')} style={[styles.rhythmRow, { flexDirection: row(isRTL) }, rhythms.length > 0 && styles.rhythmDivider]} accessibilityRole="button">
            <PlusIcon size={14} color={colors.green} />
            <Text style={[styles.addText, start]}>{strings.addRhythm}</Text>
          </Pressable>
        </View>
      </View>
      <RhythmSheet rhythm={editing} onClose={() => setEditing(null)} />
    </ScrollView>
  );
}

const RING = { size: 52, r: 22, stroke: 5 };
const RING_LEN = 2 * Math.PI * RING.r;

/** 52px progress ring around a folder glyph — fills with the project's completed steps. */
function ProgressRing({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(1, pct));
  const c = RING.size / 2;
  return (
    <View style={styles.ringWrap}>
      <Svg width={RING.size} height={RING.size}>
        <G rotation={-90} origin={`${c}, ${c}`}>
          <Circle cx={c} cy={c} r={RING.r} fill="none" stroke={colors.ringTrack} strokeWidth={RING.stroke} />
          <Circle
            cx={c}
            cy={c}
            r={RING.r}
            fill="none"
            stroke={colors.green}
            strokeWidth={RING.stroke}
            strokeLinecap="round"
            strokeDasharray={RING_LEN}
            strokeDashoffset={RING_LEN * (1 - clamped)}
          />
        </G>
      </Svg>
      <View style={styles.ringGlyph}><FolderIcon size={20} color={colors.green} /></View>
    </View>
  );
}

/** One dot per phase joined by a line; filled up to the phase you're currently on. */
function PhasePath({ count, active, isRTL }: { count: number; active: number; isRTL: boolean }) {
  return (
    <View style={[styles.phasePath, { flexDirection: row(isRTL) }]}>
      {Array.from({ length: count }).map((_, i) => (
        <React.Fragment key={i}>
          {i > 0 ? <View style={[styles.phaseLine, i <= active && styles.phaseLineDone]} /> : null}
          {i === active ? (
            <View style={styles.phaseDotActive}><View style={styles.phaseDotCore} /></View>
          ) : (
            <View style={[styles.phaseDot, i < active && styles.phaseDotDone]} />
          )}
        </React.Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 40, gap: 18 },
  contentEmpty: { flexGrow: 1 },
  headerBlock: { gap: 3, paddingHorizontal: 2 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { alignItems: 'baseline', gap: 9 },
  title: { fontSize: fs(22), fontFamily: ff('700'), color: colors.ink, letterSpacing: -0.3 },
  titleScript: { fontFamily: amiri(), fontSize: fs(19), color: colors.green },
  intro: { fontSize: fs(12.5), fontFamily: ff('500'), color: colors.muted, lineHeight: 19, maxWidth: 320 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24, paddingBottom: 80 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: fs(16), fontFamily: ff('800'), color: colors.ink, letterSpacing: -0.2 },
  empty: { fontSize: fs(13), fontFamily: ff('500'), color: colors.muted, lineHeight: 20, maxWidth: 280 },

  zone: { gap: 12 },
  group: { gap: 9 },

  // Project card — "Phase journey" (Nidham Project Card.dc.html, option 1a)
  projectCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 19, paddingTop: 19, paddingBottom: 17, gap: 15 },
  projHead: { alignItems: 'flex-start', gap: 13 },
  ringWrap: { width: RING.size, height: RING.size, alignItems: 'center', justifyContent: 'center' },
  ringGlyph: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  projHeadText: { flex: 1, gap: 4 },
  projKicker: { fontSize: fs(10), fontFamily: ff('600'), color: colors.muted2, letterSpacing: 1.2 },
  projectTitle: { fontSize: fs(19), fontFamily: ff('800'), color: colors.ink, letterSpacing: -0.3, lineHeight: 23 },

  phasePath: { alignItems: 'center', paddingHorizontal: 3 },
  phaseLine: { flex: 1, height: 3, borderRadius: 3, backgroundColor: colors.phaseDot, marginHorizontal: 2 },
  phaseLineDone: { backgroundColor: colors.green },
  phaseDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.phaseDot },
  phaseDotDone: { backgroundColor: colors.green },
  phaseDotActive: { width: 15, height: 15, borderRadius: 8, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  phaseDotCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.white },

  phaseMetaRow: { alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: -7 },
  phaseName: { flex: 1, fontSize: fs(11), fontFamily: ff('700'), color: colors.green },
  phaseCount: { fontSize: fs(11), fontFamily: ff('600'), color: colors.muted2 },

  nextBlock: { backgroundColor: colors.tint, borderRadius: 15, paddingHorizontal: 14, paddingVertical: 13, gap: 9 },
  nextTop: { alignItems: 'center', gap: 7 },
  startHereTag: { fontSize: fs(9), fontFamily: ff('700'), color: colors.white, backgroundColor: colors.green, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, letterSpacing: 0.4, overflow: 'hidden' },
  nextWhen: { fontSize: fs(10.5), fontFamily: ff('600'), color: '#6E8579' },
  nextText: { fontSize: fs(14), fontFamily: ff('600'), color: colors.ink, lineHeight: 20 },

  // Idea card — the title, then its two ways forward
  ideaCard: { gap: 11, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14, paddingVertical: 13 },
  ideaTitle: { fontSize: fs(14.5), fontFamily: ff('500'), color: colors.ink, lineHeight: 20 },
  ideaActions: { gap: 8, flexWrap: 'wrap' },
  action: { borderWidth: 1, borderColor: colors.green, borderRadius: radius.inner, paddingHorizontal: 12, paddingVertical: 7 },
  actionText: { fontSize: fs(12), fontFamily: ff('700'), color: colors.green },

  // Rhythms — one card, a row each, "Add a rhythm" last
  rhythmCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14 },
  rhythmRow: { alignItems: 'center', gap: 11, paddingVertical: 12 },
  rhythmDivider: { borderTopWidth: 1, borderTopColor: colors.hairline2 },
  rhythmMain: { flex: 1, gap: 2 },
  rhythmTitle: { fontSize: fs(13.5), fontFamily: ff('600'), color: colors.ink },
  rhythmMeta: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.muted2 },
  addText: { flex: 1, fontSize: fs(13), fontFamily: ff('700'), color: colors.green },
});
