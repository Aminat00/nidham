/**
 * "Logged today": each finished timer session of the day, with minutes and the one-line
 * note typed at stop. The raw time log; weekly totals and analytics come later (roadmap 13).
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from './Card';
import { dayLog } from '../state/focusLog';
import { useStore } from '../state/store';
import { useClock } from '../state/clock';
import { useI18n } from '../i18n/I18nContext';
import { ib, ibt } from '../i18n/ibadahStrings';
import { digits } from '../i18n/strings';
import { colors, ff, fs } from '../theme/tokens';
import { row, textStart } from '../theme/rtl';

export function TimeLogCard() {
  const { lang, isRTL } = useI18n();
  const { today } = useClock();
  const { focusSessions, rhythms, getItem } = useStore();
  const log = dayLog(focusSessions, today);
  if (log.length === 0) return null;

  const titleOf = (id: string) =>
    id.startsWith('rh_') ? rhythms.find((r) => `rh_${r.id}` === id)?.title ?? ''
    : id.startsWith('ib_') ? ib(lang, id.slice(3))
    : getItem(id)?.title ?? '';
  const total = log.reduce((n, s) => n + (s.focusedMin ?? 0), 0);

  return (
    <Card style={styles.card}>
      <View style={[styles.head, { flexDirection: row(isRTL) }]}>
        <Text style={styles.title}>{ib(lang, 'loggedToday')}</Text>
        <Text style={styles.meta}>{ibt(lang, 'minLogged', { n: digits(total, lang) })}</Text>
      </View>
      {log.map((s) => (
        <View key={s.id} style={styles.entry}>
          <View style={[styles.head, { flexDirection: row(isRTL) }]}>
            <Text style={[styles.name, { textAlign: textStart(isRTL) }]} numberOfLines={1}>{titleOf(s.itemId)}</Text>
            <Text style={styles.meta}>{digits(new Date(s.startedAt).toTimeString().slice(0, 5), lang)} · {digits(s.focusedMin ?? 0, lang)}′</Text>
          </View>
          {s.note ? <Text style={[styles.note, { textAlign: textStart(isRTL) }]}>{s.note}</Text> : null}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  head: { justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontFamily: ff('700'), fontSize: fs(15), color: colors.ink },
  entry: { gap: 2 },
  name: { flex: 1, fontFamily: ff('600'), fontSize: fs(14), color: colors.ink },
  note: { fontFamily: ff('500'), fontSize: fs(13), color: colors.muted },
  meta: { fontFamily: ff('500'), fontSize: fs(12), color: colors.muted },
});
