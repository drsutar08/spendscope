import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Theme } from '../theme';
import type { PickedFile } from '../lib/readFile';

/** The same policy the website links to; app stores also ask for this URL. */
export const PRIVACY_URL = 'https://drsutar08.github.io/spendscope/privacy.html';

export interface LockedFile {
  file: PickedFile;
  incorrect: boolean;
}

interface Props {
  t: Theme;
  busy: boolean;
  locked?: LockedFile;
  warnings: string[];
  statements: { name: string; count: number; bank?: string; loan?: boolean }[];
  onPick: () => void;
  onPassword: (file: PickedFile, password: string) => void;
  onSkipPassword: () => void;
  onRemove: (name: string) => void;
}

export function UploadScreen({ t, busy, locked, warnings, statements, onPick, onPassword, onSkipPassword, onRemove }: Props) {
  const [password, setPassword] = useState('');
  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Text style={[styles.h1, { color: t.ink }]}>See where your money went.</Text>
      <Text style={[styles.lead, { color: t.muted }]}>
        Pick a bank statement and get a month-by-month picture of what came in, what went out, and which payments
        repeat. PDF, CSV and Excel statements from SBI, HDFC, ICICI, Axis, Kotak and most other banks work.
      </Text>

      <View style={[styles.passbook, { backgroundColor: t.surface, borderColor: t.ruleStrong, borderLeftColor: t.accent }]}>
        {[
          ['01 Apr', 'Salary', '+85,000.00', t.in],
          ['03 Apr', 'House rent', '−22,000.00', t.out],
          ['04 Apr', 'Swiggy', '−408.00', t.out],
        ].map(([d, n, a, c]) => (
          <View key={d} style={[styles.ruled, { borderBottomColor: t.rule }]}>
            <Text style={[styles.pbDate, { color: t.muted }]}>{d}</Text>
            <Text style={{ color: t.muted, flex: 1 }}>{n}</Text>
            <Text style={{ color: c, fontVariant: ['tabular-nums'] }}>{a}</Text>
          </View>
        ))}

        {locked ? (
          <View style={{ paddingTop: 16, gap: 10 }}>
            <Text style={{ color: t.ink }}>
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
              style={[styles.input, { color: t.ink, borderColor: t.ruleStrong, backgroundColor: t.paper }]}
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
              <Pressable onPress={onSkipPassword} style={[styles.btn, styles.ghost, { borderColor: t.ruleStrong }]}>
                <Text style={[styles.btnText, { color: t.ink }]}>Skip</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ paddingTop: 20, alignItems: 'flex-start', gap: 10 }}>
            <Pressable onPress={onPick} disabled={busy} style={[styles.btn, styles.big, { backgroundColor: t.accent }]}>
              {busy ? <ActivityIndicator color={t.accentInk} /> : <Text style={[styles.btnText, { color: t.accentInk }]}>Choose statement</Text>}
            </Pressable>
            <Text style={{ color: t.muted }}>{busy ? 'Reading statement…' : 'You can pick several months at once.'}</Text>
          </View>
        )}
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

      {statements.length > 0 && (
        <View style={{ marginTop: 28 }}>
          <Text style={[styles.h2, { color: t.ink }]}>Statements in this analysis</Text>
          {statements.map((s) => (
            <View key={s.name} style={[styles.loaded, { borderBottomColor: t.rule }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.ink }} numberOfLines={1}>
                  {s.name}
                </Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>
                  {s.bank ? `${s.bank}, ` : ''}
                  {s.loan ? 'Loan statement' : `${s.count} transactions`}
                </Text>
              </View>
              <Pressable onPress={() => onRemove(s.name)} hitSlop={8}>
                <Text style={{ color: t.out }}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <Text style={[styles.tip, { color: t.muted }]}>
        Your statement is read on this phone and never uploaded. A statement downloaded from net banking works best;
        scanned or photographed statements have no text to read.
      </Text>
      <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={8} style={styles.privacy}>
        <Text style={{ color: t.accent, fontSize: 14 }}>Privacy policy</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 48 },
  h1: { fontSize: 34, fontWeight: '700', letterSpacing: -0.8, lineHeight: 38 },
  h2: { fontSize: 17, fontWeight: '600', marginBottom: 6 },
  lead: { fontSize: 16, lineHeight: 23, marginTop: 12 },
  passbook: { marginTop: 24, borderWidth: 1, borderLeftWidth: 6, borderRadius: 14, paddingHorizontal: 16, paddingBottom: 18 },
  ruled: { flexDirection: 'row', height: 40, alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, gap: 12, opacity: 0.8 },
  pbDate: { width: 56 },
  btn: { paddingVertical: 11, paddingHorizontal: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  big: { paddingVertical: 14, paddingHorizontal: 24, minWidth: 190 },
  ghost: { borderWidth: 1 },
  btnText: { fontSize: 16, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  notes: { marginTop: 18, padding: 14, borderWidth: 1, borderLeftWidth: 4, borderRadius: 10, gap: 6 },
  loaded: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  tip: { marginTop: 24, fontSize: 13, lineHeight: 19 },
  privacy: { marginTop: 12, alignSelf: 'flex-start' },
});
