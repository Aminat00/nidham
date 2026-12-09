/**
 * Today's Risale-i Nur portion with the reading timer (2026-12-08 plan, Task 5).
 * Shows pages read / 50, where today's portion starts and ends, and the real minutes-per-page
 * from finished sessions. Start runs a focus session; Stop asks how many pages, then logs them.
 * Log pages records reading done without the timer (it adds no session, so it can't skew the pace).
 * Shown at the top of Today ('card') and inside the Ibadah Risale card ('inline').
 * While a Risale timer runs, `ReadingFocus` covers the whole app with the 'focus' variant:
 * one screen, a live clock, and Stop / Discard as the only ways out (asked 2026-12-09, like Sunsama).
 * "Capture a thought" files a line straight to the Tasks backlog (no AI round-trip) so a passing
 * thought doesn't pull her out of the reading.
 */

import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { amiri, colors, ff, fs, space } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useClock } from '../state/clock';
import { useStore } from '../state/store';
import { digits } from '../i18n/strings';
import { ib, ibt } from '../i18n/ibadahStrings';
import { Dropdown } from './Dropdown';
import { RISALE_BOOKS, advanceBy, todayPortion, type CursorPos } from '../data/ibadah';
import { elapsedMin, minutesPerPage, runningSession } from '../state/focusLog';

type Mode = 'idle' | 'stop' | 'move';

const toInt = (t: string) => parseInt(t.replace(/[^0-9]/g, '') || '0', 10);

/** "12:05" or "1:02:05" since the start. */
function clockSince(startedAt: string): string {
  const t = Math.max(0, Math.floor((Date.now() - Date.parse(startedAt)) / 1000));
  const h = Math.floor(t / 3600);
  const m = String(Math.floor((t % 3600) / 60)).padStart(2, '0');
  const sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${m}:${sec}` : `${m}:${sec}`;
}

/** Full-screen reading focus: shown only while a Risale timer runs. Mounted once, at the app root. */
export function ReadingFocus() {
  const { focusSessions } = useStore();
  const insets = useSafeAreaInsets();
  if (runningSession(focusSessions)?.itemId !== 'ib_risale') return null;
  return (
    // 'padding' on Android too: with edge-to-edge the window no longer shrinks for the keyboard,
    // so the thought box and the pages box would sit under it. Scrolls on short screens.
    <KeyboardAvoidingView behavior="padding" style={[StyleSheet.absoluteFill, styles.focusScreen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.focusScroll, { paddingTop: 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <RisaleToday variant="focus" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function RisaleToday({ variant = 'card', style }: { variant?: 'card' | 'inline' | 'focus'; style?: ViewStyle }) {
  const { lang, isRTL } = useI18n();
  const { today, nowISO } = useClock();
  const { ibadahCursors, readingLog, focusSessions, logReading, startReading, stopReading, discardReading, setCursor, addCaptureTask } = useStore();
  const [mode, setMode] = useState<Mode>('idle');
  const [pagesText, setPagesText] = useState('');
  const [moveSeg, setMoveSeg] = useState(0);
  const [moveText, setMoveText] = useState('');
  const [, setTick] = useState(0);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const [thoughtText, setThoughtText] = useState('');
  const [thoughtsSaved, setThoughtsSaved] = useState(0);

  const pos = ibadahCursors.risale;
  const portion = todayPortion(readingLog, pos, today);
  const left = Math.max(0, portion.target - portion.read);
  const mpp = minutesPerPage(focusSessions, 'ib_risale');
  const running = runningSession(focusSessions);
  const reading = running?.itemId === 'ib_risale' ? running : undefined;
  const elapsed = reading ? Math.max(0, elapsedMin(reading, nowISO())) : 0;

  // Re-render only while a timer runs, so the minutes move. Elapsed is always computed from startedAt.
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(() => setTick((n) => n + 1), variant === 'focus' ? 1000 : 30_000);
    return () => clearInterval(t);
  }, [reading, variant]);
  const focus = variant === 'focus';

  const name = (seg: number) => (lang === 'ar' ? RISALE_BOOKS[seg]?.ar : RISALE_BOOKS[seg]?.name) ?? '';
  const pageOf = (n: number) => ibt(lang, 'pageShort', { n: digits(n, lang) });
  const spot = (p: CursorPos, withBook: boolean) => (withBook ? `${name(p.seg)} ${pageOf(p.page)}` : pageOf(p.page));
  const arrow = isRTL ? ' ← ' : ' → ';
  const portionLine = `${spot(portion.start, true)}${arrow}${spot(portion.end, portion.end.seg !== portion.start.seg)}`;

  const pace =
    left === 0
      ? ibt(lang, 'paceDone', { n: digits(portion.target, lang) })
      : mpp != null
        ? ibt(lang, 'paceLine', { mpp: digits(Math.round(mpp * 10) / 10, lang), left: digits(left, lang), dur: digits(Math.round(mpp * left), lang) })
        : ibt(lang, 'paceUnknown', { left: digits(left, lang) });

  // The field starts empty: one tap on Save must never log pages she didn't read.
  // With a known pace, the guess is only a hint inside the field.
  const guess = mpp && elapsed > 0 ? Math.min(left > 0 ? left : portion.target, Math.max(1, Math.round(elapsed / mpp))) : null;
  const openStop = () => {
    setPagesText('');
    setMode('stop');
  };
  const openMove = () => {
    setMoveSeg(pos.seg);
    setMoveText(String(pos.page));
    setMode('move');
  };

  const saveThought = () => {
    const title = thoughtText.trim();
    if (title) {
      addCaptureTask({ title, area: 'personal', category: 'task', urgency: 'someday', energy: 'light' });
      setThoughtsSaved((n) => n + 1);
    }
    setThoughtText('');
    setThoughtOpen(false);
  };

  const pages = toInt(pagesText);
  const after = advanceBy('risale', pos, pages).pos;
  const moveMax = RISALE_BOOKS[moveSeg]?.pages ?? 0;

  return (
    <View style={[variant === 'card' ? styles.card : focus ? styles.focus : styles.inline, style]}>
      {focus ? <Text style={styles.focusAr}>رسائل النور</Text> : null}
      <View style={[styles.head, { flexDirection: row(isRTL) }]}>
        <Text style={[styles.title, { textAlign: textStart(isRTL) }]}>{ib(lang, 'rToday')}</Text>
        <Text style={styles.count}>{digits(portion.read, lang)} / {digits(portion.target, lang)}</Text>
      </View>
      <Text style={[styles.portion, { textAlign: textStart(isRTL) }]}>{portionLine}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, (portion.read / portion.target) * 100)}%` }]} />
      </View>
      <Text style={[styles.meta, { textAlign: textStart(isRTL) }]}>{pace}</Text>

      {mode === 'stop' ? (
        <View style={styles.panel}>
          {reading ? <Text style={[styles.meta, { textAlign: textStart(isRTL) }]}>{ibt(lang, 'readingFor', { m: digits(elapsed, lang) })}</Text> : null}
          <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
            <Text style={styles.label}>{ib(lang, 'pagesRead')}</Text>
            <TextInput value={pagesText} onChangeText={setPagesText} inputMode="numeric" keyboardType="number-pad" style={styles.input} placeholder={guess ? digits(guess, lang) : ''} placeholderTextColor={colors.muted2} autoFocus />
            {pages > 0 ? <Text style={styles.label}>{arrow.trim()} {spot(after, after.seg !== pos.seg)}</Text> : null}
          </View>
          <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
            <Pressable onPress={() => { if (reading) stopReading(pages); else logReading('risale', pages); setMode('idle'); }} disabled={pages <= 0} style={[styles.btn, styles.btnPrimary, pages <= 0 && styles.disabled]} accessibilityRole="button">
              <Text style={styles.btnPrimaryText}>{ib(lang, 'save')}</Text>
            </Pressable>
            <Pressable onPress={() => setMode('idle')} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
              <Text style={styles.btnQuietText}>{ib(lang, 'back')}</Text>
            </Pressable>
          </View>
        </View>
      ) : mode === 'move' ? (
        <View style={styles.panel}>
          <Dropdown value={moveSeg} options={RISALE_BOOKS.map((b, i) => ({ id: i, name: lang === 'ar' ? b.ar : b.name }))} onSelect={setMoveSeg} />
          <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
            <Text style={styles.label}>{ib(lang, 'pageWord')}</Text>
            <TextInput value={moveText} onChangeText={setMoveText} inputMode="numeric" keyboardType="number-pad" style={styles.input} selectTextOnFocus />
            <Text style={styles.label}>/ {digits(moveMax, lang)}</Text>
          </View>
          <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
            <Pressable onPress={() => { setCursor('risale', { seg: moveSeg, page: Math.min(moveMax, toInt(moveText)) }); setMode('idle'); }} style={[styles.btn, styles.btnPrimary]} accessibilityRole="button">
              <Text style={styles.btnPrimaryText}>{ib(lang, 'setPos')}</Text>
            </Pressable>
            <Pressable onPress={() => setMode('idle')} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
              <Text style={styles.btnQuietText}>{ib(lang, 'cancel')}</Text>
            </Pressable>
          </View>
        </View>
      ) : reading && focus ? (
        <View style={styles.focusRun}>
          <Text style={styles.clock}>{digits(clockSince(reading.startedAt), lang)}</Text>
          <View style={[styles.actions, styles.center, { flexDirection: row(isRTL) }]}>
            <Pressable onPress={openStop} style={[styles.btn, styles.btnPrimary, styles.btnWide]} accessibilityRole="button">
              <Text style={styles.btnPrimaryText}>{ib(lang, 'stop')}</Text>
            </Pressable>
            <Pressable onPress={discardReading} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
              <Text style={styles.btnQuietText}>{ib(lang, 'discard')}</Text>
            </Pressable>
          </View>
          {thoughtOpen ? (
            <View style={styles.thought}>
              <TextInput
                value={thoughtText}
                onChangeText={setThoughtText}
                onSubmitEditing={saveThought}
                placeholder={ib(lang, 'thoughtHint')}
                placeholderTextColor={colors.muted2}
                returnKeyType="done"
                autoFocus
                style={[styles.thoughtInput, { textAlign: textStart(isRTL) }]}
              />
              <View style={[styles.actions, styles.center, { flexDirection: row(isRTL) }]}>
                <Pressable onPress={saveThought} style={[styles.btn, styles.btnPrimary]} accessibilityRole="button">
                  <Text style={styles.btnPrimaryText}>{ib(lang, 'save')}</Text>
                </Pressable>
                <Pressable onPress={() => { setThoughtText(''); setThoughtOpen(false); }} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
                  <Text style={styles.btnQuietText}>{ib(lang, 'cancel')}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.thoughtRow}>
              {thoughtsSaved > 0 ? <Text style={styles.meta}>{ibt(lang, 'thoughtsSaved', { n: digits(thoughtsSaved, lang) })}</Text> : null}
              <Pressable onPress={() => setThoughtOpen(true)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>{ib(lang, 'captureThought')}</Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : reading ? (
        <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
          <Text style={styles.running}>{ibt(lang, 'readingFor', { m: digits(elapsed, lang) })}</Text>
          <Pressable onPress={openStop} style={[styles.btn, styles.btnPrimary]} accessibilityRole="button">
            <Text style={styles.btnPrimaryText}>{ib(lang, 'stop')}</Text>
          </Pressable>
          <Pressable onPress={discardReading} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
            <Text style={styles.btnQuietText}>{ib(lang, 'discard')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.panel}>
          <Pressable
            onPress={() => startReading('risale', mpp && left > 0 ? Math.round(mpp * left) : null)}
            disabled={!!running}
            style={[styles.btn, styles.btnPrimary, !!running && styles.disabled]}
            accessibilityRole="button"
          >
            <Text style={styles.btnPrimaryText}>{ib(lang, 'startReading')}</Text>
          </Pressable>
          <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
            <Pressable onPress={openStop} style={[styles.btn, styles.btnQuiet, styles.grow]} accessibilityRole="button">
              <Text style={styles.btnQuietText}>{ib(lang, 'logPages')}</Text>
            </Pressable>
            <Pressable onPress={openMove} style={[styles.btn, styles.btnQuiet, styles.grow]} accessibilityRole="button">
              <Text style={styles.btnQuietText}>{ib(lang, 'changePos')}</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border2, borderRadius: 16, padding: 14, gap: 9 },
  inline: { gap: 9 },
  focus: { gap: 12 },
  focusScreen: { backgroundColor: colors.cream },
  focusScroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.screen },
  focusAr: { fontFamily: amiri(), fontSize: fs(22), color: colors.green, textAlign: 'center' },
  focusRun: { alignItems: 'center', gap: 22, paddingTop: 18 },
  clock: { fontSize: fs(58), fontFamily: ff('700'), color: colors.ink, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  center: { justifyContent: 'center' },
  btnWide: { paddingHorizontal: 34 },
  thought: { alignSelf: 'stretch', gap: 9 },
  thoughtInput: { height: 42, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, fontFamily: ff('500'), fontSize: fs(14), color: colors.ink, backgroundColor: colors.card },
  thoughtRow: { alignItems: 'center', gap: 4 },
  link: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.green, textDecorationLine: 'underline' },
  head: { alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontSize: fs(14), fontFamily: ff('700'), color: colors.ink },
  count: { fontSize: fs(14), fontFamily: ff('700'), color: colors.green },
  portion: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.ink },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.ringTrack, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.green },
  meta: { fontSize: fs(11), fontFamily: ff('500'), color: colors.muted },
  panel: { gap: 9 },
  actions: { alignItems: 'center', gap: 9, flexWrap: 'wrap' },
  label: { fontSize: fs(12), fontFamily: ff('600'), color: colors.muted },
  running: { flex: 1, fontSize: fs(13), fontFamily: ff('700'), color: colors.green },
  input: { width: 64, height: 36, borderWidth: 1, borderColor: colors.border, borderRadius: 11, textAlign: 'center', fontFamily: ff('700'), fontSize: fs(14), color: colors.ink, padding: 0, backgroundColor: '#F7F4ED' },
  btn: { height: 36, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  btnPrimary: { backgroundColor: colors.green },
  btnPrimaryText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.white },
  btnQuiet: { backgroundColor: colors.tint },
  btnQuietText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.green },
  disabled: { opacity: 0.5 },
});
