/**
 * The focus screen for every timed thing (asked 2026-12-09: "every ibadah is a task, every
 * task needs logging"). While any timer runs it covers the whole app: the name, today's pages,
 * a live clock, Stop / Discard, and "Capture a thought". Risale keeps its own screen
 * (RisaleToday 'focus'); the rest share this one.
 *
 * Stop asks what the session did:
 * - a reading counted in pages or parts (Qur'an, Cevşen): how many, typed (never pre-filled);
 * - a wird tick or a task: Done (ticks it / marks it done) or Not finished (minutes only).
 */

import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { amiri, colors, ff, fs, space } from '../theme/tokens';
import { row } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useClock } from '../state/clock';
import { useStore } from '../state/store';
import { digits } from '../i18n/strings';
import { ib, ibt } from '../i18n/ibadahStrings';
import { BINARY_DEFS, CURSOR_DEFS, positionOn, todayPortion, type CursorKey } from '../data/ibadah';
import { dailyTarget, readOn } from '../data/wird';
import { risaleOrderOf } from '../data/readingsSetup';
import { runningSession } from '../state/focusLog';
import type { FocusSession } from '../types/focus';
import { RisaleToday } from './RisaleToday';
import { ThoughtCapture, clockSince, whereText } from './focusParts';

/** Mounted once at the app root; renders only while a timer runs. */
export function FocusOverlay() {
  const { focusSessions } = useStore();
  const insets = useSafeAreaInsets();
  const running = runningSession(focusSessions);
  if (!running) return null;
  return (
    // 'padding' on Android too: with edge-to-edge the window no longer shrinks for the keyboard.
    <KeyboardAvoidingView behavior="padding" style={[StyleSheet.absoluteFill, styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {running.itemId === 'ib_risale' ? <RisaleToday variant="focus" /> : <GenericFocus session={running} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const toInt = (t: string) => parseInt(t.replace(/[^0-9]/g, '') || '0', 10);

function GenericFocus({ session }: { session: FocusSession }) {
  const { lang, isRTL } = useI18n();
  const { today } = useClock();
  const { getItem, ibadahCursors, readingLog, stopReading, stopFocus, discardReading, readingsSetup, rhythms } = useStore();
  const [, setTick] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [countText, setCountText] = useState('');
  const [noteText, setNoteText] = useState('');

  // Re-render each second so the clock moves; the time itself is always computed from startedAt.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const key = session.itemId.startsWith('ib_') ? session.itemId.slice(3) : null;
  const cursorKey = key && key in CURSOR_DEFS ? (key as CursorKey) : null;
  const tick = key ? BINARY_DEFS.find((d) => d.key === key) : undefined;
  const task = key ? undefined : getItem(session.itemId);
  // A work block or chore from Rhythms, timed from its row on Today.
  const rhythm = session.itemId.startsWith('rh_') ? rhythms.find((r) => `rh_${r.id}` === session.itemId) : undefined;
  const ar = cursorKey ? CURSOR_DEFS[cursorKey].ar : tick?.ar;
  const title = key ? ib(lang, key) : rhythm?.title ?? task?.title ?? '';
  const parts = cursorKey ? CURSOR_DEFS[cursorKey].unit === 'part' : false;

  let detail = '';
  if (cursorKey) {
    const read = readOn(readingLog, cursorKey, today);
    const target = dailyTarget(cursorKey, readingsSetup);
    if (parts) detail = `${digits(read, lang)} / ${digits(target, lang)}`;
    else {
      const p = todayPortion(readingLog, positionOn(cursorKey, ibadahCursors, readingLog, today), today, target, cursorKey, risaleOrderOf(readingsSetup));
      detail = `${ibt(lang, 'todayPages', { a: digits(p.start.page, lang), b: digits(p.end.page, lang) })} · ${digits(read, lang)}/${digits(target, lang)}`;
    }
  } else if (tick) detail = whereText(tick, today, lang);
  else if (task?.estimateMin) detail = ibt(lang, 'estimateMin', { n: digits(task.estimateMin, lang) });

  const count = toInt(countText);

  return (
    <View style={styles.wrap}>
      {ar ? <Text style={styles.ar}>{ar}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}

      {stopping ? (
        <View style={styles.panel}>
          {cursorKey ? (
            <>
              <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
                <Text style={styles.label}>{ib(lang, parts ? 'partsRead' : 'pagesRead')}</Text>
                <TextInput value={countText} onChangeText={setCountText} inputMode="numeric" keyboardType="number-pad" style={styles.input} autoFocus />
              </View>
              <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
                <Pressable onPress={() => stopReading(count)} disabled={count <= 0} style={[styles.btn, styles.btnPrimary, count <= 0 && styles.disabled]} accessibilityRole="button">
                  <Text style={styles.btnPrimaryText}>{ib(lang, 'save')}</Text>
                </Pressable>
                <Pressable onPress={() => setStopping(false)} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
                  <Text style={styles.btnQuietText}>{ib(lang, 'back')}</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
            <TextInput value={noteText} onChangeText={setNoteText} placeholder={ib(lang, 'whatWorkedOn')} placeholderTextColor={colors.muted} style={styles.noteInput} autoFocus maxLength={200} />
            <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
              <Pressable onPress={() => stopFocus(true, noteText)} style={[styles.btn, styles.btnPrimary, styles.btnWide]} accessibilityRole="button">
                <Text style={styles.btnPrimaryText}>{ib(lang, 'doneBtn')}</Text>
              </Pressable>
              <Pressable onPress={() => stopFocus(false, noteText)} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
                <Text style={styles.btnQuietText}>{ib(lang, 'notFinished')}</Text>
              </Pressable>
              <Pressable onPress={() => setStopping(false)} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
                <Text style={styles.btnQuietText}>{ib(lang, 'back')}</Text>
              </Pressable>
            </View>
            </>
          )}
        </View>
      ) : (
        <View style={styles.run}>
          <Text style={styles.clock}>{digits(clockSince(session.startedAt), lang)}</Text>
          <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
            <Pressable onPress={() => { setCountText(''); setNoteText(''); setStopping(true); }} style={[styles.btn, styles.btnPrimary, styles.btnWide]} accessibilityRole="button">
              <Text style={styles.btnPrimaryText}>{ib(lang, 'stop')}</Text>
            </Pressable>
            <Pressable onPress={discardReading} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
              <Text style={styles.btnQuietText}>{ib(lang, 'discard')}</Text>
            </Pressable>
          </View>
          <ThoughtCapture />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.cream },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.screen },
  wrap: { alignItems: 'center', gap: 10 },
  ar: { fontFamily: amiri(), fontSize: fs(22), color: colors.green, textAlign: 'center' },
  title: { fontSize: fs(17), fontFamily: ff('700'), color: colors.ink, textAlign: 'center' },
  detail: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.muted, textAlign: 'center' },
  run: { alignItems: 'center', gap: 22, paddingTop: 18, alignSelf: 'stretch' },
  clock: { fontSize: fs(58), fontFamily: ff('700'), color: colors.ink, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  noteInput: { alignSelf: 'stretch', minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 11, paddingHorizontal: 12, fontFamily: ff('500'), fontSize: fs(14), color: colors.ink, backgroundColor: '#F7F4ED' },
  panel: { gap: 12, paddingTop: 18, alignItems: 'center' },
  actions: { alignItems: 'center', justifyContent: 'center', gap: 9, flexWrap: 'wrap' },
  label: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted },
  input: { width: 64, height: 36, borderWidth: 1, borderColor: colors.border, borderRadius: 11, textAlign: 'center', fontFamily: ff('700'), fontSize: fs(14), color: colors.ink, padding: 0, backgroundColor: '#F7F4ED' },
  btn: { height: 36, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnWide: { paddingHorizontal: 34 },
  btnPrimary: { backgroundColor: colors.green },
  btnPrimaryText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.white },
  btnQuiet: { backgroundColor: colors.tint },
  btnQuietText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.green },
  disabled: { opacity: 0.5 },
});
