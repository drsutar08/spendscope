import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Theme } from '../theme';

export function Block({ t, title, note, children }: { t: Theme; title: string; note?: string; children: ReactNode }) {
  return (
    <View style={[styles.block, { backgroundColor: t.surface, borderColor: t.rule, shadowColor: t.ink }]}>
      <View style={styles.titleRow}>
        <View style={[styles.bar, { backgroundColor: t.accent }]} />
        <Text style={[styles.h2, { color: t.ink }]}>{title}</Text>
      </View>
      {note ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 4, marginLeft: 13 }}>{note}</Text> : null}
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
            backgroundColor: solid ? t.accent : kind === 'glass' ? 'rgba(255,255,255,0.12)' : 'transparent',
            borderColor: solid ? t.accent : kind === 'glass' ? 'rgba(255,255,255,0.3)' : t.ruleStrong,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  block: { borderWidth: 1, borderRadius: 20, padding: 18, shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { width: 5, height: 20, borderRadius: 3 },
  h2: { fontSize: 17, fontWeight: '600' },
  btn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, fontWeight: '600', textAlign: 'center', overflow: 'hidden' },
});
