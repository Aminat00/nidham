/**
 * Pieces shared by every focus screen (Risale's and the generic one): the live clock text,
 * "Capture a thought", and where a tick item is read today.
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, ff, fs } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { digits, type Lang } from '../i18n/strings';
import { ib, ibt } from '../i18n/ibadahStrings';
import type { BinaryDef } from '../data/ibadah';
import { hizbDayOf, hizbRound, pagesText, type Pages } from '../data/wird';

/** "12:05" or "1:02:05" since the start. */
export function clockSince(startedAt: string): string {
  const t = Math.max(0, Math.floor((Date.now() - Date.parse(startedAt)) / 1000));
  const h = Math.floor(t / 3600);
  const m = String(Math.floor((t % 3600) / 60)).padStart(2, '0');
  const sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${m}:${sec}` : `${m}:${sec}`;
}

/** Where a tick item is read on `date`: "Hizb p. 7–14"; the weekly round adds its day. '' if no pages. */
export function whereText(a: BinaryDef, date: string, lang: Lang): string {
  const day = hizbDayOf(date);
  const ranges: Pages[] | null = a.key === 'hizbRound' ? hizbRound()[day] : a.pages ? [a.pages] : null;
  if (!ranges) return '';
  const where = `${ib(lang, a.book === 'mushaf' ? 'inMushaf' : 'inHizb')} ${digits(pagesText(ranges), lang)}`;
  return a.key === 'hizbRound' ? `${ibt(lang, 'roundDay', { d: digits(day + 1, lang) })} · ${where}` : where;
}

/** "Capture a thought": files one line to the Tasks backlog without leaving the focus screen. */
export function ThoughtCapture() {
  const { lang, isRTL } = useI18n();
  const { addCaptureTask } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(0);

  const save = () => {
    const title = text.trim();
    if (title) {
      addCaptureTask({ title, area: 'personal', category: 'task', urgency: 'someday', energy: 'light' });
      setSaved((n) => n + 1);
    }
    setText('');
    setOpen(false);
  };

  if (open) {
    return (
      <View style={styles.box}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={save}
          placeholder={ib(lang, 'thoughtHint')}
          placeholderTextColor={colors.muted2}
          returnKeyType="done"
          autoFocus
          style={[styles.input, { textAlign: textStart(isRTL) }]}
        />
        <View style={[styles.actions, { flexDirection: row(isRTL) }]}>
          <Pressable onPress={save} style={[styles.btn, styles.btnPrimary]} accessibilityRole="button">
            <Text style={styles.btnPrimaryText}>{ib(lang, 'save')}</Text>
          </Pressable>
          <Pressable onPress={() => { setText(''); setOpen(false); }} style={[styles.btn, styles.btnQuiet]} accessibilityRole="button">
            <Text style={styles.btnQuietText}>{ib(lang, 'cancel')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.closed}>
      {saved > 0 ? <Text style={styles.meta}>{ibt(lang, 'thoughtsSaved', { n: digits(saved, lang) })}</Text> : null}
      <Pressable onPress={() => setOpen(true)} hitSlop={8} accessibilityRole="button">
        <Text style={styles.link}>{ib(lang, 'captureThought')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', gap: 9 },
  input: { height: 42, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, fontFamily: ff('500'), fontSize: fs(14), color: colors.ink, backgroundColor: colors.card },
  actions: { alignItems: 'center', justifyContent: 'center', gap: 9 },
  closed: { alignItems: 'center', gap: 4 },
  meta: { fontSize: fs(11), fontFamily: ff('500'), color: colors.muted },
  link: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.green, textDecorationLine: 'underline' },
  btn: { height: 36, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: colors.green },
  btnPrimaryText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.white },
  btnQuiet: { backgroundColor: colors.tint },
  btnQuietText: { fontSize: fs(12.5), fontFamily: ff('700'), color: colors.green },
});
