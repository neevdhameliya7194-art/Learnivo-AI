import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { evalOverfit, parseOverfit, showOverfit, showPolyOverfit, solveOverfit, type OverfitResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Noisy parabola', points: '0 2.3\n1 −0.2\n2 −1.6\n3 −2.7\n4 −1.9\n5 −0.6\n6 1.8\n7 6.1\n8 9.8\n9 14.9', degree: '6', folds: '5' },
  { label: 'Straight line with noise', points: '1 3.2\n2 4.9\n3 7.1\n4 9.1\n5 10.8\n6 13.2\n7 14.9\n8 17.1', degree: '5', folds: '4' },
  { label: 'Leave-one-out, 6 points', points: '0 1\n1 2.2\n2 2.8\n3 4.1\n4 4.9\n5 6.2', degree: '3', folds: '6' },
];

/** The data and the fitted polynomial of the degree on show, clipped to a band around the data. */
function FitPlot({ r, degree, width }: { r: OverfitResult; degree: number; width: number }) {
  const { c } = useTheme();
  const h = 190;
  const pts = r.input.points;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const xlo = Math.min(...xs);
  const xhi = Math.max(...xs);
  const ylo = Math.min(...ys);
  const yhi = Math.max(...ys);
  const padX = (xhi - xlo) * 0.06 || 1;
  const padY = (yhi - ylo) * 0.25 || 1;
  const x0 = xlo - padX;
  const x1 = xhi + padX;
  const y0 = ylo - padY;
  const y1 = yhi + padY;
  const X = (v: number) => 16 + ((v - x0) / (x1 - x0)) * (width - 32);
  const Y = (v: number) => h - 12 - ((Math.min(y1, Math.max(y0, v)) - y0) / (y1 - y0)) * (h - 24);
  const coeffs = r.degrees[degree]!.coeffs;
  const curve = Array.from({ length: 161 }, (_, i) => {
    const v = x0 + ((x1 - x0) * i) / 160;
    return `${X(v).toFixed(1)},${Y(evalOverfit(coeffs, v)).toFixed(1)}`;
  }).join(' ');
  return (
    <Svg width={width} height={h}>
      <G>
        {y0 < 0 && y1 > 0 ? <Line x1={12} y1={Y(0)} x2={width - 12} y2={Y(0)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="3 4" /> : null}
        <Polyline points={curve} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
        {pts.map((p, i) => (
          <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={5} fill={c.card} stroke={c.text} strokeWidth={1.5} />
        ))}
      </G>
    </Svg>
  );
}

/** Training and cross-validation error against degree, on a log scale. */
function ErrorPlot({ r, degree, width }: { r: OverfitResult; degree: number; width: number }) {
  const { c } = useTheme();
  const h = 170;
  const D = r.input.maxDegree;
  const all = r.degrees.flatMap((g) => [g.train, g.cv]);
  const hi = Math.max(...all);
  const floor = Math.max(Math.min(...all.filter((v) => v > 0), hi), hi * 1e-6);
  const L = (v: number) => Math.log10(Math.max(v, floor));
  const lo = L(floor);
  const top = L(hi) === lo ? lo + 1 : L(hi);
  const X = (d: number) => 30 + (d / D) * (width - 60);
  const Y = (v: number) => h - 26 - ((L(v) - lo) / (top - lo)) * (h - 44);
  const line = (key: 'train' | 'cv') => r.degrees.map((g) => `${X(g.degree).toFixed(1)},${Y(g[key]).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={X(degree)} y1={8} x2={X(degree)} y2={h - 22} stroke={c.textFaint} strokeWidth={1} strokeDasharray="3 4" />
        <Polyline points={line('train')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Polyline points={line('cv')} fill="none" stroke={c.secondary} strokeWidth={2.5} strokeDasharray="6 3" />
        {r.degrees.map((g) => (
          <G key={g.degree}>
            <Circle cx={X(g.degree)} cy={Y(g.train)} r={4} fill={c.accent} />
            <Circle cx={X(g.degree)} cy={Y(g.cv)} r={g.degree === r.best ? 7 : 4} fill={g.degree === r.best ? c.card : c.secondary} stroke={c.secondary} strokeWidth={g.degree === r.best ? 3 : 0} />
            <SvgText x={X(g.degree)} y={h - 6} fontSize={12} fill={c.text} textAnchor="middle">
              {String(g.degree)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function OverfitLab() {
  const [points, setPoints] = useState(EXAMPLES[0]!.points);
  const [degree, setDegree] = useState(EXAMPLES[0]!.degree);
  const [folds, setFolds] = useState(EXAMPLES[0]!.folds);
  const [width, setWidth] = useState(320);
  const { c } = useTheme();
  const parsed = parseOverfit(points, degree, folds);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OverfitResult>(() => solveOverfit(parseOverfit(EXAMPLES[0]!.points, EXAMPLES[0]!.degree, EXAMPLES[0]!.folds).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveOverfit(parsed.values));
  const r = last;
  const s = useStepper(r.degrees.length, JSON.stringify(r.input));
  const g = r.degrees[s.index]!;
  const verdict =
    g.degree === r.best
      ? ' The lowest cross-validation error: the degree to pick.'
      : g.degree > r.best
        ? ` The training error is lower than at degree ${r.best}, but the cross-validation error is higher: overfitting, the curve chases the noise.`
        : ` Both errors are higher than at degree ${r.best}: underfitting, the curve is too simple.`;
  const note = `Degree ${g.degree}: training error ${showOverfit(g.train)}, ${r.looLabel} cross-validation error ${showOverfit(g.cv)}.${verdict}`;

  return (
    <Screen title="Overfitting and cross-validation" subtitle="Fit polynomials of rising degree: training error always falls, but k-fold cross-validation shows which degree predicts new points best." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && degree === e.degree && folds === e.folds}
                  onPress={() => {
                    setPoints(e.points);
                    setDegree(e.degree);
                    setFolds(e.folds);
                  }}
                  testID={`ov-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points, one per line: x then y" value={points} onChangeText={setPoints} multiline autoCorrect={false} style={{ minHeight: 120 }} testID="ov-points" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Highest degree (1 to 6)" value={degree} onChangeText={setDegree} keyboardType="number-pad" testID="ov-degree" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Folds k (k = points: leave-one-out)" value={folds} onChangeText={setFolds} keyboardType="number-pad" testID="ov-folds" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ov-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ov-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The data points with the degree ${g.degree} polynomial fitted to all of them.`}>
              <FitPlot r={r} degree={g.degree} width={width} />
            </View>
            <T variant="small" testID="ov-poly">
              {showPolyOverfit(g.coeffs)}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Training and cross-validation error for degrees 0 to ${r.input.maxDegree} on a log scale; the cross-validation error is lowest at degree ${r.best}.`}>
              <ErrorPlot r={r} degree={g.degree} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Training error" />
              <LegendItem color={c.secondary} mark="- -" label="Cross-validation error" />
              <LegendItem color={c.secondary} mark="○" label="Lowest: pick this degree" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Every degree</T>
            <View testID="ov-table">
              {r.degrees.map((d) => (
                <T key={d.degree} variant="small" tone={d.degree === r.best ? undefined : 'muted'}>
                  {`Degree ${d.degree}: training ${showOverfit(d.train)}, cross-validation ${showOverfit(d.cv)}${d.degree === r.best ? '  ← lowest' : ''}`}
                </T>
              ))}
            </View>
            <T variant="small" testID="ov-folds-detail">
              {`Folds at degree ${g.degree}: ${g.folds.map((f, i) => `fold ${i + 1} holds out point${f.held.length === 1 ? '' : 's'} ${f.held.map((h) => h + 1).join(', ')} (squared error ${showOverfit(f.sse)})`).join('; ')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A more flexible model always fits the training data at least as well, so training error alone cannot choose the degree.'}</T>
            <T variant="small">{'k-fold cross-validation fits k times, each time predicting one fold the model never saw. Its average error estimates how well the model predicts new data. k = n is leave-one-out.'}</T>
            <T variant="small">{'Pick the degree with the lowest cross-validation error. Too low underfits (high bias); too high overfits (high variance).'}</T>
            <T variant="caption" tone="faint">
              {'Least-squares polynomials of one variable, no regularisation. Point i (in the order typed) goes in fold i mod k, without shuffling. Errors are mean squared errors; values to 4 significant figures. The curve is clipped near the data.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="overfit" />
      </Stack>
    </Screen>
  );
}
