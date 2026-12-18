import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { fixedPt6, parseFixedPoint, sig4, solveFixedPoint, type FixedPointResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'x = cos x (spiral)', g: 'cos(x)', x0: '1', tol: '0.0001', max: '30' },
  { label: 'x³ − 2x − 5 = 0 (staircase)', g: '(2x + 5)^(1/3)', x0: '2', tol: '0.0001', max: '30' },
  { label: 'Same equation, diverges', g: '(x^3 − 5)/2', x0: '2', tol: '0.0001', max: '30' },
  { label: 'x = e^(−x)', g: 'exp(−x)', x0: '0.5', tol: '0.0001', max: '30' },
  { label: 'A 2-cycle', g: '3.3x(1 − x)', x0: '0.2', tol: '0.0001', max: '50' },
];

const OUTCOME: Record<FixedPointResult['outcome'], string> = {
  converged: 'converged',
  diverged: 'diverged',
  undefined: 'g undefined',
  cycle: '2-cycle',
  slow: 'not yet converged',
};

/** The cobweb: y = g(x), y = x, and the first `steps` vertical-then-horizontal moves from x₀. */
function Cobweb({ r, steps, width }: { r: FixedPointResult; steps: number; width: number }) {
  const { c } = useTheme();
  const size = Math.min(Math.max(width, 260), 420);
  const pad = 34;
  const { lo, hi, segments } = r.plot;
  const p = (v: number) => pad + ((v - lo) / (hi - lo)) * (size - 2 * pad);
  const q = (v: number) => size - pad - ((v - lo) / (hi - lo)) * (size - 2 * pad);
  // Keep lines inside the frame so far-away points do not draw across the page.
  const cl = (v: number) => Math.min(size + 40, Math.max(-40, v));
  const curves = segments.map((seg) => seg.map((pt, i) => `${i ? 'L' : 'M'}${cl(p(pt.x)).toFixed(1)},${cl(q(pt.y)).toFixed(1)}`).join(' '));
  const pts = r.cobweb.slice(0, 1 + 2 * steps);
  const web = pts.map((pt, i) => `${i ? 'L' : 'M'}${cl(p(pt.x)).toFixed(1)},${cl(q(pt.y)).toFixed(1)}`).join(' ');
  const end = pts[pts.length - 1]!;
  const axisY = lo <= 0 && hi >= 0 ? q(0) : size - pad;
  const axisX = lo <= 0 && hi >= 0 ? p(0) : pad;
  return (
    <Svg width={size} height={size}>
      <G>
        <Line x1={pad} y1={axisY} x2={size - pad} y2={axisY} stroke={c.text} strokeOpacity={0.3} />
        <Line x1={axisX} y1={pad} x2={axisX} y2={size - pad} stroke={c.text} strokeOpacity={0.3} />
        <SvgText x={pad} y={size - 10} fontSize={10} fill={c.text}>
          {sig4(lo)}
        </SvgText>
        <SvgText x={size - pad} y={size - 10} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(hi)}
        </SvgText>
        <SvgText x={size - pad} y={pad - 8} fontSize={10} fill={c.text} textAnchor="end">
          x
        </SvgText>
        <Line x1={p(lo)} y1={q(lo)} x2={p(hi)} y2={q(hi)} stroke={c.secondary} strokeWidth={1.8} strokeDasharray="6 4" />
        {curves.map((d, i) => (
          <Path key={i} d={d} stroke={c.accent} strokeWidth={2.5} fill="none" />
        ))}
        {steps > 0 ? <Path d={web} stroke={c.warning} strokeWidth={1.8} fill="none" /> : null}
        <Circle cx={cl(p(r.input.x0))} cy={cl(q(r.input.x0))} r={5} fill={c.text} />
        <SvgText x={cl(p(r.input.x0))} y={cl(q(r.input.x0)) + 16} fontSize={10} fill={c.text} textAnchor="middle">
          x₀
        </SvgText>
        {steps > 0 ? <Circle cx={cl(p(end.x))} cy={cl(q(end.y))} r={5} fill={c.warning} /> : null}
      </G>
    </Svg>
  );
}

export default function FixedPointLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [g, setG] = useState(e0.g);
  const [x0, setX0] = useState(e0.x0);
  const [tol, setTol] = useState(e0.tol);
  const [max, setMax] = useState(e0.max);
  const [width, setWidth] = useState(320);
  const parsed = parseFixedPoint(g, x0, tol, max);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FixedPointResult>(() => solveFixedPoint(parseFixedPoint(e0.g, e0.x0, e0.tol, e0.max).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFixedPoint(parsed.values));
  const r = last;
  const webSteps = (r.cobweb.length - 1) / 2;
  const st = useStepper(webSteps + 1, JSON.stringify(r.input));
  const steps = st.index;
  const row = steps > 0 ? r.rows[steps - 1] : undefined;
  const note = row ? `x${steps} = g(${fixedPt6(row.x)}) = ${fixedPt6(row.gx)}: up (or down) to the curve, then across to y = x.` : `Start at x₀ = ${sig4(r.input.x0)} on the line y = x.`;

  return (
    <Screen title="Fixed-point iteration" subtitle="Solve f(x) = 0 by rewriting it as x = g(x) and repeating xₙ₊₁ = g(xₙ). The cobweb shows why it converges when |g′| < 1 near the root and runs away when it is steeper." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={g === e.g && x0 === e.x0 && tol === e.tol && max === e.max}
                  onPress={() => {
                    setG(e.g);
                    setX0(e.x0);
                    setTol(e.tol);
                    setMax(e.max);
                  }}
                  testID={`fx-example-${i}`}
                />
              ))}
            </Row>
            <Input label="g(x), the right-hand side of x = g(x)" value={g} onChangeText={setG} autoCapitalize="none" autoCorrect={false} testID="fx-g" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="x₀ (start)" value={x0} onChangeText={setX0} keyboardType="numbers-and-punctuation" testID="fx-x0" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Tolerance" value={tol} onChangeText={setTol} keyboardType="numbers-and-punctuation" testID="fx-tol" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Most steps (≤ 50)" value={max} onChangeText={setMax} keyboardType="number-pad" testID="fx-max" />
              </View>
            </Row>
            <T variant="caption" tone="faint">
              {'Angles are in radians. Write powers with ^, e.g. (2x + 5)^(1/3); functions: sin, cos, tan, exp, ln, log, sqrt, abs.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="fx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="fx-outcome">{`Outcome: ${OUTCOME[r.outcome]}. Aitken’s Δ² estimate from the first three values: ${r.aitken === undefined ? 'not available' : sig4(r.aitken)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The cobweb</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of y = g(x) and y = x from ${sig4(r.plot.lo)} to ${sig4(r.plot.hi)}. ${steps === 0 ? `Start at x₀ = ${sig4(r.input.x0)}.` : `${steps} step${steps === 1 ? '' : 's'} of the cobweb drawn, now at x = ${fixedPt6(r.cobweb[2 * steps]!.x)}.`}`}
              style={{ alignItems: 'center' }}
            >
              <Cobweb r={r} steps={steps} width={width} />
            </View>
            <StepControls s={st} note={note} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="y = g(x)" />
              <LegendItem color={c.secondary} mark="┅" label="y = x" />
              <LegendItem color={c.warning} mark="━" label="cobweb path" />
              <LegendItem color={c.text} mark="●" label="x₀" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Iterations</T>
            <MonoTable
              header={['n', 'xₙ', 'g(xₙ)', '|change|', 'ratio']}
              rows={r.rows.map((x) => [String(x.n), fixedPt6(x.x), fixedPt6(x.gx), Number.isFinite(x.change) ? sig4(x.change) : '—', x.ratio === undefined ? '—' : sig4(x.ratio)])}
              label="Iteration table"
              testID="fx-table"
            />
            <T variant="caption" tone="faint">
              {'ratio = this change ÷ the one before. Near the root it settles to about |g′(x*)|.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID={`fx-line-${i}`}>
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A root of f(x) = 0 is a fixed point of g when f(x) = 0 is rearranged as x = g(x). One equation has many rearrangements, and they behave differently.'}</T>
            <T variant="small">{'Near the root each error is multiplied by about g′(x*). |g′(x*)| < 1 means convergence (a staircase if g′ > 0, a spiral if g′ < 0); |g′(x*)| > 1 pushes the iterates away.'}</T>
            <T variant="small">{'The convergence is linear, one digit gained every few steps. When g′(x*) = 0 it is faster: Newton–Raphson is fixed-point iteration with g(x) = x − f(x)/f′(x).'}</T>
            <T variant="caption" tone="faint">
              {'The test |g′(x)| < 1 only near the start is a guide, not a guarantee. A change below the tolerance does not prove the error is that small when convergence is slow. The run stops after at most 50 steps and values beyond 1,000,000 count as diverging.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fixedpt" />
      </Stack>
    </Screen>
  );
}
