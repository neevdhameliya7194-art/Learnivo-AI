import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseMoreDist, showMoreDistP, solveMoreDist, type MoreDistKind, type MoreDistQuery, type MoreDistResult, type MoreDistText } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const KINDS: { id: MoreDistKind; label: string }[] = [
  { id: 'geometric', label: 'Geometric' },
  { id: 'hypergeometric', label: 'Hypergeometric' },
  { id: 'exponential', label: 'Exponential' },
];

const QUERIES: { id: MoreDistQuery; label: string }[] = [
  { id: 'eq', label: 'P(X = a)' },
  { id: 'le', label: 'P(X ≤ a)' },
  { id: 'ge', label: 'P(X ≥ a)' },
  { id: 'between', label: 'P(a ≤ X ≤ b)' },
];

const DEFAULTS: MoreDistText = { kind: 'geometric', p: '0.2', N: '20', K: '5', n: '4', lambda: '0.5', query: 'le', a: '3', b: '5' };

const EXAMPLES: { label: string; t: MoreDistText }[] = [
  { label: 'First success by try 3', t: DEFAULTS },
  { label: '2 defective in a sample of 4', t: { ...DEFAULTS, kind: 'hypergeometric', query: 'eq', a: '2' } },
  { label: 'Failure between 1 and 3 h', t: { ...DEFAULTS, kind: 'exponential', query: 'between', a: '1', b: '3' } },
  { label: 'Still waiting after 4 tries', t: { ...DEFAULTS, query: 'ge', a: '5' } },
];

const same = (x: MoreDistText, y: MoreDistText) => JSON.stringify(x) === JSON.stringify(y);

/** Bars of P(X = k) for the discrete distributions, or the density curve with the area shaded. */
function Chart({ r, width }: { r: MoreDistResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 560));
  const h = 180;
  const L = 8;
  const R = 8;
  const top = 10;
  const base = h - 24;
  if (r.bars.length) {
    const max = Math.max(...r.bars.map((b) => b.prob), 1e-12);
    const slot = (w - L - R) / r.bars.length;
    const every = Math.ceil(r.bars.length / 12);
    return (
      <Svg width={w} height={h}>
        <G>
          {r.bars.map((b, i) => {
            const bh = (b.prob / max) * (base - top);
            const color = b.inRange ? c.accent : c.textFaint;
            return (
              <G key={b.k}>
                <Rect x={L + i * slot + slot * 0.15} y={base - bh} width={slot * 0.7} height={Math.max(bh, 0.5)} fill={color} fillOpacity={b.inRange ? 0.45 : 0.2} stroke={color} strokeWidth={1} />
                {i % every === 0 ? (
                  <SvgText x={L + (i + 0.5) * slot} y={h - 8} fontSize={10} fill={c.text} textAnchor="middle">
                    {String(b.k)}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
          <Line x1={L} y1={base} x2={w - R} y2={base} stroke={c.textFaint} strokeWidth={1} />
        </G>
      </Svg>
    );
  }
  const { lambda, query, a, b } = r.input;
  const X = (x: number) => L + (x / r.xMax) * (w - L - R);
  const Y = (d: number) => base - (d / lambda) * (base - top);
  const pts = Array.from({ length: 101 }, (_, i) => (i / 100) * r.xMax);
  const lo = query === 'le' ? 0 : a;
  const hi = query === 'ge' ? r.xMax : query === 'le' ? a : b;
  const shade = Array.from({ length: 41 }, (_, i) => lo + ((Math.min(hi, r.xMax) - lo) * i) / 40);
  const area = [`${X(lo)},${base}`, ...shade.map((x) => `${X(x)},${Y(lambda * Math.exp(-lambda * x))}`), `${X(Math.min(hi, r.xMax))},${base}`].join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        <Polygon points={area} fill={c.accent} fillOpacity={0.3} />
        <Polyline points={pts.map((x) => `${X(x)},${Y(lambda * Math.exp(-lambda * x))}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Line x1={L} y1={base} x2={w - R} y2={base} stroke={c.textFaint} strokeWidth={1} />
        <SvgText x={L} y={h - 8} fontSize={10} fill={c.text}>
          0
        </SvgText>
        <SvgText x={w - R} y={h - 8} fontSize={10} fill={c.text} textAnchor="end">
          {showMoreDistP(r.xMax)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function MoreDistLab() {
  const { c } = useTheme();
  const [t, setT] = useState<MoreDistText>(DEFAULTS);
  const [width, setWidth] = useState(320);
  const set = (patch: Partial<MoreDistText>) => setT((x) => ({ ...x, ...patch }));
  const parsed = parseMoreDist(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MoreDistResult>(() => solveMoreDist(parseMoreDist(DEFAULTS).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMoreDist(parsed.values));
  const r = last;

  return (
    <Screen title="More distributions: geometric, hypergeometric and exponential" subtitle="The first success, drawing without replacement and waiting times: probabilities with the working, mean and variance." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={same(t, e.t)} onPress={() => setT(e.t)} testID={`md-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={t.kind === k.id} onPress={() => set({ kind: k.id })} testID={`md-kind-${k.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {t.kind === 'geometric' ? (
                <View style={{ width: 150 }}>
                  <Input label="p (success)" value={t.p} onChangeText={(v) => set({ p: v })} keyboardType="decimal-pad" testID="md-p" />
                </View>
              ) : null}
              {t.kind === 'hypergeometric' ? (
                <>
                  <View style={{ width: 100 }}>
                    <Input label="N (items)" value={t.N} onChangeText={(v) => set({ N: v })} keyboardType="number-pad" testID="md-N" />
                  </View>
                  <View style={{ width: 100 }}>
                    <Input label="K (successes)" value={t.K} onChangeText={(v) => set({ K: v })} keyboardType="number-pad" testID="md-K" />
                  </View>
                  <View style={{ width: 100 }}>
                    <Input label="n (drawn)" value={t.n} onChangeText={(v) => set({ n: v })} keyboardType="number-pad" testID="md-n" />
                  </View>
                </>
              ) : null}
              {t.kind === 'exponential' ? (
                <View style={{ width: 150 }}>
                  <Input label="λ (rate)" value={t.lambda} onChangeText={(v) => set({ lambda: v })} keyboardType="decimal-pad" testID="md-lambda" />
                </View>
              ) : null}
            </Row>
            <Row wrap gap={space.xs}>
              {QUERIES.map((q) => (
                <Chip key={q.id} label={q.label} selected={t.query === q.id} onPress={() => set({ query: q.id })} testID={`md-query-${q.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ width: 120 }}>
                <Input label="a" value={t.a} onChangeText={(v) => set({ a: v })} keyboardType="decimal-pad" testID="md-a" />
              </View>
              {t.query === 'between' ? (
                <View style={{ width: 120 }}>
                  <Input label="b" value={t.b} onChangeText={(v) => set({ b: v })} keyboardType="decimal-pad" testID="md-b" />
                </View>
              ) : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="md-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="md-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="md-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.bars.length ? 'P(X = k)' : 'Density λe^(−λx)'}</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.event} = ${showMoreDistP(r.prob)}, shown as the highlighted ${r.bars.length ? 'bars' : 'area under the curve'}.`}>
              <Chart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {r.bars.length ? (
                <>
                  <LegendItem color={c.accent} mark="■" label={`In ${r.event}`} />
                  <LegendItem color={c.textFaint} mark="■" label="Other values" />
                </>
              ) : (
                <>
                  <LegendItem color={c.secondary} mark="━" label="Density" />
                  <LegendItem color={c.accent} mark="■" label={`Area = ${r.event}`} />
                </>
              )}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Geometric: independent tries with the same p until the first success. P(X = k) = (1 − p)^(k − 1)p, mean 1/p.'}</T>
            <T variant="small">{'Hypergeometric: successes in n drawn without replacement from N items holding K successes. Mean nK/N, like the binomial, but the variance shrinks by (N − n)/(N − 1).'}</T>
            <T variant="small">{'Exponential: the waiting time between events of a Poisson process at rate λ. P(X > x) = e^(−λx), mean 1/λ. The geometric and the exponential are memoryless.'}</T>
            <T variant="caption" tone="faint">
              {'Here the geometric counts the try of the first success (some books count the failures before it, which shifts X by 1). The hypergeometric is limited to N ≤ 50 so every C(n, k) is exact.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="moredist" />
      </Stack>
    </Screen>
  );
}
