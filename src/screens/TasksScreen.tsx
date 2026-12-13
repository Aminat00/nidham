/**
 * Screen 3 — Tasks. The full task view so nothing goes out of sight:
 *   • a category filter bar (All + each life area present)
 *   • SCHEDULED — dated tasks grouped by time (Overdue · Today · Tomorrow · This week · Later)
 *   • BACKLOG — undated tasks grouped by life area (each has "Do today")
 *   • PROJECTS — goals with progress + next action
 * Category shows as a colored chip on each scheduled row; time is the primary axis.
 */

import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { ProfileButton } from '../components/ProfileButton';
import { WindowPicker } from '../components/WindowPicker';
import { ListIcon, FolderIcon } from '../components/Icons';
import Svg, { Circle, G } from 'react-native-svg';
import { amiri, colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart, writingDirection } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import type { TimeBucket } from '../state/store';
import { AREA_LABEL, AREA_COLOR, WEEKDAYS, WINDOW_WORD, t as fmt, digits, type Lang } from '../i18n/strings';
import { weekdayIndex } from '../utils/dates';
import { prayerName, PrayerKey } from '../data/prayers';
import type { Area, Item, Window } from '../types/item';

const PRAYER_WINDOWS = new Set<Window>(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);

export function TasksScreen({ onOpenProfile, onOpenProject, onOpenTask }: { onOpenProfile: () => void; onOpenProject: (id: string) => void; onOpenTask: (id: string) => void }) {
  const { strings, isRTL, lang } = useI18n();
  const { projects, backlogByArea, datedTasksByHorizon, progressOf, currentStepOf, projectMilestones, scheduleToday } = useStore();
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [filter, setFilter] = useState<Area | 'all'>('all');

  // Areas present anywhere (dated + backlog) → the filter chips.
  const areas = useMemo(() => {
    const set = new Set<Area>();
    datedTasksByHorizon.forEach((g) => g.items.forEach((it) => it.area && set.add(it.area)));
    backlogByArea.forEach((g) => set.add(g.area));
    const ORDER: Area[] = ['chore', 'admin', 'personal', 'self-dev', 'spiritual', 'errand'];
    return ORDER.filter((a) => set.has(a));
  }, [datedTasksByHorizon, backlogByArea]);

  const bucketLabel = (b: TimeBucket): string =>
    ({ overdue: strings.overdue, today: strings.today, tomorrow: strings.tomorrow, week: strings.thisWeek, later: strings.later }[b]);

  const whenLabel = (it: Item): string => {
    const wd = it.day ? WEEKDAYS[lang][weekdayIndex(it.day)] : '';
    const w = PRAYER_WINDOWS.has(it.window)
      ? prayerName(it.window as PrayerKey, lang)
      : WINDOW_WORD[lang][it.window as 'morning' | 'afternoon' | 'evening' | 'anytime'] ?? '';
    const time = it.time ? ` · ${digits(it.time, lang)}` : '';
    return `${wd} · ${w}${time}`;
  };

  const keep = (it: Item) => filter === 'all' || it.area === filter;
  const dated = datedTasksByHorizon
    .map((g) => ({ bucket: g.bucket, items: g.items.filter(keep) }))
    .filter((g) => g.items.length > 0);
  const backlog = backlogByArea.filter((g) => filter === 'all' || g.area === filter);
  const schedCount = dated.reduce((n, g) => n + g.items.length, 0);
  const backCount = backlog.reduce((n, g) => n + g.items.length, 0);

  const empty = projects.length === 0 && backlogByArea.length === 0 && datedTasksByHorizon.length === 0;

  const pick = (w: Window) => {
    if (pickerFor) scheduleToday(pickerFor, w);
    setPickerFor(null);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, empty && styles.contentEmpty]} showsVerticalScrollIndicator={false}>
      <View style={styles.headerBlock}>
        <View style={[styles.headerRow, { flexDirection: row(isRTL) }]}>
          <View style={[styles.titleRow, { flexDirection: row(isRTL) }]}>
            <Text style={styles.title}>{strings.tasksTitle}</Text>
            <Text style={styles.titleScript}>مهام</Text>
          </View>
          <ProfileButton onPress={onOpenProfile} />
        </View>
        <Text style={[styles.intro, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{strings.tasksIntro}</Text>
      </View>

      {empty && (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}><ListIcon size={26} color={colors.green} /></View>
          <Text style={styles.emptyTitle}>{strings.emptyTasksTitle}</Text>
          <Text style={[styles.empty, { textAlign: 'center', writingDirection: writingDirection(isRTL) }]}>{strings.emptyTasks}</Text>
        </View>
      )}

      {/* Category filter bar */}
      {areas.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.filterBar, { flexDirection: row(isRTL) }]}>
          <FilterChip label={strings.allAreas} active={filter === 'all'} onPress={() => setFilter('all')} />
          {areas.map((a) => (
            <FilterChip key={a} label={AREA_LABEL[lang][a]} color={AREA_COLOR[a]} active={filter === a} onPress={() => setFilter(filter === a ? 'all' : a)} />
          ))}
        </ScrollView>
      )}

      {/* SCHEDULED — the act-now zone, by time horizon */}
      {dated.length > 0 && (
        <View style={styles.zone}>
          <ZoneHeader tone="loud" title={strings.schedZoneTitle} subtitle={strings.schedZoneSub} count={schedCount} isRTL={isRTL} lang={lang} />
          {dated.map((g) => (
            <View key={g.bucket} style={styles.section}>
              <Text style={[styles.bucketLabel, { textAlign: textStart(isRTL) }]}>{bucketLabel(g.bucket)}</Text>
              <View style={styles.group}>
                {g.items.map((it) => (
                  <Pressable key={it.id} style={[styles.datedRow]} onPress={() => onOpenTask(it.id)} accessibilityRole="button" accessibilityLabel={it.title}>
                    <Text style={[styles.taskTitle, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]} numberOfLines={2}>{it.title}</Text>
                    <View style={[styles.metaRow, { flexDirection: row(isRTL) }]}>
                      {it.area ? (
                        <View style={[styles.chip, { flexDirection: row(isRTL) }]}>
                          <View style={[styles.chipDot, { backgroundColor: AREA_COLOR[it.area] }]} />
                          <Text style={styles.chipText}>{AREA_LABEL[lang][it.area]}</Text>
                        </View>
                      ) : null}
                      <Text style={[styles.whenText, { textAlign: textStart(isRTL) }]}>{whenLabel(it)}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* PROJECTS — goals in motion; hidden when a life-area filter is active (cross-area) */}
      {filter === 'all' && projects.length > 0 && (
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
                  {/* Ring + title */}
                  <View style={[styles.projHead, { flexDirection: row(isRTL) }]}>
                    <ProgressRing pct={pct} />
                    <View style={styles.projHeadText}>
                      <Text style={[styles.projKicker, { textAlign: textStart(isRTL) }]}>{strings.projectChip.toUpperCase()}</Text>
                      <Text style={[styles.projectTitle, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{p.title}</Text>
                    </View>
                  </View>

                  {/* Phase path — a dot per phase, filled up to the one you're on */}
                  {phases.length > 1 ? <PhasePath count={phases.length} active={activePhase} isRTL={isRTL} /> : null}

                  <View style={[styles.phaseMetaRow, { flexDirection: row(isRTL) }]}>
                    <Text style={[styles.phaseName, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]} numberOfLines={1}>
                      {prog.milestoneTitle ?? ''}
                    </Text>
                    <Text style={styles.phaseCount}>
                      {fmt(strings.stepsOfLabel, { done: digits(prog.done, lang), total: digits(prog.total, lang) })}
                    </Text>
                  </View>

                  {/* Next step — wraps, never truncated */}
                  {next ? (
                    <View style={styles.nextBlock}>
                      <View style={[styles.nextTop, { flexDirection: row(isRTL) }]}>
                        <Text style={styles.startHereTag}>{strings.startHere.toUpperCase()}</Text>
                        {next.day ? <Text style={styles.nextWhen}>{whenLabel(next)}</Text> : null}
                      </View>
                      <Text style={[styles.nextText, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{next.title}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* BACKLOG — parked, undated, by area. Deliberately last + quiet. */}
      {backlog.length > 0 && (
        <View style={styles.zone}>
          <ZoneHeader tone="quiet" title={strings.backZoneTitle} subtitle={strings.backZoneSub} count={backCount} isRTL={isRTL} lang={lang} />
          {backlog.map((group) => (
            <View key={group.area} style={styles.section}>
              <Text style={[styles.bucketLabel, { textAlign: textStart(isRTL) }]}>{AREA_LABEL[lang][group.area]}</Text>
              <View style={styles.group}>
                {group.items.map((it) => (
                  <View key={it.id} style={[styles.taskRow, { flexDirection: row(isRTL) }]}>
                    <Pressable style={styles.taskTitleBtn} onPress={() => onOpenTask(it.id)} accessibilityRole="button" accessibilityLabel={it.title}>
                      <Text style={[styles.taskTitle, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]} numberOfLines={2}>{it.title}</Text>
                    </Pressable>
                    <Pressable style={styles.doToday} onPress={() => setPickerFor(it.id)} accessibilityRole="button">
                      <Text style={styles.doTodayText}>{strings.doToday}</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}

      <WindowPicker visible={pickerFor !== null} onSelect={pick} onClose={() => setPickerFor(null)} />
    </ScrollView>
  );
}

function FilterChip({ label, active, color, onPress }: { label: string; active: boolean; color?: string; onPress: () => void }) {
  return (
    <Pressable style={[styles.filterChip, active && styles.filterChipOn]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }}>
      {color ? <View style={[styles.chipDot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.filterChipText, active && styles.filterChipTextOn]}>{label}</Text>
    </Pressable>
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

type ZoneTone = 'loud' | 'medium' | 'quiet';

/** A zone's identity: accent dot + title + count chip + one-line purpose. Weight varies by tone. */
function ZoneHeader({ tone, title, subtitle, count, isRTL, lang }: { tone: ZoneTone; title: string; subtitle: string; count: number; isRTL: boolean; lang: Lang }) {
  const quiet = tone === 'quiet';
  return (
    <View style={styles.zoneHeader}>
      <View style={[styles.zoneTitleRow, { flexDirection: row(isRTL) }]}>
        <View style={[styles.zoneDot, tone === 'loud' && styles.zoneDotLoud, tone === 'medium' && styles.zoneDotMedium, quiet && styles.zoneDotQuiet]} />
        <Text style={[quiet ? styles.zoneTitleQuiet : styles.zoneTitle, { textAlign: textStart(isRTL) }]}>{title}</Text>
        <View style={[styles.countChip, quiet && styles.countChipQuiet]}>
          <Text style={[styles.countChipText, quiet && styles.countChipTextQuiet]}>{digits(count, lang)}</Text>
        </View>
      </View>
      <Text style={[styles.zoneSub, { textAlign: textStart(isRTL) }]}>{subtitle}</Text>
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

  filterBar: { gap: 8, paddingHorizontal: 2, paddingVertical: 1 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.card },
  filterChipOn: { backgroundColor: colors.tint, borderColor: colors.green },
  filterChipText: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted },
  filterChipTextOn: { color: colors.green, fontFamily: ff('700') },

  zone: { gap: 12 },

  zoneHeader: { gap: 2, paddingHorizontal: 2 },
  zoneTitleRow: { alignItems: 'center', gap: 8 },
  zoneDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.muted2 },
  zoneDotLoud: { backgroundColor: colors.green },
  zoneDotMedium: { backgroundColor: colors.green, opacity: 0.55 },
  zoneDotQuiet: { backgroundColor: 'transparent', borderWidth: 1.4, borderColor: colors.muted2 },
  zoneTitle: { fontSize: fs(16), fontFamily: ff('800'), color: colors.ink, letterSpacing: -0.2 },
  zoneTitleQuiet: { fontSize: fs(13.5), fontFamily: ff('700'), color: colors.muted },
  countChip: { minWidth: 20, alignItems: 'center', backgroundColor: colors.tint, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1 },
  countChipQuiet: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  countChipText: { fontSize: fs(11), fontFamily: ff('700'), color: colors.green },
  countChipTextQuiet: { color: colors.muted2 },
  zoneSub: { fontSize: fs(11.5), fontFamily: ff('500'), color: colors.faint },
  section: { gap: 8 },
  bucketLabel: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.ink, paddingHorizontal: 2 },
  group: { gap: 9 },

  datedRow: { gap: 7, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14, paddingVertical: 12 },
  metaRow: { alignItems: 'center', gap: 9 },
  chip: { alignItems: 'center', gap: 6, backgroundColor: colors.cream, borderRadius: radius.chip, paddingHorizontal: 8, paddingVertical: 3 },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: fs(10.5), fontFamily: ff('700'), color: colors.muted, letterSpacing: 0.2 },
  whenText: { flex: 1, fontSize: fs(11.5), fontFamily: ff('600'), color: colors.muted2 },

  taskRow: { alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14, paddingVertical: 13 },
  taskTitleBtn: { flex: 1 },
  taskTitle: { fontSize: fs(14.5), fontFamily: ff('500'), color: colors.ink },
  doToday: { borderWidth: 1, borderColor: colors.green, borderRadius: radius.inner, paddingHorizontal: 12, paddingVertical: 7 },
  doTodayText: { fontSize: fs(12), fontFamily: ff('700'), color: colors.green },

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
});
