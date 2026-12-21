/**
 * "My readings" in Profile: each person picks which readings show on the Ibadah screen and how
 * many pages a day for Risale-i Nur and the Qur'an. Tap-first: one tap turns a reading on or off,
 * − / + changes the pages. Where to start is set on each card with "Change position".
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, ff, fs, radius } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { digits } from '../i18n/strings';
import { ib, ibt } from '../i18n/ibadahStrings';
import { AWRAD_DEFS, CURSOR_ORDER, QURAN_DEFS, type CursorKey } from '../data/ibadah';
import { dailyTarget } from '../data/wird';
import { isOn } from '../data/readingsSetup';

const STEPPED: CursorKey[] = ['risale', 'khatm'];
const STEP: Record<string, number> = { risale: 5, khatm: 1 };

export function ReadingsSetupCard() {
  const { lang, isRTL } = useI18n();
  const { readingsSetup: s, setReadingsSetup } = useStore();
  const keys = [...CURSOR_ORDER, ...QURAN_DEFS.map((d) => d.key), ...AWRAD_DEFS.map((d) => d.key)];

  const toggle = (key: string) =>
    setReadingsSetup({ ...s, off: isOn(s, key) ? [...s.off, key] : s.off.filter((k) => k !== key) });
  const step = (key: CursorKey, dir: 1 | -1) => {
    const n = Math.max(1, Math.min(300, dailyTarget(key, s) + dir * STEP[key]));
    setReadingsSetup({ ...s, perDay: { ...s.perDay, [key]: n } });
  };

  return (
    <View style={styles.wrap}>
      <Text style={[styles.hint, { textAlign: textStart(isRTL) }]}>{ib(lang, 'setupHint')}</Text>
      {keys.map((key) => {
        const on = isOn(s, key);
        const stepped = on && STEPPED.includes(key as CursorKey);
        return (
          <View key={key} style={[styles.row, { flexDirection: row(isRTL) }]}>
            <Pressable
              onPress={() => toggle(key)}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="switch"
              accessibilityState={{ checked: on }}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{ib(lang, key)}</Text>
            </Pressable>
            {stepped && (
              <View style={[styles.stepper, { flexDirection: row(isRTL) }]}>
                <Pressable onPress={() => step(key as CursorKey, -1)} style={styles.stepBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel={ib(lang, 'less')}>
                  <Text style={styles.stepText}>−</Text>
                </Pressable>
                <Text style={styles.perDay}>{ibt(lang, 'setupPerDay', { n: digits(dailyTarget(key as CursorKey, s), lang) })}</Text>
                <Pressable onPress={() => step(key as CursorKey, 1)} style={styles.stepBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel={ib(lang, 'more')}>
                  <Text style={styles.stepText}>+</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  hint: { fontSize: fs(12.5), fontFamily: ff('500'), color: colors.muted, lineHeight: 18 },
  row: { alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.inner, paddingVertical: 10, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.green, borderColor: colors.green },
  chipText: { fontSize: fs(13.5), fontFamily: ff('600'), color: colors.muted, textDecorationLine: 'line-through' },
  chipTextOn: { color: colors.white, textDecorationLine: 'none' },
  stepper: { alignItems: 'center', gap: 8 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: fs(18), fontFamily: ff('700'), color: colors.green },
  perDay: { fontSize: fs(13), fontFamily: ff('600'), color: colors.ink, minWidth: 96, textAlign: 'center' },
});
