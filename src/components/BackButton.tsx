/**
 * The app's one standard back control — a circular pill with a chevron, always in the
 * leading (start) position of a screen header. RTL-aware: the chevron flips to point the
 * way "back" actually is. Every drill-in / overlay screen uses this instead of an ad-hoc ✕.
 */

import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ChevronLeftIcon } from './Icons';
import { useI18n } from '../i18n/I18nContext';
import { colors } from '../theme/tokens';

export function BackButton({ onPress, label = 'Back' }: { onPress: () => void; label?: string }) {
  const { isRTL } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={styles.btn}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <ChevronLeftIcon size={20} style={isRTL ? styles.flip : undefined} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: { transform: [{ scaleX: -1 }] },
});
