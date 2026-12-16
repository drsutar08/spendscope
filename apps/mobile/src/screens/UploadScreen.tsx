import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { categoryColor } from '@bsa/core';
import { fonts, type Theme } from '../theme';
import type { PickedFile } from '../lib/readFile';

/** The same policy the website links to; app stores also ask for this URL. */
export const PRIVACY_URL = 'https://spendscope-4fe.pages.dev/privacy';
export const TERMS_URL = 'https://spendscope-4fe.pages.dev/terms';

export interface LockedFile {
  file: PickedFile;
  incorrect: boolean;
}

const BANKS = ['SBI', 'HDFC', 'ICICI', 'Axis', 'Kotak', 'and most other banks'];

const FEATURES: [string, string][] = [
  ['Where it went', 'Spending by category. Tap one to see its payments, or change a category for good.'],
  ['Month by month', 'In against out for every month, plus your balance over time.'],
  ['What repeats', 'Rent, EMIs, SIPs and subscriptions, found and totalled for you.'],
  ['Budgets and goals', 'Monthly limits per category and a target for what you keep.'],
  ['Unusual payments', 'Duplicate charges and large one-offs, flagged.'],
  ['Export', 'Transactions as CSV, or a full summary as Excel or PDF.'],
];

const PRIVACY: [string, string][] = [
  ['No account, no tracking', 'No sign-up, ads, analytics or cookies.'],
  ['Encrypted when saved', 'Kept on this phone with a key only it holds.'],
  ['Locked PDFs too', 'Enter the password once to open it. It is never saved.'],
];

// From the bundled HDFC sample statement (samples/), so the preview shows real output of the app.
const SAMPLE_SPLIT: [string, number][] = [
  ['Rent', 26.6],
  ['EMI & Loans', 18.9],
  ['Food & Dining', 12],
  ['Groceries', 11.1],
  ['Shopping', 10.1],
  ['Other', 21.3],
];

interface Props {
  t: Theme;
  /** True when nothing is loaded yet: shows the sample, features and privacy sections too. */
  intro: boolean;
  busy: boolean;
  locked?: LockedFile;
  warnings: string[];
  statements: { name: string; count: number; bank?: string; loan?: boolean }[];
  onPick: () => void;
  onPassword: (file: PickedFile, password: string) => void;
  onSkipPassword: () => void;
  onRemove: (name: string) => void;
}

export function UploadScreen({ t, intro, busy, locked, warnings, statements, onPick, onPassword, onSkipPassword, onRemove }: Props) {
  const [password, setPassword] = useState('');
  const picker = (
    <View style={[styles.drop, { borderColor: t.ruleStrong, backgroundColor: t.surface2 }]}>
      {locked ? (
        <View style={{ gap: 10, alignSelf: 'stretch' }}>
          <Text style={{ color: t.ink, lineHeight: 21 }}>
            <Text style={{ fontWeight: '700' }}>{locked.file.name}</Text> is password protected.
            {locked.incorrect ? ' That password did not open it; try again.' : ' Banks often use your date of birth or customer ID.'}
          </Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="PDF password"
            placeholderTextColor={t.muted}
            style={[styles.input, { color: t.ink, borderColor: t.ruleStrong, backgroundColor: t.surface }]}
            onSubmitEditing={() => password && (onPassword(locked.file, password), setPassword(''))}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable
              disabled={!password || busy}
              onPress={() => (onPassword(locked.file, password), setPassword(''))}
              style={[styles.btn, { backgroundColor: t.accent, opacity: !password || busy ? 0.5 : 1 }]}
            >
              <Text style={[styles.btnText, { color: t.accentInk }]}>Open file</Text>
            </Pressable>
            <Pressable onPress={onSkipPassword} style={[styles.btn, { backgroundColor: t.paper }]}>
              <Text style={[styles.btnText, { color: t.ink }]}>Skip</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <Pressable onPress={onPick} disabled={busy} accessibilityRole="button" style={[styles.btn, styles.big, { backgroundColor: t.accent }]}>
            {busy ? <ActivityIndicator color={t.accentInk} /> : <Text style={[styles.btnText, { color: t.accentInk }]}>Choose statement</Text>}
          </Pressable>
          <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>
            {busy ? 'Reading statement…' : 'PDF, CSV or Excel · several months at once'}
          </Text>
        </>
      )}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: t.surface }]}>
        {intro ? (
          <>
            <Text style={[styles.pill, { color: t.accent, backgroundColor: t.accentSoft }]}>Free · no sign-up · nothing uploaded</Text>
            <Text style={[styles.h1, { color: t.ink }]} accessibilityRole="header">
              See where your money went.
            </Text>
            <Text style={[styles.lead, { color: t.ink2 }]}>
              Pick a bank statement. In seconds you see what came in, what went out, and which payments repeat, all
              worked out on your phone.
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.h1, styles.h1Small, { color: t.ink }]} accessibilityRole="header">
              Add statements
            </Text>
            <Text style={[styles.lead, { color: t.ink2 }]}>Add more months, or another account. Rows that appear in two statements are kept once.</Text>
          </>
        )}
        {picker}
        <Text style={[styles.tip, { color: t.muted }]}>
          Tip: a statement downloaded from net banking works best. Scanned or photographed statements have no text to
          read, so use the PDF, CSV or Excel download instead.
        </Text>
        {intro && (
          <View style={styles.chips}>
            {BANKS.map((b) => (
              <Text key={b} style={[styles.chip, { color: t.ink2, backgroundColor: t.paper }]}>
                {b}
              </Text>
            ))}
          </View>
        )}
      </View>

      {warnings.length > 0 && (
        <View style={[styles.notes, { backgroundColor: t.warnSoft }]}>
          {warnings.map((w) => (
            <Text key={w} style={{ color: t.ink, fontSize: 14 }}>
              {w}
            </Text>
          ))}
        </View>
      )}

      {statements.length > 0 && (
        <View style={[styles.card, { backgroundColor: t.surface, gap: 0 }]}>
          <Text style={[styles.h2, { color: t.ink }]}>Statements in this analysis</Text>
          {statements.map((s, i) => (
            <View key={s.name} style={[styles.loaded, { borderTopColor: t.rule, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.ink }} numberOfLines={1}>
                  {s.name}
                </Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>
                  {s.bank ? `${s.bank}, ` : ''}
                  {s.loan ? 'Loan statement' : `${s.count} transactions`}
                </Text>
              </View>
              <Pressable onPress={() => onRemove(s.name)} hitSlop={8} style={[styles.remove, { backgroundColor: t.paper }]}>
                <Text style={{ color: t.out, fontWeight: '500' }}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {intro && (
        <>
          <View style={[styles.sample, { backgroundColor: t.hero }]} accessible accessibilityLabel="Example results from a sample statement">
            <Text style={{ color: t.heroMuted, fontSize: 13 }}>What you will see · sample statement</Text>
            <Text style={styles.sampleHead}>
              <Text style={{ color: t.heroIn }}>₹2,61,687</Text> in,{'\n'}
              <Text style={{ color: t.heroOut }}>₹2,98,342</Text> out.
            </Text>
            <View style={[styles.tile, { backgroundColor: t.hero2 }]}>
              <Text style={{ color: t.heroMuted, fontSize: 13 }}>Where it went</Text>
              <View style={styles.bar}>
                {SAMPLE_SPLIT.map(([c, pct]) => (
                  <View key={c} style={{ flexGrow: pct, backgroundColor: c === 'Other' ? '#4B5563' : categoryColor(c) }} />
                ))}
              </View>
              <Text style={{ color: '#E5E7EB', fontSize: 13, marginTop: 8 }}>Rent 27% · EMI 19% · Food 12% · Groceries 11%</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={[styles.tile, { backgroundColor: t.hero2, flex: 1 }]}>
                <Text style={{ color: t.heroMuted, fontSize: 13 }}>Repeats monthly</Text>
                <Text style={[styles.tileValue, { color: '#FFFFFF' }]}>₹53,062</Text>
                <Text style={{ color: t.heroMuted, fontSize: 12 }}>rent, EMI, SIP, bills</Text>
              </View>
              <View style={[styles.tile, { backgroundColor: t.hero2, flex: 1 }]}>
                <Text style={{ color: t.heroMuted, fontSize: 13 }}>Best month</Text>
                <Text style={[styles.tileValue, { color: t.heroIn }]}>May</Text>
                <Text style={{ color: t.heroMuted, fontSize: 12 }}>kept ₹12,768</Text>
              </View>
            </View>
            <Text style={styles.sampleNote}>June spending was 32% higher than May.</Text>
          </View>

          <View style={[styles.card, { backgroundColor: t.surface }]}>
            <Text style={[styles.h2Big, { color: t.ink }]} accessibilityRole="header">
              Everything a statement can tell you
            </Text>
            {FEATURES.map(([title, text]) => (
              <View key={title} style={[styles.feature, { backgroundColor: t.surface2 }]}>
                <Text style={{ color: t.ink, fontSize: 16, fontWeight: '600' }}>{title}</Text>
                <Text style={{ color: t.ink2, fontSize: 14, lineHeight: 20, marginTop: 4 }}>{text}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.card, { backgroundColor: t.accent }]}>
            <Text style={[styles.h2Big, { color: t.accentInk, marginBottom: 0 }]}>Private by design</Text>
            <Text style={{ color: t.accentInk, opacity: 0.88, fontSize: 15, lineHeight: 22 }}>There is no server. Your statement never leaves this phone.</Text>
          </View>
          {PRIVACY.map(([title, text]) => (
            <View key={title} style={[styles.card, styles.privacyCard, { backgroundColor: t.surface }]}>
              <Text style={{ color: t.ink, fontSize: 16, fontWeight: '600' }}>{title}</Text>
              <Text style={{ color: t.ink2, fontSize: 14, lineHeight: 20 }}>{text}</Text>
            </View>
          ))}
        </>
      )}

      <View style={styles.links}>
        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={8}>
          <Text style={{ color: t.accent, fontSize: 14, textDecorationLine: 'underline' }}>Privacy policy</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link" hitSlop={8}>
          <Text style={{ color: t.accent, fontSize: 14, textDecorationLine: 'underline' }}>Terms of service</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, paddingBottom: 48, gap: 16 },
  card: { borderRadius: 24, padding: 22, gap: 16 },
  pill: { alignSelf: 'flex-start', fontSize: 12, fontWeight: '500', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' },
  h1: { fontSize: 40, fontFamily: fonts.displayBold, letterSpacing: -1.2, lineHeight: 42 },
  h1Small: { fontSize: 28, lineHeight: 32, letterSpacing: -0.6 },
  h2: { fontSize: 18, fontFamily: fonts.display, marginBottom: 6 },
  h2Big: { fontSize: 24, fontFamily: fonts.displayBold, letterSpacing: -0.4, lineHeight: 28 },
  lead: { fontSize: 16, lineHeight: 24 },
  drop: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 20, padding: 20, alignItems: 'center', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { fontSize: 13, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' },
  btn: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  big: { paddingVertical: 15, paddingHorizontal: 26, minWidth: 200, borderRadius: 14, minHeight: 52 },
  btnText: { fontSize: 16, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 },
  notes: { padding: 14, borderRadius: 16, gap: 6 },
  loaded: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  remove: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  sample: { borderRadius: 24, padding: 22, gap: 12 },
  sampleHead: { color: '#FFFFFF', fontSize: 30, fontFamily: fonts.display, lineHeight: 36, fontVariant: ['tabular-nums'] },
  tile: { borderRadius: 16, padding: 14 },
  tileValue: { fontSize: 20, fontFamily: fonts.display, fontVariant: ['tabular-nums'] },
  bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2, marginTop: 10 },
  sampleNote: { backgroundColor: '#FFF4EC', color: '#111827', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontWeight: '600', overflow: 'hidden' },
  feature: { borderRadius: 18, padding: 16 },
  privacyCard: { gap: 4, paddingVertical: 18 },
  tip: { fontSize: 13, lineHeight: 19, marginTop: -4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingHorizontal: 4 },
});
