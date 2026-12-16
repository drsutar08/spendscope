import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { categoryColor, formatDate, type Analysis, type Delta, type Flag, type LoanSummary, type Transaction } from '@bsa/core';
import type { Theme } from '../theme';
import { BalanceLine, MonthlyBars, RankBars, SpendStrip } from '../components/Charts';
import { Block, Button } from '../components/Block';
import { Budgets } from '../components/Budgets';
import { SavingsGoal } from '../components/SavingsGoal';
import { Forecast } from '../components/Forecast';
import { Unusual } from '../components/Unusual';
import { NeedsCategory } from '../components/NeedsCategory';
import { Loans } from '../components/Loans';
import { useMoney } from '../lib/money';

interface Props {
  t: Theme;
  /** Analysis of the chosen account and period. */
  a: Analysis;
  /** Analysis of the whole chosen account, ignoring the period (for the forecast). */
  full: Analysis;
  banks: string;
  running: boolean;
  warnings: string[];
  filters: ReactNode;
  delta?: Record<string, Delta>;
  compareLabel?: string;
  flags: Flag[];
  merchant: string;
  /** The rows in view, for the "needs a category" card. */
  transactions: Transaction[];
  loans: LoanSummary[];
  onCategory: (id: string, merchant: string, category: string, allFromMerchant: boolean) => void;
  onPickCategory: (c: string) => void;
  onPickMerchant: (m: string) => void;
  onExcel: () => void;
  onPdf: () => void;
}

export function OverviewScreen({ t, a, full, banks, running, warnings, filters, delta, compareLabel, flags, merchant, transactions, loans, onCategory, onPickCategory, onPickMerchant, onExcel, onPdf }: Props) {
  const { width } = useWindowDimensions();
  const { inr, mask } = useMoney();
  const chartW = Math.min(width, 700) - 40 - 32;
  const s = a.summary;

  if (!s.count) {
    return (
      <ScrollView contentContainerStyle={styles.wrap}>
        {filters}
        <Block t={t} title="No transactions here" note="Pick another month, widen the dates, or choose another account. Rows that appear in two statements are kept once.">
          <View />
        </Block>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={[styles.filterCard, { backgroundColor: t.surface, borderColor: t.rule }]}>{filters}</View>

      <View style={[styles.hero, { backgroundColor: t.hero }]}>
        <View pointerEvents="none" style={styles.glowA} />
        <View pointerEvents="none" style={styles.glowB} />
        <Text style={{ color: 'rgba(255,255,255,0.72)', fontSize: 13 }}>
          {banks || 'Your statement'}, {formatDate(s.startDate!)} to {formatDate(s.endDate!)}, {s.count} transactions
        </Text>
        <Text style={[styles.h1, { color: '#FFFFFF' }]}>
          <Text style={{ color: t.heroIn }}>{inr(s.totalCredit, { decimals: false })}</Text> came in and{' '}
          <Text style={{ color: t.heroOut }}>{inr(s.totalDebit, { decimals: false })}</Text> went out.
        </Text>

        <View style={styles.figures}>
          {[
            ['Net', inr(s.net), s.net >= 0 ? t.heroIn : t.heroOut],
            ['Average spend a month', inr(s.avgMonthlySpend, { decimals: false }), '#FFFFFF'],
            ...(s.savingsRate != null && s.savingsRate >= 0 ? [['Kept of income', `${Math.round(s.savingsRate * 100)}%`, '#FFFFFF']] : []),
            ...(s.closingBalance != null ? [['Closing balance', inr(s.closingBalance), '#FFFFFF']] : []),
          ].map(([label, value, color]) => (
            <View key={label} style={styles.figure}>
              <Text style={{ color: 'rgba(255,255,255,0.68)', fontSize: 10, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' }}>{label}</Text>
              <Text style={[styles.figureValue, { color }]}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <View style={{ flex: 1 }}>
            <Button t={t} kind="glass" label="Excel report" onPress={onExcel} />
          </View>
          <View style={{ flex: 1 }}>
            <Button t={t} kind="glass" label="PDF summary" onPress={onPdf} />
          </View>
        </View>
      </View>

      {warnings.length > 0 && (
        <View style={[styles.notes, { backgroundColor: t.surface, borderColor: t.ruleStrong, borderLeftColor: t.warn }]}>
          {warnings.map((w) => (
            <Text key={w} style={{ color: t.ink, fontSize: 14 }}>
              {w}
            </Text>
          ))}
        </View>
      )}

      <NeedsCategory t={t} transactions={transactions} onCategory={onCategory} />

      <Block t={t} title="Where it went" note={`Tap a category to see its transactions.${delta ? ` Arrows compare with ${compareLabel}.` : ''}`}>
        <SpendStrip data={a.spendingByCategory} t={t} onPick={onPickCategory} delta={delta} compareLabel={compareLabel} />
      </Block>

      <Budgets t={t} spending={a.spendingByCategory} months={a.monthly.length} />
      <SavingsGoal t={t} monthly={a.monthly} />

      <Block t={t} title="Month by month">
        <MonthlyBars data={a.monthly} t={t} width={chartW} />
      </Block>

      <Block t={t} title={running ? 'Running total' : 'Balance'}>
        <BalanceLine data={a.balanceSeries} t={t} width={chartW} />
      </Block>

      <Block t={t} title="Paid most to" note="Tap a merchant to see its transactions.">
        <RankBars
          t={t}
          active={merchant}
          onPick={onPickMerchant}
          rows={a.topMerchants.slice(0, 8).map((m) => ({
            label: m.merchant,
            value: m.total,
            sub: `${m.count} payment${m.count > 1 ? 's' : ''}, ${m.category}`,
            color: categoryColor(m.category),
          }))}
        />
      </Block>

      <Block t={t} title="Repeats every month">
        {a.recurring.length ? (
          a.recurring.map((r) => (
            <View key={r.type + r.merchant} style={[styles.row, { borderBottomColor: t.rule }]}>
              <View style={[styles.swatch, { backgroundColor: categoryColor(r.category) }]} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.ink }}>{r.merchant}</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>
                  {r.category}, {r.occurrences} times, last {formatDate(r.lastDate)}
                </Text>
              </View>
              <Text style={[styles.amt, { color: r.type === 'credit' ? t.in : t.ink }]}>
                {r.type === 'credit' ? '+' : ''}
                {inr(r.averageAmount, { decimals: false })}
              </Text>
            </View>
          ))
        ) : (
          <Text style={{ color: t.muted }}>No repeating payments yet. Add two or more months of statements to find subscriptions, EMIs and rent.</Text>
        )}
      </Block>

      <Block t={t} title="Worth knowing">
        {a.insights.map((line) => (
          <View key={line} style={[styles.row, { borderBottomColor: t.rule }]}>
            <View style={[styles.dot, { backgroundColor: t.accent }]} />
            <Text style={{ color: t.ink, flex: 1, fontSize: 15, lineHeight: 21 }}>{mask(line)}</Text>
          </View>
        ))}
      </Block>

      <Forecast t={t} analysis={full} />
      <Loans t={t} loans={loans} />
      <Unusual t={t} flags={flags} onPick={onPickMerchant} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 40, gap: 18, maxWidth: 700, width: '100%', alignSelf: 'center' },
  hero: { borderRadius: 26, padding: 22, overflow: 'hidden' },
  glowA: { position: 'absolute', right: -90, top: -110, width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(143,168,255,0.22)' },
  glowB: { position: 'absolute', left: -80, bottom: -120, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(127,224,180,0.10)' },
  filterCard: { borderWidth: 1, borderRadius: 18, padding: 14 },
  h1: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6, lineHeight: 36, fontVariant: ['tabular-nums'], marginTop: 10 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  figure: { flexGrow: 1, flexBasis: '45%', backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  figureValue: { fontSize: 20, fontWeight: '700', marginTop: 3, fontVariant: ['tabular-nums'] },
  notes: { padding: 14, borderWidth: 1, borderLeftWidth: 4, borderRadius: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  swatch: { width: 12, height: 12, borderRadius: 3, marginTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  amt: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
