import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseCurveFit, showFit, solveCurveFit, type CurveFitModel, type CurveFitResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  model: CurveFitModel;
  x: string;
  y: string;
  at: string;
}
const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Straight line', f: { model: 'line', x: '1 2 3 4 5', y: '2 4 5 4 5', at: '6' } },
  { label: 'Parabola', f: { model: 'parabola', x: '0 1 2 3 4', y: '1 1.8 1.3 2.5 6.3', at: '' } },
  { label: 'Bacteria growth (exponential)', f: { model: 'exp', x: '0 1 2 3 4 5', y: '32 47 65 92 132 190', at: '7' } },
  { label: 'Pressure and volume (power)', f: { model: 'power', x: '1 2 3 4 5', y: '10 3.6 1.9 1.25 0.9', at: '' } },
];
const MODELS: { id: CurveFitModel; label: string }[] = [
  { id: 'line', label: 'y = a + bx' },
  { id: 'parabola', label: 'y = a + bx + cx²' },
  { id: 'exp', label: 'y = a·e^(bx)' },
  { id: 'power', label: 'y = a·x^b' },
];

/** The data points, the fitted curve and each vertical error. */
function FitPlot({ r, width }: { r: CurveFitResult; width: number }) {
  const { c } = useTheme();
  const { xs, ys, model, at } = r.input;
  const height = 220;
  const pad = { l: 40, r: 10, t: 10, b: 26 };
  let x0 = Math.min(...xs, at ?? Infinity);
  let x1 = Math.max(...xs, at ?? -Infinity);
  const span = x1 - x0 || 1;
  x0 -= span * 0.05;
  x1 += span * 0.05;
  if (model === 'power') x0 = Math.max(x0, Math.min(...xs) * 0.5);
  const f = (x: number) => (model === 'line' ? r.a + r.b * x : model === 'parabola' ? r.a + r.b * x + r.c! * x * x : model === 'exp' ? r.a * Math.exp(r.b * x) : r.a * x ** r.b);
  const samples = Array.from({ length: 81 }, (_, k) => x0 + ((x1 - x0) * k) / 80);
  const curve = samples.map(f).filter(Number.isFinite);
  const all = [...ys, ...curve, ...(r.estimate === null ? [] : [r.estimate])];
  let y0 = Math.min(...all);
  let y1 = Math.max(...all);
  const ys_ = y1 - y0 || 1;
  y0 -= ys_ * 0.06;
  y1 += ys_ * 0.06;
  const X = (x: number) => pad.l + ((x - x0) / (x1 - x0)) * (width - pad.l - pad.r);
  const Y = (y: number) => pad.t + (1 - (y - y0) / (y1 - y0)) * (height - pad.t - pad.b);
  const d = samples.map((x, k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)},${Y(f(x)).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={pad.l} y1={pad.t} x2={pad.l} y2={height - pad.b} stroke={c.border} strokeWidth={1} />
        <Line x1={pad.l} y1={height - pad.b} x2={width - pad.r} y2={height - pad.b} stroke={c.border} strokeWidth={1} />
        {[y0, (y0 + y1) / 2, y1].map((v, k) => (
          <SvgText key={`y${k}`} x={pad.l - 4} y={Y(v) + 4} fontSize={9} fill={c.text} textAnchor="end">
            {showFit(v)}
          </SvgText>
        ))}
        {[x0, (x0 + x1) / 2, x1].map((v, k) => (
          <SvgText key={`x${k}`} x={X(v)} y={height - 8} fontSize={9} fill={c.text} textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}>
            {showFit(v)}
          </SvgText>
        ))}
        {xs.map((x, i) => (
          <Line key={`e${i}`} x1={X(x)} y1={Y(ys[i]!)} x2={X(x)} y2={Y(r.fitted[i]!)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="3 2" />
        ))}
        <Path d={d} stroke={c.accent} strokeWidth={2.5} fill="none" />
        {xs.map((x, i) => (
          <Circle key={`p${i}`} cx={X(x)} cy={Y(ys[i]!)} r={4.5} fill={c.secondary} stroke={c.card} strokeWidth={1} />
        ))}
        {r.estimate !== null && at !== null ? <Circle cx={X(at)} cy={Y(r.estimate)} r={5} fill="none" stroke={c.danger} strokeWidth={2} /> : null}
      </G>
    </Svg>
  );
}

export default function CurveFitLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseCurveFit(f.model, f.x, f.y, f.at);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CurveFitResult>(() => solveCurveFit(parseCurveFit(e0.f.model, e0.f.x, e0.f.y, e0.f.at).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCurveFit(parsed.values));
  const r = last;
  const field = (key: 'x' | 'y' | 'at', label: string, basis: number) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: basis }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="numbers-and-punctuation" autoCorrect={false} testID={`cf-${key}`} />
    </View>
  );

  return (
    <Screen title="Curve fitting by least squares" subtitle="Fit a straight line, a parabola, an exponential or a power curve to data: the table of sums, the normal equations, the best curve, its errors and R²." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`cf-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Curve to fit</T>
            <Row wrap gap={space.xs}>
              {MODELS.map((m) => (
                <Chip key={m.id} label={m.label} selected={f.model === m.id} onPress={() => setF((v) => ({ ...v, model: m.id }))} testID={`cf-model-${m.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('x', 'x values', 200)}
              {field('y', 'y values', 200)}
              {field('at', 'Estimate y at x (optional)', 120)}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Separate values with spaces or commas; up to 20 points.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.normal.map((l, i) => (
              <T key={`n${i}`} variant="small" testID="cf-normal">
                {l}
              </T>
            ))}
            {r.steps.map((l, i) => (
              <T key={`s${i}`} variant="small" testID="cf-step">
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The data and the best curve</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Scatter plot of ${r.input.xs.length} points with the fitted curve ${r.equation}. Dashed lines show each vertical error; their squares add up to ${showFit(r.sse)}.`}
            >
              <FitPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="●" label="Data points" />
              <LegendItem color={c.accent} mark="━" label="Least-squares curve" />
              <LegendItem color={c.warning} mark="┊" label="Error y − ŷ" />
              {r.estimate !== null ? <LegendItem color={c.danger} mark="○" label="Estimate" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Table of sums</T>
            <MonoTable header={r.header} rows={r.rows} label={`Table of sums with columns ${r.header.join(', ')}; the last row holds the totals ${r.rows.at(-1)!.join(', ')}.`} testID="cf-table" />
            <MonoTable
              header={['x', 'y', 'ŷ', 'y − ŷ']}
              rows={r.input.xs.map((x, i) => [showFit(x), showFit(r.input.ys[i]!), showFit(r.fitted[i]!), showFit(r.residuals[i]!)])}
              label="Each point with the fitted value and its error."
              testID="cf-errors"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Least squares chooses the coefficients that make Σ(y − ŷ)² as small as possible. Setting each partial derivative to zero gives the normal equations, one per unknown.'}</T>
            <T variant="small">{'For y = a·e^(bx) and y = a·x^b, take logs to get a straight line and fit that. This minimises the errors in ln y, not in y, so it is close to but not exactly the best fit of y itself.'}</T>
            <T variant="small">{'R² near 1 means the curve explains most of the spread in y. A high R² does not prove the model is right: look at the pattern of the errors, and be careful estimating outside the data.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 20 points, one input variable. Weighted least squares, y = a + b/x and other forms, and confidence intervals for the coefficients are not covered. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="curvefit" />
      </Stack>
    </Screen>
  );
}
