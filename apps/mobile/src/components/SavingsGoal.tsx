import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { MonthTotal } from '@bsa/core';
import type { Theme } from '../theme';
import { getPref, setPref } from '../lib/prefs';
import { useMoney } from '../lib/money';
import { Block, Button } from './Block';

/** A monthly "money kept" target. Kept = money in minus money out for that month. */
export function SavingsGoal({ t, monthly }: { t: Theme; monthly: MonthTotal[] }) {
  const { inr } = useMoney();
  const [goal, setGoal] = useState(0);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    getPref<number>('goal', 0).then((g) => {
      setGoal(g);
      setDraft(g ? String(g) : '');
      setEditing(!g);
      setReady(true);
    });
  }, []);
  useEffect(() => {
    if (ready) setPref('goal', goal || null);
  }, [goal, ready]);

  const value = Number(draft.replace(/,/g, ''));
  const hit = goal ? monthly.filter((m) => m.net >= goal).length : 0;
  const avg = monthly.length ? monthly.reduce((a, m) => a + m.net, 0) / monthly.length : 0;
  const signed = (n: number) => `${n < 0 ? '-' : ''}${inr(Math.abs(n), { decimals: false })}`;

  return (
    <Block
      t={t}
      title="Savings goal"
      note={goal ? `Target: keep ${inr(goal, { decimals: false })} a month. Hit in ${hit} of ${monthly.length} month${monthly.length > 1 ? 's' : ''}.` : 'Set how much you want to keep each month (money in minus money out).'}
    >
      {editing ? (
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <TextInput
            value={draft}
            onChangeText={(v) => setDraft(v.replace(/[^\d,]/g, ''))}
            placeholder="Monthly goal (₹)"
            placeholderTextColor={t.muted}
            keyboardType="number-pad"
            style={[styles.input, { color: t.ink, borderColor: t.ruleStrong, backgroundColor: t.paper }]}
            accessibilityLabel="Monthly savings goal"
          />
          <Button
            t={t}
            label="Save"
            disabled={!(value > 0)}
            onPress={() => {
              setGoal(Math.round(value));
              setEditing(false);
            }}
          />
          {goal > 0 && <Button t={t} kind="ghost" label="Cancel" onPress={() => setEditing(false)} />}
          {goal > 0 && (
            <Button
              t={t}
              kind="danger"
              label="Remove"
              onPress={() => {
                setGoal(0);
                setDraft('');
              }}
            />
          )}
        </View>
      ) : (
        <Button t={t} kind="ghost" label="Change goal" onPress={() => (setDraft(String(goal)), setEditing(true))} />
      )}

      {goal > 0 && (
        <View style={{ marginTop: 14 }}>
          {monthly.map((m) => {
            const ratio = m.net / goal;
            const ok = m.net >= goal;
            const color = ok ? t.in : m.net < 0 ? t.out : t.warn;
            return (
              <View key={m.month} style={styles.row}>
                <Text style={{ color: t.ink, width: 62, fontWeight: '500' }}>{m.label}</Text>
                <View style={[styles.track, { backgroundColor: t.paper }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.max(0, Math.min(100, Math.round(ratio * 100))) }}>
                  <View style={{ width: `${Math.max(0, Math.min(100, ratio * 100))}%`, height: '100%', borderRadius: 5, backgroundColor: color }} />
                </View>
                <Text style={{ color: m.net < 0 ? t.out : ok ? t.in : t.ink, fontWeight: '600', width: 84, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{signed(m.net)}</Text>
                <Text style={{ color: t.muted, fontSize: 12, width: '100%', paddingLeft: 72 }}>
                  {ok ? 'Goal met' : m.net < 0 ? 'Spent more than came in' : `${inr(goal - m.net, { decimals: false })} short`}
                </Text>
              </View>
            );
          })}
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 6 }}>
            On average you keep {signed(avg)} a month{avg < goal ? `, ${inr(goal - avg, { decimals: false })} below your goal.` : ', at or above your goal.'}
          </Text>
        </View>
      )}
    </Block>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, minWidth: 150, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: 12 },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden', marginHorizontal: 8 },
});
