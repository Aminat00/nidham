/**
 * A zone's identity on the Tasks and Goals tabs: accent dot + title + count chip + a
 * one-line purpose. Weight varies by tone (loud → quiet).
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, ff, fs, radius } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';
import { digits, type Lang } from '../i18n/strings';

export type ZoneTone = 'loud' | 'medium' | 'quiet';

export function ZoneHeader({ tone, title, subtitle, count, isRTL, lang }: { tone: ZoneTone; title: string; subtitle: string; count: number; isRTL: boolean; lang: Lang }) {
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
});
