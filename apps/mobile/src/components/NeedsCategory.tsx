import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES, categorisedShare, categoryColor, groupUncategorised, type Transaction, type Uncategorised } from '@bsa/core';
import type { Theme } from '../theme';
import { useMoney } from '../lib/money';
import { Block, Button } from './Block';

const CHOICES = CATEGORIES.filter((c) => c !== 'Other');
const FIRST = 6;

interface Props {
  t: Theme;
  transactions: Transaction[];
  onCategory: (id: string, merchant: string, category: string, allFromMerchant: boolean) => void;
}

/**
 * The merchants that fell into "Other", biggest first. One choice per merchant fixes every payment
 * to them, and the choice is remembered for statements added later.
 */
export function NeedsCategory({ t, transactions, onCategory }: Props) {
  const { inr } = useMoney();
  const [all, setAll] = useState(false);
  const [picking, setPicking] = useState<Uncategorised | null>(null);
  const groups = groupUncategorised(transactions);
  if (!groups.length) return null;
  const share = categorisedShare(transactions);
  const shown = all ? groups : groups.slice(0, FIRST);
  const pct = Math.round(share.byCount * 100);

  return (
    <Block
      t={t}
      title={`Sort out ${groups.length} merchant${groups.length > 1 ? 's' : ''}`}
      note={`${pct}% of your transactions have a category. Tap a merchant to choose one. It applies to every payment to them and is remembered for statements you add later.`}
    >
      <View style={[styles.track, { backgroundColor: t.paper }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
        <View style={{ width: `${pct}%`, height: '100%', borderRadius: 4, backgroundColor: t.in }} />
      </View>

      {share.byAmount < 0.4 && (
        <Text style={{ color: t.ink, backgroundColor: 'rgba(201,162,39,0.16)', padding: 10, borderRadius: 10, marginBottom: 8, fontSize: 14 }}>
          Most of this statement could not be categorised. That usually means the narrations are short or in an unusual layout. Check the sample narrations below.
        </Text>
      )}

      {shown.map((g) => (
        <Pressable key={g.merchant} onPress={() => setPicking(g)} style={[styles.row, { borderBottomColor: t.rule }]} accessibilityHint="Choose a category for this merchant">
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: t.ink, fontWeight: '600' }} numberOfLines={1}>
              {g.merchant}
            </Text>
            <Text style={{ color: t.muted, fontSize: 12 }}>
              {g.count} payment{g.count > 1 ? 's' : ''}, {inr(g.total, { decimals: false })}
            </Text>
            <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>
              {g.sample}
            </Text>
          </View>
          <Text style={{ color: t.accent, fontWeight: '600' }}>Choose</Text>
        </Pressable>
      ))}

      {groups.length > FIRST && (
        <View style={{ marginTop: 12 }}>
          <Button t={t} kind="ghost" label={all ? 'Show fewer' : `Show all ${groups.length}`} onPress={() => setAll((a) => !a)} />
        </View>
      )}

      <Modal visible={!!picking} animationType="slide" transparent onRequestClose={() => setPicking(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPicking(null)} />
        <View style={[styles.sheet, { backgroundColor: t.surface }]}>
          <Text style={{ color: t.ink, fontSize: 17, fontWeight: '600' }}>Choose a category</Text>
          <Text style={{ color: t.muted, marginTop: 2, marginBottom: 8 }} numberOfLines={2}>
            {picking?.merchant}, {picking?.count} payment{picking && picking.count > 1 ? 's' : ''}
          </Text>
          <ScrollView style={{ maxHeight: 380 }}>
            {CHOICES.map((c) => (
              <Pressable
                key={c}
                onPress={() => {
                  if (picking) onCategory(picking.firstId, picking.merchant, c, true);
                  setPicking(null);
                }}
                style={[styles.choice, { borderBottomColor: t.rule }]}
              >
                <View style={[styles.swatch, { backgroundColor: categoryColor(c) }]} />
                <Text style={{ color: t.ink, flex: 1 }}>{c}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </Block>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { padding: 20, paddingBottom: 36, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  swatch: { width: 12, height: 12, borderRadius: 3 },
});
