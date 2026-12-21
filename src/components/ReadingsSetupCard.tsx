/**
 * "My readings" in Profile: each person picks which readings show on the Ibadah screen and how
 * many pages a day for Risale-i Nur and the Qur'an. Tap-first: one tap turns a reading on or off,
 * − / + changes the pages. Where to start is set on each card with "Change position".
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, ff, fs, radius } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../state/store';
import { digits } from '../i18n/strings';
import { ib, ibt } from '../i18n/ibadahStrings';
import { AWRAD_DEFS, CURSOR_ORDER, QURAN_DEFS, RISALE_BOOKS, type CursorKey } from '../data/ibadah';
import { dailyTarget } from '../data/wird';
import { fullRisaleOrder, isOn, moveBook, toggleBookDone } from '../data/readingsSetup';
import { ChevronDownIcon } from './Icons';

const STEPPED: CursorKey[] = ['risale', 'khatm'];
const STEP: Record<string, number> = { risale: 5, khatm: 1 };

export function ReadingsSetupCard() {
  const { lang, isRTL } = useI18n();
  const { readingsSetup: s, setReadingsSetup, ibadahCursors } = useStore();
  const [showOrder, setShowOrder] = useState(false);
  const order = fullRisaleOrder(s);
  const current = ibadahCursors.risale.seg;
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
            {key === 'risale' && on && (
              <View style={styles.orderBox}>
                <Pressable onPress={() => setShowOrder((v) => !v)} style={[styles.orderHead, { flexDirection: row(isRTL) }]} accessibilityRole="button">
                  <Text style={styles.orderTitle}>{ib(lang, 'bookOrder')}</Text>
                  <View style={showOrder ? styles.chevUp : undefined}><ChevronDownIcon size={11} color={colors.muted} /></View>
                </Pressable>
                {showOrder &&
                  order.map((book, n) => (
                    <View key={book} style={[styles.bookRow, { flexDirection: row(isRTL) }]}>
                      <Text style={styles.bookNum}>{digits(n + 1, lang)}</Text>
                      {/* Tap a book to mark it read (skipped, counted as read). Not the one being read now. */}
                      <Pressable
                        onPress={() => setReadingsSetup({ ...s, risaleOrder: order, risaleDone: toggleBookDone(s, book) })}
                        disabled={book === current}
                        style={styles.bookTap}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: !!s.risaleDone?.includes(book) }}
                        accessibilityHint={ib(lang, 'markRead')}
                      >
                        <Text style={[styles.bookName, s.risaleDone?.includes(book) && styles.bookRead, book === current && styles.bookCur, { textAlign: textStart(isRTL) }]} numberOfLines={1}>
                          {s.risaleDone?.includes(book) ? '✓ ' : ''}{lang === 'ar' ? RISALE_BOOKS[book].ar : RISALE_BOOKS[book].name} · {digits(RISALE_BOOKS[book].pages, lang)}
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => setReadingsSetup({ ...s, risaleOrder: moveBook(order, n, -1) })} disabled={n === 0} style={[styles.stepBtn, n === 0 && styles.dim]} hitSlop={4} accessibilityRole="button" accessibilityLabel={ib(lang, 'moveUp')}>
                        <Text style={styles.stepText}>↑</Text>
                      </Pressable>
                      <Pressable onPress={() => setReadingsSetup({ ...s, risaleOrder: moveBook(order, n, 1) })} disabled={n === order.length - 1} style={[styles.stepBtn, n === order.length - 1 && styles.dim]} hitSlop={4} accessibilityRole="button" accessibilityLabel={ib(lang, 'moveDown')}>
                        <Text style={styles.stepText}>↓</Text>
                      </Pressable>
                    </View>
                  ))}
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
  orderBox: { width: '100%', gap: 6 },
  orderHead: { alignItems: 'center', gap: 6, paddingVertical: 6 },
  orderTitle: { fontSize: fs(13), fontFamily: ff('700'), color: colors.green },
  chevUp: { transform: [{ rotate: '180deg' }] },
  bookRow: { alignItems: 'center', gap: 8 },
  bookNum: { fontSize: fs(12), fontFamily: ff('700'), color: colors.muted2, minWidth: 20 },
  bookTap: { flex: 1, paddingVertical: 6 },
  bookRead: { color: colors.muted, textDecorationLine: 'line-through' },
  bookCur: { color: colors.green, fontFamily: ff('700') },
  bookName: { fontSize: fs(13), fontFamily: ff('600'), color: colors.ink },
  dim: { opacity: 0.3 },
  perDay: { fontSize: fs(13), fontFamily: ff('600'), color: colors.ink, minWidth: 96, textAlign: 'center' },
});
