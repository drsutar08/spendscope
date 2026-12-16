import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { categoryColor, formatDate, formatINRCompact, type CategoryTotal, type Delta, type MonthTotal } from '@bsa/core';
import { useMoney } from '../lib/money';
import { fonts, type Theme } from '../theme';

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const LEGEND_ROWS = 7;

/** Spending by category: a donut and a legend. Tapping either picks a category. */
export function SpendDonut({
  data,
  t,
  active,
  onPick,
  delta,
  compareLabel,
}: {
  data: CategoryTotal[];
  t: Theme;
  active?: string;
  onPick: (c: string) => void;
  delta?: Record<string, Delta>;
  compareLabel?: string;
}) {
  const { inr, hide } = useMoney();
  const [all, setAll] = useState(false);
  const total = data.reduce((x, c) => x + c.total, 0);
  const R = 70, C = 2 * Math.PI * R, SIZE = 176;
  let at = 0;
  const shown = all ? data : data.filter((c, i) => i < LEGEND_ROWS || c.category === active);
  return (
    <View>
      <View style={styles.donut}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 176 176" accessibilityLabel="Spending split by category">
          <Circle cx={88} cy={88} r={R} stroke={t.track} strokeWidth={26} fill="none" />
          {data.map((c) => {
            const len = total ? (c.total / total) * C : 0;
            const gap = data.length > 1 && len > 3 ? 1.5 : 0;
            const seg = (
              <Circle
                key={c.category}
                cx={88}
                cy={88}
                r={R}
                fill="none"
                stroke={categoryColor(c.category)}
                strokeWidth={active === c.category ? 32 : 26}
                strokeDasharray={`${Math.max(len - gap, 0.01)} ${C}`}
                strokeDashoffset={-at}
                opacity={active && active !== c.category ? 0.22 : 1}
                transform="rotate(-90 88 88)"
                onPress={() => onPick(c.category)}
              />
            );
            at += len;
            return seg;
          })}
        </Svg>
        <View style={styles.donutCentre} pointerEvents="none">
          <Text style={{ color: t.muted, fontSize: 12 }}>Spent</Text>
          <Text style={[styles.donutTotal, { color: t.ink }]}>{hide ? '••••' : formatINRCompact(total, 2)}</Text>
        </View>
      </View>
      <View style={{ marginTop: 14 }}>
        {shown.map((c) => (
          <Pressable
            key={c.category}
            onPress={() => onPick(c.category)}
            style={[styles.legendRow, { backgroundColor: active === c.category ? t.accentSoft : 'transparent' }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active === c.category }}
          >
            <View style={[styles.swatch, { backgroundColor: categoryColor(c.category) }]} />
            <Text style={[styles.legendName, { color: t.ink, fontWeight: active === c.category ? '700' : '400' }]} numberOfLines={1}>
              {c.category}
              <Text style={{ color: t.muted, fontSize: 13 }}>  {Math.round(c.share * 100)}%</Text>
            </Text>
            {delta ? <DeltaBadge d={delta[c.category]} t={t} label={compareLabel} /> : null}
            <Text style={[styles.num, { color: t.ink }]}>{inr(c.total, { decimals: false })}</Text>
          </Pressable>
        ))}
        {data.length > LEGEND_ROWS && (
          <Pressable onPress={() => setAll((x) => !x)} accessibilityRole="button" style={[styles.more, { backgroundColor: t.paper }]}>
            <Text style={{ color: t.ink, fontWeight: '600', fontSize: 14 }}>{all ? 'Show fewer' : `Show all ${data.length} categories`}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function MonthlyBars({ data, t, width }: { data: MonthTotal[]; t: Theme; width: number }) {
  const { inr, compact } = useMoney();
  const [sel, setSel] = useState<number | null>(null);
  const W = width, H = 200, L = 44, B = 22, T = 8;
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.credit, d.debit)), 1));
  const slot = (W - L) / Math.max(data.length, 1);
  const bw = Math.min(26, slot / 3);
  const rx = Math.min(6, bw / 3);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const h = sel != null ? data[sel] : data[data.length - 1];
  return (
    <View>
      <Svg width={W} height={H}>
        {[0, 0.5, 1].map((f) => (
          <Line key={f} x1={L} x2={W} y1={y(f * max)} y2={y(f * max)} stroke={t.rule} strokeWidth={1} />
        ))}
        {[0, 0.5, 1].map((f) => (
          <SvgText key={'l' + f} x={L - 6} y={y(f * max) + 4} fontSize={11} fill={t.muted} textAnchor="end">
            {compact(f * max)}
          </SvgText>
        ))}
        {data.map((d, i) => {
          const cx = L + slot * i + slot / 2;
          const dim = sel != null && sel !== i ? 0.4 : 1;
          return [
            <Rect key={d.month + 'i'} x={cx - bw - 2} y={y(d.credit)} width={bw} height={y(0) - y(d.credit)} rx={rx} fill={t.barIn} opacity={dim} onPress={() => setSel(i)} />,
            <Rect key={d.month + 'o'} x={cx + 2} y={y(d.debit)} width={bw} height={y(0) - y(d.debit)} rx={rx} fill={t.barOut} opacity={dim} onPress={() => setSel(i)} />,
            <SvgText key={d.month + 't'} x={cx} y={H - 6} fontSize={11} fill={t.muted} textAnchor="middle">
              {d.label}
            </SvgText>,
          ];
        })}
      </Svg>
      {h && (
        <Text style={[styles.caption, { color: t.muted }]}>
          <Text style={{ color: t.ink, fontWeight: '600' }}>{h.label}  </Text>
          <Text style={{ color: t.in }}>In {inr(h.credit, { decimals: false })}  </Text>
          <Text style={{ color: t.out }}>Out {inr(h.debit, { decimals: false })}</Text>
          {sel == null ? '   Tap a month' : ''}
        </Text>
      )}
      {data.length <= 12 && (
        <View style={styles.nets}>
          {data.map((d) => (
            <View key={d.month} style={styles.net}>
              <Text style={{ color: t.ink, fontWeight: '600', fontSize: 13 }}>{d.label}</Text>
              <Text style={[styles.netValue, { color: d.net >= 0 ? t.in : t.out }]}>
                {d.net >= 0 ? '+' : '−'}
                {inr(Math.abs(d.net), { decimals: false })}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function BalanceLine({
  data,
  t,
  width,
}: {
  data: { date: string; balance: number }[];
  t: Theme;
  width: number;
}) {
  const { compact } = useMoney();
  if (data.length < 2) return <Text style={{ color: t.muted }}>Not enough dated balances to draw a trend.</Text>;
  const W = width, H = 170, L = 46, B = 20, T = 8;
  const vals = data.map((d) => d.balance);
  const lo = Math.min(0, ...vals), hi = niceMax(Math.max(...vals));
  const t0 = Date.parse(data[0].date), t1 = Date.parse(data[data.length - 1].date);
  const x = (d: string) => L + ((Date.parse(d) - t0) / Math.max(t1 - t0, 1)) * (W - L - 4);
  const y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.date).toFixed(1)},${y(d.balance).toFixed(1)}`).join('');
  const area = `${path}L${x(data[data.length - 1].date)},${y(lo)}L${x(data[0].date)},${y(lo)}Z`;
  return (
    <Svg width={W} height={H}>
      {[0, 1].map((f) => {
        const v = lo + (hi - lo) * f;
        return [
          <Line key={'g' + f} x1={L} x2={W} y1={y(v)} y2={y(v)} stroke={t.rule} strokeWidth={1} />,
          <SvgText key={'t' + f} x={L - 6} y={y(v) + 4} fontSize={11} fill={t.muted} textAnchor="end">
            {compact(v)}
          </SvgText>,
        ];
      })}
      <Path d={area} fill={t.area} />
      <Path d={path} stroke={t.accent} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <SvgText x={L} y={H - 4} fontSize={11} fill={t.muted}>
        {formatDate(data[0].date)}
      </SvgText>
      <SvgText x={W - 2} y={H - 4} fontSize={11} fill={t.muted} textAnchor="end">
        {formatDate(data[data.length - 1].date)}
      </SvgText>
    </Svg>
  );
}

export function RankBars({
  rows, t, onPick, active,
}: { rows: { label: string; value: number; sub?: string; color: string }[]; t: Theme; onPick?: (label: string) => void; active?: string }) {
  const { inr } = useMoney();
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <View>
      {rows.map((r) => (
        <Pressable
          key={r.label}
          disabled={!onPick}
          onPress={() => onPick?.(r.label)}
          accessibilityHint="Show these transactions"
          style={{ paddingVertical: 7, opacity: active && active !== r.label ? 0.45 : 1 }}
        >
          <View style={styles.rankHead}>
            <Text style={{ color: t.ink, flex: 1 }} numberOfLines={1}>
              {r.label}
            </Text>
            <Text style={[styles.num, { color: t.ink }]}>{inr(r.value, { decimals: false })}</Text>
          </View>
          <View style={[styles.track, { backgroundColor: t.track }]}>
            <View style={{ width: `${(r.value / max) * 100}%`, height: '100%', borderRadius: 3, backgroundColor: r.color }} />
          </View>
          {r.sub ? <Text style={{ color: t.muted, fontSize: 12 }}>{r.sub}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

export function DeltaBadge({ d, t, label }: { d?: Delta; t: Theme; label?: string }) {
  const none = !d || d.pct === null;
  const flat = !none && Math.abs(d!.pct as number) < 0.5;
  const up = !none && (d!.pct as number) > 0;
  const color = none || flat ? t.muted : up ? t.out : t.in;
  const text = none ? 'new' : flat ? '– 0%' : `${up ? '▲' : '▼'} ${Math.abs(Math.round(d!.pct as number))}%`;
  return (
    <View
      style={[styles.delta, { backgroundColor: none || flat ? t.paper : up ? t.tintOut : t.tintIn }]}
      accessibilityLabel={none ? `New, nothing in ${label}` : `${text} compared with ${label}`}
    >
      <Text style={{ color, fontSize: 11, fontWeight: '700' }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  delta: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, minWidth: 50, alignItems: 'center' },
  donut: { alignSelf: 'center', width: 176, height: 176 },
  donutCentre: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  donutTotal: { fontFamily: fonts.display, fontSize: 22, fontVariant: ['tabular-nums'] },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 10, minHeight: 44 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  more: { alignSelf: 'flex-start', marginTop: 6, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, minHeight: 40 },
  nets: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, rowGap: 8 },
  net: { flexGrow: 1, flexBasis: 72, alignItems: 'center' },
  netValue: { fontSize: 13, fontVariant: ['tabular-nums'] },
  legendName: { flex: 1, fontSize: 15 },
  num: { fontVariant: ['tabular-nums'], fontWeight: '500', fontSize: 15 },
  pct: { width: 40, textAlign: 'right', fontVariant: ['tabular-nums'], fontSize: 13 },
  caption: { marginTop: 6, fontSize: 13 },
  rankHead: { flexDirection: 'row', gap: 12 },
  track: { height: 8, borderRadius: 4, marginVertical: 5, overflow: 'hidden' },
});
