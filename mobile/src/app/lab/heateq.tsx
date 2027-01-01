import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtHeatEq, parseHeatEq, solveHeatEq, type HeatEqMethod, type HeatEqResult, type HeatEqShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  length: string;
  alpha: string;
  intervals: string;
  dt: string;
  steps: string;
  left: string;
  right: string;
  amplitude: string;
  values: string;
  shape: HeatEqShape;
  method: HeatEqMethod;
}

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'sin πx, Bender–Schmidt', f: { length: '1', alpha: '1', intervals: '5', dt: '0.02', steps: '5', left: '0', right: '0', amplitude: '1', values: '', shape: 'sin', method: 'explicit' } },
  { label: 'sin πx, Crank–Nicolson', f: { length: '1', alpha: '1', intervals: '5', dt: '0.04', steps: '3', left: '0', right: '0', amplitude: '1', values: '', shape: 'sin', method: 'cn' } },
  { label: 'x(4 − x), h = 1, k = ½', f: { length: '4', alpha: '1', intervals: '4', dt: '0.5', steps: '4', left: '0', right: '0', amplitude: '1', values: '', shape: 'parabola', method: 'explicit' } },
  { label: 'Ends at 100 and 20', f: { length: '1', alpha: '1', intervals: '4', dt: '0.02', steps: '20', left: '100', right: '20', amplitude: '1', values: '0, 0, 0', shape: 'values', method: 'explicit' } },
  { label: 'Unstable: r = 0.75', f: { length: '1', alpha: '1', intervals: '5', dt: '0.03', steps: '12', left: '0', right: '0', amplitude: '1', values: '0, 1, 0, 1', shape: 'values', method: 'explicit' } },
];

/** u(x) at every time level, oldest faint, the last one bold, and the exact final profile dashed. */
function Profiles({ r, width }: { r: HeatEqResult; width: number }) {
  const { c } = useTheme();
  const left = 44;
  const right = 10;
  const top = 12;
  const plotH = 170;
  const height = top + plotH + 30;
  const all = [...r.rows.flat(), ...(r.exact ?? [])];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const L = r.input.length;
  const X = (x: number) => left + (x / L) * (width - left - right);
  const Y = (u: number) => top + ((hi - u) / (hi - lo)) * plotH;
  const pts = (row: number[]) => row.map((u, i) => `${X(r.xs[i]!)},${Y(u)}`).join(' ');
  const n = r.rows.length - 1;
  const every = r.xs.length > 11 ? 2 : 1;
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={left} y1={top + plotH} x2={width - right} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        {lo < 0 && hi > 0 ? <Line x1={left} y1={Y(0)} x2={width - right} y2={Y(0)} stroke={c.border} strokeWidth={1} strokeDasharray="3 4" /> : null}
        <SvgText x={left - 6} y={top + 4} fontSize={10} fill={c.text} textAnchor="end">
          {fmtHeatEq(hi)}
        </SvgText>
        <SvgText x={left - 6} y={top + plotH} fontSize={10} fill={c.text} textAnchor="end">
          {fmtHeatEq(lo)}
        </SvgText>
        {r.xs.map((x, i) =>
          i % every === 0 ? (
            <SvgText key={i} x={X(x)} y={top + plotH + 14} fontSize={10} fill={c.text} textAnchor="middle">
              {fmtHeatEq(x)}
            </SvgText>
          ) : null,
        )}
        <SvgText x={(left + width - right) / 2} y={height - 2} fontSize={10} fill={c.text} textAnchor="middle">
          x
        </SvgText>
        {r.rows.map((row, k) =>
          k === n ? null : <Polyline key={k} points={pts(row)} fill="none" stroke={c.secondary} strokeOpacity={0.25 + (0.5 * k) / Math.max(1, n)} strokeWidth={k === 0 ? 2 : 1.2} />,
        )}
        {r.exact ? <Polyline points={pts(r.exact)} fill="none" stroke={c.text} strokeWidth={1.5} strokeDasharray="5 4" /> : null}
        <Polyline points={pts(r.rows[n]!)} fill="none" stroke={c.accent} strokeWidth={3} />
      </G>
    </Svg>
  );
}

export default function HeatEqLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const set = (k: keyof Fields) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const [width, setWidth] = useState(320);
  const parsed = parseHeatEq(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HeatEqResult>(() => solveHeatEq(parseHeatEq(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHeatEq(parsed.values));
  const r = last;
  const N = r.input.intervals;
  const header = ['t \\ x', ...r.xs.map(fmtHeatEq)];
  const rows = r.rows.map((row, k) => [fmtHeatEq(r.times[k]!), ...row.map(fmtHeatEq)]);
  if (r.exact) rows.push(['exact', ...r.exact.map(fmtHeatEq)]);

  return (
    <Screen title="PDE: the heat equation" subtitle="Solve u_t = α u_xx on a rod with fixed end values, by the explicit (Schmidt, Bender–Schmidt) scheme or Crank–Nicolson: the grid, r = αk/h², stability, and the exact solution." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`he-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Explicit (Schmidt)" selected={f.method === 'explicit'} onPress={() => setF((o) => ({ ...o, method: 'explicit' }))} testID="he-explicit" />
              <Chip label="Crank–Nicolson" selected={f.method === 'cn'} onPress={() => setF((o) => ({ ...o, method: 'cn' }))} testID="he-cn" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Length L" value={f.length} onChangeText={set('length')} keyboardType="decimal-pad" testID="he-length" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="α (c²)" value={f.alpha} onChangeText={set('alpha')} keyboardType="decimal-pad" testID="he-alpha" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Intervals N" value={f.intervals} onChangeText={set('intervals')} keyboardType="number-pad" testID="he-n" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Time step k" value={f.dt} onChangeText={set('dt')} keyboardType="decimal-pad" testID="he-k" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Steps" value={f.steps} onChangeText={set('steps')} keyboardType="number-pad" testID="he-steps" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="u(0, t)" value={f.left} onChangeText={set('left')} keyboardType="numbers-and-punctuation" testID="he-left" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="u(L, t)" value={f.right} onChangeText={set('right')} keyboardType="numbers-and-punctuation" testID="he-right" />
              </View>
            </Row>
            <T variant="smallStrong">Starting temperature u(x, 0)</T>
            <Row wrap gap={space.xs}>
              <Chip label="A sin(πx/L)" selected={f.shape === 'sin'} onPress={() => setF((o) => ({ ...o, shape: 'sin' }))} testID="he-sin" />
              <Chip label="x(L − x)" selected={f.shape === 'parabola'} onPress={() => setF((o) => ({ ...o, shape: 'parabola' }))} testID="he-parabola" />
              <Chip label="My values" selected={f.shape === 'values'} onPress={() => setF((o) => ({ ...o, shape: 'values' }))} testID="he-values-chip" />
            </Row>
            {f.shape === 'sin' ? <Input label="Amplitude A" value={f.amplitude} onChangeText={set('amplitude')} keyboardType="numbers-and-punctuation" testID="he-amp" /> : null}
            {f.shape === 'values' ? <Input label={`Values at the ${Math.max(1, Number(f.intervals) - 1 || 1)} inside nodes, left to right`} value={f.values} onChangeText={set('values')} testID="he-values" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="he-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="he-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="he-grid">{`h = L/N = ${fmtHeatEq(r.h)}; ${N - 1} inside node${N - 1 === 1 ? '' : 's'}; t runs to ${fmtHeatEq(r.times[r.times.length - 1]!)}.${r.maxError !== null ? ` Largest error against the exact solution at the end: ${fmtHeatEq(r.maxError)}.` : ''}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Temperature along the rod</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Profiles of u against x for ${r.rows.length} time levels. Final values: ${r.rows[r.rows.length - 1]!.map(fmtHeatEq).join(', ')}.`}
            >
              <Profiles r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="—" label="Earlier time levels (fainter = earlier)" />
              <LegendItem color={c.accent} mark="—" label="Last time level" />
              {r.exact ? <LegendItem color={c.text} mark="┄" label="Exact solution at the last time" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The grid</T>
            <MonoTable label="u at every node and time level" header={header} rows={rows} testID="he-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'r = αk/h² sets everything. Explicit: uᵢⁿ⁺¹ = r uᵢ₋₁ⁿ + (1 − 2r)uᵢⁿ + r uᵢ₊₁ⁿ, stable only when r ≤ ½. At r = ½ it becomes Bender–Schmidt, the average of the two neighbours.'}</T>
            <T variant="small">{'Crank–Nicolson averages the explicit and implicit differences: −(r/2)uᵢ₋₁ⁿ⁺¹ + (1 + r)uᵢⁿ⁺¹ − (r/2)uᵢ₊₁ⁿ⁺¹ = (r/2)uᵢ₋₁ⁿ + (1 − r)uᵢⁿ + (r/2)uᵢ₊₁ⁿ. It is stable for every r but needs a tridiagonal solve each step.'}</T>
            <T variant="small">{'Both are second order in h when k shrinks with h². With fixed ends the rod settles to the straight line between the end values.'}</T>
            <T variant="caption" tone="faint">
              {'Fixed (Dirichlet) end values only, uniform grid, constant α. The exact curve is shown for a sine or parabola with both ends at 0 (a Fourier series for the parabola).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="heateq" />
      </Stack>
    </Screen>
  );
}
