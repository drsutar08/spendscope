import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { CATEGORIES, categoryColor, formatDate, sortChronological, type Transaction } from '@bsa/core';
import type { Theme } from '../theme';
import { useMoney } from '../lib/money';

interface Props {
  t: Theme;
  transactions: Transaction[];
  category: string;
  setCategory: (c: string) => void;
  merchant: string;
  setMerchant: (m: string) => void;
  /** Shown under the search box when the dashboard is narrowed to an account or period. */
  scopeNote?: string;
  onCategory: (id: string, merchant: string, category: string, allFromMerchant: boolean) => void;
  onExport: (rows: Transaction[]) => void;
}

export function TransactionsScreen({ t, transactions, category, setCategory, merchant, setMerchant, scopeNote, onCategory, onExport }: Props) {
  const { inr } = useMoney();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<'all' | 'debit' | 'credit'>('all');
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [applyAll, setApplyAll] = useState(true);

  const categories = useMemo(() => [...new Set([...CATEGORIES, ...transactions.map((x) => x.category)])], [transactions]);
  const used = useMemo(() => [...new Set(transactions.map((x) => x.category))].sort(), [transactions]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortChronological(
      transactions.filter(
        (x) =>
          (type === 'all' || x.type === type) &&
          (!category || x.category === category) &&
          (!merchant || x.merchant === merchant) &&
          (!q || x.description.toLowerCase().includes(q) || x.merchant.toLowerCase().includes(q) || String(x.amount).includes(q)),
      ),
    ).reverse();
  }, [transactions, query, type, category, merchant]);

  const totalIn = rows.reduce((a, x) => a + (x.type === 'credit' ? x.amount : 0), 0);
  const totalOut = rows.reduce((a, x) => a + (x.type === 'debit' ? x.amount : 0), 0);

  const chip = (label: string, on: boolean, onPress: () => void, color?: string) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={[styles.chip, { borderColor: on ? t.accent : t.surface, backgroundColor: on ? t.accent : t.surface }]}
      accessibilityState={{ selected: on }}
    >
      {color ? <View style={[styles.swatch, { backgroundColor: color }]} /> : null}
      <Text style={{ color: on ? t.accentInk : t.ink, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.head}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search narration, merchant or amount"
          placeholderTextColor={t.muted}
          style={[styles.search, { color: t.ink, borderColor: t.surface, backgroundColor: t.surface }]}
          clearButtonMode="while-editing"
          autoCorrect={false}
        />
        {merchant ? (
          <View style={styles.chips}>
            {chip(`Only ${merchant}  ×`, true, () => setMerchant(''))}
          </View>
        ) : null}
        <View style={styles.chips}>
          {chip('All', type === 'all', () => setType('all'))}
          {chip('Money out', type === 'debit', () => setType('debit'))}
          {chip('Money in', type === 'credit', () => setType('credit'))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {chip('All categories', !category, () => setCategory(''))}
          {used.map((c) => chip(c, category === c, () => setCategory(category === c ? '' : c), categoryColor(c)))}
        </ScrollView>
        {scopeNote ? <Text style={{ color: t.muted, fontSize: 12 }}>{scopeNote}</Text> : null}
        <View style={styles.meta}>
          <Text style={{ color: t.muted, fontSize: 13, flex: 1 }}>
            {rows.length} shown, <Text style={{ color: t.in }}>{inr(totalIn, { decimals: false })}</Text> in,{' '}
            <Text style={{ color: t.out }}>{inr(totalOut, { decimals: false })}</Text> out
          </Text>
          <Pressable onPress={() => onExport(rows)} hitSlop={8}>
            <Text style={{ color: t.accent, fontWeight: '600' }}>Share CSV</Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(x) => x.id}
        initialNumToRender={20}
        windowSize={10}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        ListEmptyComponent={
          <Text style={{ color: t.muted, paddingVertical: 28 }}>
            No transactions match. Clear the search or pick another category.
          </Text>
        }
        renderItem={({ item: x }) => (
          <Pressable
            onPress={() => setEditing(x)}
            style={[styles.row, { borderBottomColor: t.rule }]}
            accessibilityHint="Change category"
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: t.ink, fontWeight: '500' }} numberOfLines={1}>
                {x.merchant}
              </Text>
              <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>
                {formatDate(x.date)}, {x.mode !== 'OTHER' ? `${x.mode}, ` : ''}
                {x.description}
              </Text>
              <View style={styles.catTag}>
                <View style={[styles.swatch, { backgroundColor: categoryColor(x.category) }]} />
                <Text style={{ color: t.muted, fontSize: 12 }}>{x.category}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.amt, { color: x.type === 'credit' ? t.in : t.out }]}>
                {x.type === 'credit' ? '+' : '−'}
                {inr(x.amount).replace('₹', '')}
              </Text>
              {x.balance != null && (
                <Text style={{ color: t.muted, fontSize: 12, fontVariant: ['tabular-nums'] }}>
                  {inr(x.balance).replace('₹', '')}
                </Text>
              )}
            </View>
          </Pressable>
        )}
      />

      <Modal visible={!!editing} animationType="slide" transparent onRequestClose={() => setEditing(null)}>
        <Pressable style={styles.backdrop} onPress={() => setEditing(null)} />
        <View style={[styles.sheet, { backgroundColor: t.surface }]}>
          <Text style={{ color: t.ink, fontSize: 17, fontWeight: '600' }}>Change category</Text>
          <Text style={{ color: t.muted, marginTop: 2 }} numberOfLines={2}>
            {editing?.merchant}, {editing ? inr(editing.amount) : ''}
          </Text>
          <View style={styles.switchRow}>
            <Text style={{ color: t.ink, flex: 1 }}>Apply to every payment with {editing?.merchant}</Text>
            <Switch value={applyAll} onValueChange={setApplyAll} />
          </View>
          <ScrollView style={{ maxHeight: 360 }}>
            {categories.map((c) => (
              <Pressable
                key={c}
                onPress={() => {
                  if (editing) onCategory(editing.id, editing.merchant, c, applyAll);
                  setEditing(null);
                }}
                style={[styles.catRow, { borderBottomColor: t.rule }]}
              >
                <View style={[styles.swatch, { backgroundColor: categoryColor(c) }]} />
                <Text style={{ color: t.ink, flex: 1, fontWeight: editing?.category === c ? '700' : '400' }}>{c}</Text>
                {editing?.category === c && <Text style={{ color: t.muted }}>Current</Text>}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  search: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 6 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  catTag: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  amt: { fontWeight: '600', fontVariant: ['tabular-nums'], fontSize: 15 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { padding: 20, paddingBottom: 36, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 14 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
});
