import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, type Theme } from '../theme';

export function Block({ t, title, note, children }: { t: Theme; title: string; note?: string; children: ReactNode }) {
  return (
    <View style={[styles.block, { backgroundColor: t.surface }]}>
      <Text style={[styles.h2, { color: t.ink }]} accessibilityRole="header">
        {title}
      </Text>
      {note ? <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20, marginTop: 4 }}>{note}</Text> : null}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );
}

export function Button({ t, label, onPress, kind = 'primary', disabled }: { t: Theme; label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'glass'; disabled?: boolean }) {
  const solid = kind === 'primary';
  return (
    <View style={{ opacity: disabled ? 0.45 : 1 }}>
      <Text
        onPress={disabled ? undefined : onPress}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        style={[
          styles.btn,
          {
            color: solid ? t.accentInk : kind === 'danger' ? t.out : kind === 'glass' ? '#FFFFFF' : t.ink,
            backgroundColor: solid ? t.accent : kind === 'glass' ? t.hero2 : t.paper,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  block: { borderRadius: 24, padding: 20 },
  h2: { fontSize: 19, fontFamily: fonts.display, letterSpacing: -0.2 },
  btn: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 44, fontSize: 15, fontWeight: '600', textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden' },
});
