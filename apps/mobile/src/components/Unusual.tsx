import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDate, type Flag } from '@bsa/core';
import type { Theme } from '../theme';
import { useMoney } from '../lib/money';
import { Block } from './Block';

const LABEL = { large: 'Large', duplicate: 'Possible duplicate', new: 'New merchant' } as const;

export function Unusual({ t, flags, onPick }: { t: Theme; flags: Flag[]; onPick: (merchant: string) => void }) {
  const { inr, mask } = useMoney();
  if (!flags.length) return null;
  const shown = flags.slice(0, 8);
  const tone = (k: Flag['kind']) => (k === 'large' ? t.out : k === 'duplicate' ? t.warn : t.accent);
  return (
    <Block t={t} title="Worth a second look" note={`${flags.length} payment${flags.length > 1 ? 's' : ''} stand out from your usual pattern. These are hints, not alarms.`}>
      {shown.map((f) => (
        <Pressable key={f.txn.id} onPress={() => onPick(f.txn.merchant)} style={[styles.row, { borderBottomColor: t.rule }]} accessibilityHint="Show this merchant's transactions">
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.badge, { color: tone(f.kind), borderColor: tone(f.kind) }]}>{LABEL[f.kind]}</Text>
            <Text style={{ color: t.ink, fontSize: 14, lineHeight: 20 }}>{mask(f.reason)}</Text>
            <Text style={{ color: t.muted, fontSize: 12 }}>
              {formatDate(f.txn.date)}, {f.txn.category}
            </Text>
          </View>
          <Text style={{ color: t.ink, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{inr(f.txn.amount, { decimals: false })}</Text>
        </Pressable>
      ))}
      {flags.length > shown.length && <Text style={{ color: t.muted, marginTop: 8, fontSize: 13 }}>and {flags.length - shown.length} more.</Text>}
    </Block>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  badge: { alignSelf: 'flex-start', fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1, overflow: 'hidden' },
});
