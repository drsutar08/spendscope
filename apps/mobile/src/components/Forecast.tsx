import { StyleSheet, Text, View } from 'react-native';
import { buildForecast, formatDate, type Analysis } from '@bsa/core';
import type { Theme } from '../theme';
import { useMoney } from '../lib/money';
import { Block } from './Block';

/** Next month, estimated from what repeats. Uses the whole statement, not the chosen period. */
export function Forecast({ t, analysis }: { t: Theme; analysis: Analysis }) {
  const { inr } = useMoney();
  const f = buildForecast(analysis);
  if (!f) return null;
  const { start, end, change, other, income, bills, label } = f;
  const signed = (n: number) => `${n < 0 ? '-' : '+'}${inr(Math.abs(n), { decimals: false })}`;

  const Row = ({ name, note, amt, sign }: { name: string; note: string; amt: number; sign: '+' | '-' }) => (
    <View style={[styles.row, { borderBottomColor: t.rule }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink }}>{name}</Text>
        <Text style={{ color: t.muted, fontSize: 12 }}>{note}</Text>
      </View>
      <Text style={{ color: sign === '+' ? t.in : t.ink, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
        {sign}
        {inr(amt, { decimals: false })}
      </Text>
    </View>
  );

  return (
    <Block t={t} title={`Looking ahead to ${label}`} note="An estimate from what repeats each month. It cannot know about one-off payments.">
      <View style={[styles.hero, { backgroundColor: t.accentSoft, borderColor: t.accentSoft }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>{start != null ? `Balance on ${formatDate(f.endDate)}` : 'Expected change'}</Text>
          <Text style={[styles.big, { color: t.ink }]}>{start != null ? inr(start, { decimals: false }) : signed(change)}</Text>
        </View>
        {end != null && (
          <>
            <Text style={{ color: t.muted, fontSize: 22 }}>→</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.muted, fontSize: 12 }}>Likely at end of {label}</Text>
              <Text style={[styles.big, { color: end < 0 ? t.out : change >= 0 ? t.in : t.ink }]}>{inr(end, { decimals: false })}</Text>
            </View>
          </>
        )}
      </View>
      {end != null && end < 0 && (
        <Text style={{ color: t.out, fontWeight: '500', marginTop: 10 }}>Money out is expected to be more than money in. You may run short before the month ends.</Text>
      )}
      <View style={{ marginTop: 8 }}>
        {income.map((r) => (
          <Row key={`i${r.merchant}`} name={r.merchant} note="expected income" amt={r.averageAmount} sign="+" />
        ))}
        {bills.map((r) => (
          <Row key={`b${r.merchant}`} name={r.merchant} note={r.category} amt={r.averageAmount} sign="-" />
        ))}
        {other > 0 && <Row name="Everything else" note="your usual other spending" amt={other} sign="-" />}
      </View>
    </Block>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1 },
  big: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
