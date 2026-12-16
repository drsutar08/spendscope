import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { categoryColor, formatDate, type Analysis, type Delta, type Flag, type LoanSummary, type Transaction } from '@bsa/core';
import { fonts, type Theme } from '../theme';
import { BalanceLine, MonthlyBars, RankBars, SpendDonut } from '../components/Charts';
import { Block, Button } from '../components/Block';
import { Budgets } from '../components/Budgets';
import { SavingsGoal } from '../components/SavingsGoal';
import { Forecast } from '../components/Forecast';
import { Unusual } from '../components/Unusual';
import { NeedsCategory } from '../components/NeedsCategory';
import { Loans } from '../components/Loans';
import { useMoney } from '../lib/money';

/** Insights shown before "Show more". */
const INSIGHTS_SHOWN = 4;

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
  const [allInsights, setAllInsights] = useState(false);
  const chartW = Math.min(width, 700) - 32 - 40;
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
      <View style={[styles.filterCard, { backgroundColor: t.surface }]}>{filters}</View>

      <View style={[styles.hero, { backgroundColor: t.hero }]}>
        <Text style={{ color: t.heroMuted, fontSize: 13, lineHeight: 18 }}>
          {banks || 'Your statement'} · {formatDate(s.startDate!)} to {formatDate(s.endDate!)} · {s.count} transactions
        </Text>
        <Text style={[styles.h1, { color: '#FFFFFF' }]} accessibilityRole="header">
          <Text style={{ color: t.heroIn }}>{inr(s.totalCredit, { decimals: false })}</Text> in,{'\n'}
          <Text style={{ color: t.heroOut }}>{inr(s.totalDebit, { decimals: false })}</Text> out.
        </Text>

        <View style={styles.figures}>
          {[
            ['Net', inr(s.net, { decimals: false }), s.net >= 0 ? t.heroIn : t.heroOut],
            ['Spent / month', inr(s.avgMonthlySpend, { decimals: false }), '#FFFFFF'],
            ...(s.savingsRate != null && s.savingsRate >= 0 ? [['Kept of income', `${Math.round(s.savingsRate * 100)}%`, '#FFFFFF']] : []),
            ...(s.closingBalance != null ? [['Balance now', inr(s.closingBalance, { decimals: false }), '#FFFFFF']] : []),
          ].map(([label, value, color]) => (
            <View key={label} style={[styles.figure, { backgroundColor: t.hero2 }]}>
              <Text style={{ color: t.heroMuted, fontSize: 12 }}>{label}</Text>
              <Text style={[styles.figureValue, { color }]}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button t={t} kind="glass" label="Excel report" onPress={onExcel} />
          </View>
          <View style={{ flex: 1 }}>
            <Button t={t} kind="glass" label="PDF summary" onPress={onPdf} />
          </View>
        </View>
      </View>

      <Block t={t} title="Worth knowing">
        <View style={{ gap: 10 }}>
          {(allInsights ? a.insights : a.insights.slice(0, INSIGHTS_SHOWN)).map((line, i) => (
            <View key={line} style={[styles.insight, { backgroundColor: [t.tintOut, t.tintAcc, t.tintIn][i % 3] }]}>
              <Text style={{ color: t.ink, fontSize: 15, lineHeight: 21 }}>{mask(line)}</Text>
            </View>
          ))}
          {a.insights.length > INSIGHTS_SHOWN && (
            <Pressable onPress={() => setAllInsights((x) => !x)} accessibilityRole="button" style={[styles.more, { backgroundColor: t.paper }]}>
              <Text style={{ color: t.ink, fontWeight: '600', fontSize: 14 }}>{allInsights ? 'Show fewer' : `Show ${a.insights.length - INSIGHTS_SHOWN} more`}</Text>
            </Pressable>
          )}
        </View>
      </Block>

      {warnings.length > 0 && (
        <View style={[styles.notes, { backgroundColor: t.warnSoft }]}>
          {warnings.map((w) => (
            <Text key={w} style={{ color: t.ink, fontSize: 14 }}>
              {w}
            </Text>
          ))}
        </View>
      )}

      <NeedsCategory t={t} transactions={transactions} onCategory={onCategory} />

      <Block t={t} title="Where it went" note={`Tap a category to see its transactions.${delta ? ` Arrows compare with ${compareLabel}.` : ''}`}>
        <SpendDonut data={a.spendingByCategory} t={t} onPick={onPickCategory} delta={delta} compareLabel={compareLabel} />
      </Block>

      <Block t={t} title="Month by month">
        <View style={styles.key}>
          <Text style={{ color: t.ink2, fontSize: 13 }}><Text style={{ color: t.barIn }}>■</Text> In   <Text style={{ color: t.barOut }}>■</Text> Out</Text>
        </View>
        <MonthlyBars data={a.monthly} t={t} width={chartW} />
      </Block>

      <Block t={t} title="Every month, without fail">
        {a.recurring.length ? (
          <View style={styles.tiles}>
            {a.recurring.map((r) => (
              <View key={r.type + r.merchant} style={[styles.tile, { borderColor: t.rule }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={[styles.swatch, { backgroundColor: categoryColor(r.category) }]} />
                  <Text style={{ color: t.muted, fontSize: 12, flex: 1 }} numberOfLines={1}>
                    {r.merchant}
                  </Text>
                </View>
                <Text style={[styles.tileAmt, { color: r.type === 'credit' ? t.in : t.ink }]}>
                  {r.type === 'credit' ? '+' : ''}
                  {inr(r.averageAmount, { decimals: false })}
                </Text>
                <Text style={{ color: t.muted, fontSize: 12, lineHeight: 16 }}>
                  {r.category}, {r.occurrences} times, last {formatDate(r.lastDate)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={{ color: t.muted }}>No repeating payments yet. Add two or more months of statements to find subscriptions, EMIs and rent.</Text>
        )}
      </Block>

      <Budgets t={t} spending={a.spendingByCategory} months={a.monthly.length} />
      <SavingsGoal t={t} monthly={a.monthly} />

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

      <Forecast t={t} analysis={full} />
      <Loans t={t} loans={loans} />
      <Unusual t={t} flags={flags} onPick={onPickMerchant} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, paddingBottom: 40, gap: 16, maxWidth: 700, width: '100%', alignSelf: 'center' },
  hero: { borderRadius: 24, padding: 22, gap: 18 },
  filterCard: { borderRadius: 18, padding: 14 },
  h1: { fontSize: 32, fontFamily: fonts.display, letterSpacing: -0.6, lineHeight: 38, fontVariant: ['tabular-nums'] },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  figure: { flexGrow: 1, flexBasis: '45%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  figureValue: { fontSize: 22, fontFamily: fonts.display, marginTop: 2, fontVariant: ['tabular-nums'] },
  notes: { padding: 14, borderRadius: 16, gap: 6 },
  insight: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  more: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, minHeight: 40 },
  key: { position: 'absolute', right: 0, top: -30 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: 16, padding: 12, gap: 2 },
  tileAmt: { fontSize: 20, fontFamily: fonts.display, fontVariant: ['tabular-nums'] },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
