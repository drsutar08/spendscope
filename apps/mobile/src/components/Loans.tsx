import { StyleSheet, Text, View } from 'react-native';
import { formatDate, type LoanSummary } from '@bsa/core';
import type { Theme } from '../theme';
import { useMoney } from '../lib/money';
import { Block } from './Block';

/** What each loan statement says. The EMIs themselves are counted once, from the bank account. */
export function Loans({ t, loans }: { t: Theme; loans: LoanSummary[] }) {
  const { inr } = useMoney();
  if (!loans.length) return null;
  const owed = loans.reduce((a, l) => a + (l.outstanding ?? 0), 0);
  const emis = loans.reduce((a, l) => a + (l.emi ?? 0), 0);

  return (
    <Block t={t} title="Loans" note="From your loan statements. Their EMIs are counted once, from your bank account.">
      <View style={[styles.total, { backgroundColor: t.accentSoft, borderColor: t.accentSoft }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>Principal still owed</Text>
          <Text style={[styles.big, { color: t.ink }]}>{inr(owed, { decimals: false })}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>EMIs each month</Text>
          <Text style={[styles.big, { color: t.ink }]}>{inr(emis, { decimals: false })}</Text>
        </View>
      </View>

      {loans.map((l) => {
        const repaid = l.financed && l.outstanding != null ? Math.max(0, Math.min(1, 1 - l.outstanding / l.financed)) : null;
        return (
          <View key={`${l.product}${l.accountSuffix}`} style={[styles.loan, { borderTopColor: t.rule }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.ink, fontWeight: '600' }}>{l.product}</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>
                  {l.lender ?? 'Lender'}
                  {l.accountSuffix ? `, account ending ${l.accountSuffix}` : ''}
                </Text>
              </View>
              {l.outstanding != null && (
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: t.ink, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{inr(l.outstanding, { decimals: false })}</Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>still owed</Text>
                </View>
              )}
            </View>

            {repaid != null && (
              <>
                <View style={[styles.track, { backgroundColor: t.paper }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(repaid * 100) }}>
                  <View style={{ width: `${repaid * 100}%`, height: '100%', borderRadius: 5, backgroundColor: t.in }} />
                </View>
                <Text style={{ color: t.muted, fontSize: 12 }}>
                  {Math.round(repaid * 100)}% of {inr(l.financed!, { decimals: false })} repaid
                </Text>
              </>
            )}

            <View style={styles.facts}>
              {l.emi != null && <Fact t={t} label="EMI" value={inr(l.emi, { decimals: false })} />}
              {l.rate != null && <Fact t={t} label="Interest rate" value={`${l.rate}%`} />}
              {l.endDate && <Fact t={t} label="Last EMI" value={formatDate(l.endDate).slice(3)} />}
              {l.principalPaid != null && l.interestPaid != null && (
                <Fact t={t} label="Paid in this statement" value={`${inr(l.principalPaid, { decimals: false })} principal, ${inr(l.interestPaid, { decimals: false })} interest`} wide />
              )}
            </View>
            {!!l.overdue && (
              <Text style={{ color: t.out, fontSize: 13, marginTop: 6 }}>{inr(l.overdue, { decimals: false })} was due and not yet paid when this statement was issued.</Text>
            )}
          </View>
        );
      })}
    </Block>
  );
}

function Fact({ t, label, value, wide }: { t: Theme; label: string; value: string; wide?: boolean }) {
  return (
    <View style={{ width: wide ? '100%' : '48%' }}>
      <Text style={{ color: t.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: t.ink, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  total: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, marginBottom: 6 },
  big: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  loan: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, marginTop: 12, gap: 6 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
});
