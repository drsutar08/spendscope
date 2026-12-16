import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CATEGORIES, categoryColor, type CategoryTotal } from '@bsa/core';
import type { Theme } from '../theme';
import { getPref, setPref } from '../lib/prefs';
import { useMoney } from '../lib/money';
import { Block, Button } from './Block';
import { Chip } from './FilterBar';

type BudgetMap = Record<string, number>;

/** Monthly limit per category. The limit scales with the number of months in view. */
export function Budgets({ t, spending, months }: { t: Theme; spending: CategoryTotal[]; months: number }) {
  const { inr } = useMoney();
  const [budgets, setBudgets] = useState<BudgetMap>({});
  const [ready, setReady] = useState(false);
  const [cat, setCat] = useState('');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    getPref<BudgetMap>('budgets', {}).then((b) => (setBudgets(b), setReady(true)));
  }, []);
  useEffect(() => {
    if (ready) setPref('budgets', Object.keys(budgets).length ? budgets : null);
  }, [budgets, ready]);

  const spent = new Map(spending.map((c) => [c.category, c.total]));
  const rows = Object.entries(budgets)
    .map(([category, limit]) => {
      const cap = limit * Math.max(months, 1);
      const used = spent.get(category) ?? 0;
      return { category, cap, used, ratio: cap ? used / cap : 0 };
    })
    .sort((a, b) => b.ratio - a.ratio);
  const options = [...new Set([...CATEGORIES, ...spending.map((c) => c.category)])].filter((c) => !(c in budgets) && !/^(income|salary|transfer)/i.test(c));
  const value = Number(amount.replace(/,/g, ''));
  const canAdd = !!cat && value > 0;
  const over = rows.filter((r) => r.ratio > 1).length;

  return (
    <Block
      t={t}
      title="Budgets"
      note={`Monthly limits${months > 1 ? `, scaled to the ${months} months shown` : ''}. ${rows.length ? (over ? `${over} over budget.` : 'All within budget.') : 'Set one to track it.'}`}
    >
      {rows.map((r) => {
        const color = r.ratio > 1 ? t.out : r.ratio >= 0.8 ? t.warn : t.in;
        return (
          <View key={r.category} style={styles.item}>
            <View style={styles.head}>
              <View style={[styles.swatch, { backgroundColor: categoryColor(r.category) }]} />
              <Text style={{ color: t.ink, flex: 1, fontWeight: '500' }} numberOfLines={1}>
                {r.category}
              </Text>
              <Text style={{ color: r.ratio > 1 ? t.out : t.ink, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
                {inr(r.used, { decimals: false })} <Text style={{ color: t.muted, fontWeight: '400' }}>of {inr(r.cap, { decimals: false })}</Text>
              </Text>
              <Pressable
                onPress={() =>
                  setBudgets((b) => {
                    const { [r.category]: _gone, ...rest } = b;
                    return rest;
                  })
                }
                hitSlop={10}
                accessibilityLabel={`Remove ${r.category} budget`}
              >
                <Text style={{ color: t.muted, fontSize: 20, paddingHorizontal: 4 }}>×</Text>
              </Pressable>
            </View>
            <View style={[styles.track, { backgroundColor: t.paper }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.round(r.ratio * 100)) }}>
              <View style={{ width: `${Math.min(100, r.ratio * 100)}%`, height: '100%', borderRadius: 5, backgroundColor: color }} />
            </View>
            <Text style={{ color: t.muted, fontSize: 12 }}>
              {r.ratio > 1
                ? `${inr(r.used - r.cap, { decimals: false })} over (${Math.round(r.ratio * 100)}%)`
                : `${inr(r.cap - r.used, { decimals: false })} left (${Math.round(r.ratio * 100)}% used)`}
            </Text>
          </View>
        );
      })}

      <View style={[styles.add, { borderTopColor: t.ruleStrong }]}>
        <Text style={{ color: t.muted, fontSize: 12, marginBottom: 6 }}>Add a budget</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {options.map((c) => (
            <Chip key={c} t={t} label={c} on={cat === c} onPress={() => setCat(cat === c ? '' : c)} />
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <TextInput
            value={amount}
            onChangeText={(v) => setAmount(v.replace(/[^\d,]/g, ''))}
            placeholder="Monthly limit (₹)"
            placeholderTextColor={t.muted}
            keyboardType="number-pad"
            style={[styles.input, { color: t.ink, borderColor: t.ruleStrong, backgroundColor: t.paper }]}
            accessibilityLabel="Monthly limit"
          />
          <Button
            t={t}
            label="Add"
            disabled={!canAdd}
            onPress={() => {
              setBudgets((b) => ({ ...b, [cat]: Math.round(value) }));
              setCat('');
              setAmount('');
            }}
          />
        </View>
      </View>
    </Block>
  );
}

const styles = StyleSheet.create({
  item: { marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  track: { height: 10, borderRadius: 5, marginVertical: 6, overflow: 'hidden' },
  add: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, marginTop: 4 },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 15 },
});
