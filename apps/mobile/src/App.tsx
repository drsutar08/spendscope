import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useFonts } from 'expo-font';
// Per-weight imports, so only the three weights used are bundled.
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import {
  accountLabel,
  analyze,
  applyCategoryOverrides,
  categoryDeltas,
  EMPTY_PERIOD,
  findUnusual,
  formatDate,
  inPeriod,
  mergeTransactions,
  previousPeriod,
  toCSV,
  type Period,
  type Transaction,
} from '@bsa/core';
import { fonts, themes, type Mode } from './theme';
import { PdfExtractor, PdfPasswordError, type PdfExtractorHandle } from './lib/PdfExtractor';
import { readStatement, type PickedFile } from './lib/readFile';
import { clear, emptySaved, load, save, type Saved } from './lib/storage';
import { getPref, setPref } from './lib/prefs';
import { MoneyProvider } from './lib/money';
import { shareExcel, sharePdf } from './lib/report';
import { FilterBar } from './components/FilterBar';
import { UploadScreen, type LockedFile } from './screens/UploadScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { TransactionsScreen } from './screens/TransactionsScreen';

type Tab = 'overview' | 'transactions' | 'statements';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default function App() {
  const pdf = useRef<PdfExtractorHandle>(null);
  const narrow = useWindowDimensions().width < 400;
  const [saved, setSaved] = useState<Saved | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState<LockedFile[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [category, setCategory] = useState('');
  const [merchant, setMerchant] = useState('');
  const [accountPick, setAccount] = useState('');
  const [period, setPeriod] = useState<Period>(EMPTY_PERIOD);
  const [mode, setMode] = useState<Mode>('light');
  const [hide, setHide] = useState(false);
  const [prefsReady, setPrefsReady] = useState(false);
  const t = themes[mode];
  // Headings use Space Grotesk; if it cannot load, the system font is used instead.
  const [fontsLoaded, fontError] = useFonts({ SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold });
  const fontsReady = fontsLoaded || !!fontError;

  useEffect(() => {
    load().then(setSaved);
    Promise.all([getPref<Mode>('theme', 'light'), getPref<boolean>('hide', false)]).then(([m, h]) => {
      setMode(m === 'dark' ? 'dark' : 'light');
      setHide(!!h);
      setPrefsReady(true);
    });
  }, []);
  useEffect(() => {
    if (saved) save(saved);
  }, [saved]);
  useEffect(() => {
    if (prefsReady) {
      setPref('theme', mode);
      setPref('hide', hide || null);
    }
  }, [mode, hide, prefsReady]);

  const everything = useMemo(
    () => (saved ? applyCategoryOverrides(mergeTransactions(saved.statements.map((s) => s.transactions)), saved.overrides) : []),
    [saved],
  );

  // Account filter: ignore a stale pick (e.g. that statement was removed).
  const statements = saved?.statements ?? [];
  // Loan statements add a Loans card but are not accounts.
  const accountsList = statements.filter((x) => !x.loan);
  const loans = statements.flatMap((x) => (x.loan ? [x.loan] : []));
  const account = accountsList.some((x) => x.name === accountPick) ? accountPick : '';
  const all = useMemo(() => (account ? everything.filter((x) => x.source === account) : everything), [everything, account]);
  const openingAll = accountsList.length === 1 ? accountsList[0].openingBalance : undefined;

  // Only dates that are fully typed count as a bound.
  const effective: Period = useMemo(() => ({ from: DATE.test(period.from) ? period.from : '', to: DATE.test(period.to) ? period.to : '' }), [period]);
  const unfiltered = !effective.from && !effective.to;
  const transactions = useMemo(() => (unfiltered ? all : all.filter((x) => inPeriod(x.date, effective))), [all, effective, unfiltered]);
  const months = useMemo(() => [...new Set(all.map((x) => x.date.slice(0, 7)))].sort(), [all]);
  const dates = useMemo(() => all.map((x) => x.date).sort(), [all]);

  const opening = account ? undefined : openingAll;
  const analysis = useMemo(() => analyze(transactions, { openingBalance: unfiltered ? opening : undefined }), [transactions, unfiltered, opening]);
  const full = useMemo(() => (unfiltered ? analysis : analyze(all, { openingBalance: opening })), [unfiltered, analysis, all, opening]);

  const prev = useMemo(() => previousPeriod(effective, dates[0], dates[dates.length - 1]), [effective, dates]);
  const delta = useMemo(() => (prev ? categoryDeltas(all, analysis.spendingByCategory, prev.period) : undefined), [prev, all, analysis]);
  // Judge each payment against the whole history, then show only the ones in the chosen period.
  const flags = useMemo(() => findUnusual(all).filter((f) => inPeriod(f.txn.date, effective)), [all, effective]);

  const periodLabel = unfiltered ? 'All time' : `${effective.from || 'start'} to ${effective.to || 'end'}`;
  const scopeNote =
    account || !unfiltered
      ? `Showing ${[account ? account.replace(/\.[^.]+$/, '') : '', unfiltered ? '' : periodLabel].filter(Boolean).join(', ')}.`
      : undefined;

  const readFiles = useCallback(async (files: PickedFile[], password?: string) => {
    if (!pdf.current && Platform.OS !== 'web') return;
    setBusy(true);
    const notes: string[] = [];
    const stillLocked: LockedFile[] = [];
    for (const file of files) {
      try {
        const r = await readStatement(file, pdf.current ?? null, password);
        r.warnings.forEach((w) => notes.push(`${file.name}: ${w}`));
        if (r.transactions.length || r.loan) {
          setSaved((s) => ({
            ...(s ?? emptySaved()),
            statements: [
              ...(s?.statements ?? []).filter((x) => x.name !== file.name),
              { name: file.name, transactions: r.transactions, openingBalance: r.openingBalance, bank: r.bank, loan: r.loan },
            ],
          }));
          setTab('overview');
        }
      } catch (e) {
        if (e instanceof PdfPasswordError) stillLocked.push({ file, incorrect: e.incorrect });
        else notes.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    setLocked((prevLocked) => [...stillLocked, ...prevLocked.filter((p) => !files.some((f) => f.uri === p.file.uri))]);
    setWarnings(notes);
    setBusy(false);
  }, []);

  async function pick() {
    const res = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
      type: [
        'application/pdf',
        'text/csv',
        'text/comma-separated-values',
        'text/plain',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ],
    });
    if (res.canceled) return;
    await readFiles(res.assets.map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? undefined })));
  }

  function setTxnCategory(id: string, m: string, cat: string, allFromMerchant: boolean) {
    setSaved((s) =>
      s && {
        ...s,
        overrides: allFromMerchant
          ? { byId: s.overrides.byId, byMerchant: { ...s.overrides.byMerchant, [m]: cat } }
          : { byId: { ...s.overrides.byId, [id]: cat }, byMerchant: s.overrides.byMerchant },
      },
    );
  }

  async function exportCsv(rows: Transaction[]) {
    const path = `${FileSystem.cacheDirectory}transactions.csv`;
    await FileSystem.writeAsStringAsync(path, toCSV(rows), { encoding: FileSystem.EncodingType.UTF8 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(path, { mimeType: 'text/csv', dialogTitle: 'Share transactions', UTI: 'public.comma-separated-values-text' });
    } else {
      Alert.alert('Sharing is not available on this device.');
    }
  }

  const report = (fn: () => Promise<void>) => fn().catch((e: Error) => Alert.alert('Could not create the report', e.message));

  function confirmClear() {
    Alert.alert('Clear all data?', 'This removes every statement and category change from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear data',
        style: 'destructive',
        onPress: async () => {
          await clear();
          setSaved(emptySaved());
          setWarnings([]);
          setCategory('');
          setMerchant('');
          setAccount('');
          setPeriod(EMPTY_PERIOD);
        },
      },
    ]);
  }

  const hasData = everything.length > 0;
  const showUpload = !hasData || tab === 'statements';
  const banks = [...new Set(statements.map((x) => x.bank).filter(Boolean))].join(' and ');

  const filters = (
    <FilterBar
      t={t}
      accounts={accountsList.map((x) => ({ name: x.name, label: accountLabel(x.name, x.bank) }))}
      account={account}
      onAccount={(a) => (setCategory(''), setMerchant(''), setAccount(a))}
      months={months}
      period={period}
      onPeriod={(p) => (setCategory(''), setMerchant(''), setPeriod(p))}
    />
  );

  return (
    <SafeAreaProvider>
      <MoneyProvider hide={hide}>
        <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top', 'left', 'right']}>
          <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
          {Platform.OS !== 'web' && <PdfExtractor ref={pdf} />}

          <View style={[styles.topbar, { backgroundColor: t.surface }]}>
            <Image source={require('../assets/icon.png')} style={styles.logo} accessibilityIgnoresInvertColors />
            <Text
              style={[styles.brand, { color: t.ink }, hasData && narrow && styles.brandSmall]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              ClearStatement
            </Text>
            {!hasData && <Text style={[styles.pill, { color: t.ink2, backgroundColor: t.track }]}>On-device</Text>}
            <View style={styles.actions}>
              {hasData && (
                <Pressable
                  onPress={() => setHide((h) => !h)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: hide }}
                  accessibilityLabel={hide ? 'Show amounts' : 'Hide amounts'}
                  style={[styles.iconBtn, { backgroundColor: hide ? t.accentSoft : t.paper }]}
                >
                  <Text style={[styles.iconGlyph, { color: hide ? t.accent : t.ink, fontSize: 12, fontWeight: '700' }]}>{hide ? '₹ off' : '₹ on'}</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => setMode((m) => (m === 'dark' ? 'light' : 'dark'))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                style={[styles.iconBtn, { backgroundColor: t.paper }]}
              >
                <Text style={[styles.iconGlyph, { color: t.ink }]}>{mode === 'dark' ? '☀' : '☾'}</Text>
              </Pressable>
              {hasData && (
                <Pressable onPress={confirmClear} hitSlop={6} accessibilityRole="button" style={[styles.iconBtn, { backgroundColor: t.paper, paddingHorizontal: 8 }]}>
                  <Text style={{ color: t.out, fontWeight: '500' }}>Clear</Text>
                </Pressable>
              )}
            </View>
          </View>

          <View style={{ flex: 1 }}>
            {!saved || !fontsReady ? (
              <ActivityIndicator style={{ marginTop: 60 }} color={t.accent} />
            ) : showUpload ? (
              <UploadScreen
                t={t}
                intro={!hasData}
                busy={busy}
                locked={locked[0]}
                warnings={warnings}
                statements={saved.statements.map((s) => ({ name: s.name, count: s.transactions.length, bank: s.bank, loan: !!s.loan }))}
                onPick={pick}
                onPassword={(f, p) => readFiles([f], p)}
                onSkipPassword={() => setLocked((l) => l.slice(1))}
                onRemove={(name) => setSaved((s) => s && { ...s, statements: s.statements.filter((x) => x.name !== name) })}
              />
            ) : tab === 'overview' ? (
              <OverviewScreen
                t={t}
                a={analysis}
                full={full}
                banks={banks}
                running={!transactions.some((x) => x.balance != null)}
                warnings={warnings}
                filters={filters}
                delta={delta}
                compareLabel={prev?.label}
                flags={flags}
                merchant={merchant}
                transactions={transactions}
                loans={loans}
                onCategory={setTxnCategory}
                onPickCategory={(c) => {
                  setCategory(c);
                  setMerchant('');
                  setTab('transactions');
                }}
                onPickMerchant={(m) => {
                  setMerchant(m);
                  setCategory('');
                  setTab('transactions');
                }}
                onExcel={() => report(() => shareExcel(analysis, transactions, periodLabel))}
                onPdf={() => report(() => sharePdf(analysis, `${periodLabel}${analysis.summary.endDate ? ` (to ${formatDate(analysis.summary.endDate)})` : ''}`))}
              />
            ) : (
              <TransactionsScreen
                t={t}
                transactions={transactions}
                category={category}
                setCategory={setCategory}
                merchant={merchant}
                setMerchant={setMerchant}
                scopeNote={scopeNote}
                onCategory={setTxnCategory}
                onExport={exportCsv}
              />
            )}
          </View>

          {hasData && (
            <SafeAreaView edges={['bottom']} style={[styles.tabs, { backgroundColor: t.surface }]}>
              {(
                [
                  ['overview', 'Overview'],
                  ['transactions', 'Transactions'],
                  ['statements', 'Statements'],
                ] as const
              ).map(([key, label]) => (
                <Pressable key={key} onPress={() => setTab(key)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: tab === key }}>
                  <View style={[styles.tabPill, { backgroundColor: tab === key ? t.accentSoft : 'transparent' }]}>
                    <Text style={{ color: tab === key ? t.accent : t.muted, fontWeight: tab === key ? '600' : '500' }}>{label}</Text>
                  </View>
                </Pressable>
              ))}
            </SafeAreaView>
          )}
        </SafeAreaView>
      </MoneyProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Fits a 360 dp phone with all three buttons showing.
  topbar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 12, marginTop: 8, marginBottom: 4, paddingLeft: 10, paddingRight: 6, paddingVertical: 6, borderRadius: 18 },
  logo: { width: 30, height: 30, borderRadius: 8 },
  brand: { flexShrink: 1, fontSize: 18, fontFamily: fonts.displayBold, letterSpacing: -0.2 },
  // With all three buttons showing, the full name only fits a phone under 400 dp at this size.
  brandSmall: { fontSize: 15, letterSpacing: -0.3 },
  pill: { fontSize: 12, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  actions: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: { minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  iconGlyph: { fontSize: 16, lineHeight: 20, textAlign: 'center', includeFontPadding: false },
  tabs: { flexDirection: 'row', paddingHorizontal: 8, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', paddingBottom: 8 },
  tabPill: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
});
