import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { EMPTY_PERIOD, isMonthPeriod, monthLabel, monthPeriod, type Period } from '@bsa/core';
import type { Theme } from '../theme';

interface Props {
  t: Theme;
  accounts: { name: string; label: string }[];
  account: string;
  onAccount: (name: string) => void;
  months: string[];
  period: Period;
  onPeriod: (p: Period) => void;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function Chip({ t, label, on, onPress }: { t: Theme; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, { borderColor: on ? t.accent : t.ruleStrong, backgroundColor: on ? t.accent : t.surface }]}
    >
      <Text numberOfLines={1} style={{ color: on ? t.accentInk : t.ink, fontSize: 14, fontWeight: '500', maxWidth: 240 }}>{label}</Text>
    </Pressable>
  );
}

/** Account chips (when there is more than one statement), month chips, and a custom date range. */
export function FilterBar({ t, accounts, account, onAccount, months, period, onPeriod }: Props) {
  const [custom, setCustom] = useState(false);
  const isAll = !period.from && !period.to;
  const customActive = custom || (!isAll && !months.some((m) => isMonthPeriod(period, m)));

  const field = (key: 'from' | 'to', label: string) => {
    const value = period[key];
    const bad = !!value && !DATE.test(value);
    return (
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.muted, fontSize: 12, marginBottom: 4 }}>{label}</Text>
        <TextInput
          value={value}
          onChangeText={(v) => onPeriod({ ...period, [key]: v.trim() })}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={t.muted}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          autoCorrect={false}
          style={[styles.input, { color: t.ink, borderColor: bad ? t.out : t.ruleStrong, backgroundColor: t.surface }]}
          accessibilityLabel={`${label} date`}
        />
      </View>
    );
  };

  return (
    <View style={{ gap: 10 }}>
      {accounts.length > 1 && (
        <View>
          <Text style={[styles.label, { color: t.muted }]}>ACCOUNT</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            <Chip t={t} label="All accounts" on={!account} onPress={() => onAccount('')} />
            {accounts.map((a) => (
              <Chip key={a.name} t={t} label={a.label} on={account === a.name} onPress={() => onAccount(account === a.name ? '' : a.name)} />
            ))}
          </ScrollView>
        </View>
      )}
      <View>
        <Text style={[styles.label, { color: t.muted }]}>PERIOD</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          <Chip
            t={t}
            label="All time"
            on={isAll && !custom}
            onPress={() => {
              setCustom(false);
              onPeriod(EMPTY_PERIOD);
            }}
          />
          {months.map((m) => {
            const on = isMonthPeriod(period, m);
            return (
              <Chip
                key={m}
                t={t}
                label={monthLabel(m, true)}
                on={on}
                onPress={() => {
                  setCustom(false);
                  onPeriod(on ? EMPTY_PERIOD : monthPeriod(m));
                }}
              />
            );
          })}
          <Chip t={t} label="Custom" on={customActive} onPress={() => setCustom((c) => !c)} />
        </ScrollView>
      </View>
      {customActive && (
        <View style={styles.row}>
          {field('from', 'From')}
          {field('to', 'To')}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 15 },
});
