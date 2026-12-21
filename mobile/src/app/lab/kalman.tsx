import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { parseKalman, sig4, solveKalman, type KalmanResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  x0: string;
  p0: string;
  q: string;
  r: string;
  z: string;
}

const EXAMPLES: Example[] = [
  { label: 'Noisy thermometer', x0: '20', p0: '100', q: '0', r: '4', z: '24.1 22.6 25.3 23.4 24.8 23.0 24.4 23.9' },
  { label: 'Drifting level (Q > 0)', x0: '50', p0: '10', q: '1', r: '9', z: '51 54 52 56 57 55 59 60 58 62' },
  { label: 'Confident wrong guess', x0: '0', p0: '0.5', q: '0', r: '2', z: '10 9 11 10 10 9 11 10' },
  { label: 'Hand check', x0: '0', p0: '1', q: '0', r: '1', z: '2 4' },
];

const FIELDS = [
  ['x0', 'First guess x₀'],
  ['p0', 'Its variance P₀'],
  ['q', 'Process noise Q'],
  ['r', 'Measurement noise R'],
] as const;

type Key = (typeof FIELDS)[number][0] | 'z';

/** Measurements, the estimate after each one and a ±2σ band. */
function Track({ r, width }: { r: KalmanResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 440);
  const h = 210;
  const left = 44;
  const right = 12;
  const top = 12;
  const bottom = 26;
  const n = r.rows.length;
  const band = r.rows.map((row) => ({ k: row.k, lo: row.x - 2 * Math.sqrt(row.p), hi: row.x + 2 * Math.sqrt(row.p) }));
  const all = [r.input.x0, ...r.input.z, ...r.rows.map((row) => row.x), ...band.map((b) => b.lo), ...band.map((b) => b.hi)];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const X = (k: number) => left + (k / Math.max(n, 1)) * (w - left - right);
  const Y = (v: number) => top + ((hi - v) / (hi - lo)) * (h - top - bottom);
  const est = [`${X(0)},${Y(r.input.x0)}`, ...r.rows.map((row) => `${X(row.k)},${Y(row.x)}`)].join(' ');
  const poly = [...band.map((b) => `${X(b.k)},${Y(b.hi)}`), ...[...band].reverse().map((b) => `${X(b.k)},${Y(b.lo)}`)].join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={h - bottom} x2={w - right} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <Polygon points={poly} fill={c.secondary} fillOpacity={0.18} stroke="none" />
        <Polyline points={est} fill="none" stroke={c.accent} strokeWidth={2.5} />
        {r.rows.map((row) => (
          <Circle key={`z${row.k}`} cx={X(row.k)} cy={Y(row.z)} r={3.5} fill={c.danger} />
        ))}
        <Circle cx={X(0)} cy={Y(r.input.x0)} r={4} fill={c.accent} />
        <SvgText x={left - 4} y={top + 8} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(hi)}
        </SvgText>
        <SvgText x={left - 4} y={h - bottom} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(lo)}
        </SvgText>
        <SvgText x={left} y={h - 8} fontSize={10} fill={c.text}>
          k = 0
        </SvgText>
        <SvgText x={w - right} y={h - 8} fontSize={10} fill={c.text} textAnchor="end">
          {`k = ${n}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function KalmanLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Record<Key, string>>({ x0: e0.x0, p0: e0.p0, q: e0.q, r: e0.r, z: e0.z });
  const [width, setWidth] = useState(320);
  const parsed = parseKalman(f.x0, f.p0, f.q, f.r, f.z);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KalmanResult>(() => solveKalman(parseKalman(e0.x0, e0.p0, e0.q, e0.r, e0.z).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKalman(parsed.values));
  const r = last;
  const keys: Key[] = ['x0', 'p0', 'q', 'r', 'z'];

  return (
    <Screen title="Kalman filter" subtitle="Blend a guess with noisy measurements, one at a time: predict, weigh by the Kalman gain, update, and watch the uncertainty shrink." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={keys.every((k) => f[k] === e[k])} onPress={() => setF({ x0: e.x0, p0: e.p0, q: e.q, r: e.r, z: e.z })} testID={`kf-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {FIELDS.map(([key, label]) => (
                <View key={key} style={{ flexBasis: '45%', flexGrow: 1 }}>
                  <Input label={label} value={f[key]} onChangeText={(t) => setF((o) => ({ ...o, [key]: t }))} keyboardType="numbers-and-punctuation" testID={`kf-${key}`} />
                </View>
              ))}
            </Row>
            <Input label="Measurements z₁ z₂ … (spaces or commas)" value={f.z} onChangeText={(t) => setF((o) => ({ ...o, z: t }))} keyboardType="numbers-and-punctuation" testID="kf-z" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="kf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="kf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="kf-mean">
              {`The plain average of the measurements is ${sig4(r.mean)}.${r.pInf !== null ? ` In the steady state the variance after each update is ${sig4(r.pInf)}.` : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Estimate after each measurement</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.rows.length} measurements as dots and the estimate as a line starting at ${sig4(r.input.x0)} and ending at ${sig4(r.rows[r.rows.length - 1]!.x)}, with a band of plus or minus two standard deviations narrowing as measurements arrive.`}
            >
              <Track r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="●" label="Measurement z" />
              <LegendItem color={c.accent} mark="—" label="Estimate x" />
              <LegendItem color={c.secondary} mark="■" label="x ± 2σ" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs} testID="kf-steps">
            <T variant="h3">Step by step</T>
            {r.rows.map((row) => (
              <T key={row.k} variant="small">
                {`k = ${row.k}: z = ${sig4(row.z)}; P⁻ = ${sig4(row.pPrior)}, K = ${sig4(row.gain)}; x = ${sig4(row.xPrior)} + ${sig4(row.gain)} × (${sig4(row.innovation)}) = ${sig4(row.x)}; P = ${sig4(row.p)}.`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Predict: x⁻ = x and P⁻ = P + Q. Update: K = P⁻ ÷ (P⁻ + R), x = x⁻ + K(z − x⁻), P = (1 − K)P⁻. The gain is always between 0 and 1.'}</T>
            <T variant="small">{'K near 1 trusts the measurement (large P⁻ or small R); K near 0 trusts the prediction. Every update makes P smaller, so the band narrows.'}</T>
            <T variant="small">{'With Q = 0 the gain keeps falling and the estimate becomes the weighted average of the guess and all measurements. With Q > 0 the gain settles at a steady value, so the filter keeps following slow changes.'}</T>
            <T variant="caption" tone="faint">
              {'This is the scalar filter for a value that stays constant apart from random drift (state transition 1, measured directly), with Gaussian noise of known variance. Moving objects need a state vector with matrices F, H, Q and R, and nonlinear systems need the extended or unscented filter.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kalman" />
      </Stack>
    </Screen>
  );
}
