import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseRegularise, regulariseShow, solveRegularise, type RegulariseResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Gentle penalty', x: '1 2 3 4 5', y: '2 3 5 4 7', lambda: '4' },
  { label: 'Lasso switches the feature off', x: '1 2 3 4 5', y: '2 3 5 4 7', lambda: '25' },
  { label: 'Falling line', x: '0 1 2 3', y: '9 6 5 2', lambda: '5' },
  { label: 'No penalty', x: '1 2 3 4 5', y: '2 3 5 4 7', lambda: '0' },
];

/** The points with the least-squares, ridge and lasso lines. */
function Plot({ r, width }: { r: RegulariseResult; width: number }) {
  const { c } = useTheme();
  const { xs, ys } = r.input;
  const height = 230;
  const left = 40;
  const right = width - 12;
  const top = 12;
  const bottom = height - 26;
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const fits = [r.ols, r.ridge, r.lasso];
  const ends = fits.flatMap((f) => [f.slope * x0 + f.intercept, f.slope * x1 + f.intercept]);
  const lo = Math.min(...ys, ...ends);
  const hi = Math.max(...ys, ...ends);
  const span = hi - lo || 1;
  const px = (x: number) => left + ((x - x0) / (x1 - x0)) * (right - left - 16) + 8;
  const py = (y: number) => bottom - 8 - ((y - lo) / span) * (bottom - top - 16);
  const styles = [
    { colour: c.text, dash: undefined, w: 1.5 },
    { colour: c.accent, dash: '8 4', w: 2.5 },
    { colour: c.secondary, dash: '2 4', w: 2.5 },
  ];
  return (
    <Svg width={width} height={height}>
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={left - 5} y={py(hi) + 4} fontSize={10} textAnchor="end" fill={c.text}>
        {regulariseShow(hi)}
      </SvgText>
      <SvgText x={left - 5} y={py(lo) + 4} fontSize={10} textAnchor="end" fill={c.text}>
        {regulariseShow(lo)}
      </SvgText>
      <SvgText x={px(x0)} y={bottom + 14} fontSize={10} textAnchor="middle" fill={c.text}>
        {regulariseShow(x0)}
      </SvgText>
      <SvgText x={px(x1)} y={bottom + 14} fontSize={10} textAnchor="middle" fill={c.text}>
        {regulariseShow(x1)}
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 22} fontSize={10} textAnchor="middle" fill={c.textMuted}>
        x
      </SvgText>
      {fits.map((f, i) => (
        <Line key={i} x1={px(x0)} y1={py(f.slope * x0 + f.intercept)} x2={px(x1)} y2={py(f.slope * x1 + f.intercept)} stroke={styles[i]!.colour} strokeWidth={styles[i]!.w} strokeDasharray={styles[i]!.dash} />
      ))}
      {xs.map((x, i) => (
        <G key={i}>
          <Circle cx={px(x)} cy={py(ys[i]!)} r={5} fill={c.secondary} fillOpacity={0.25} stroke={c.text} strokeWidth={1.5} />
        </G>
      ))}
    </Svg>
  );
}

export default function RegulariseLab() {
  const { c } = useTheme();
  const [x, setX] = useState(EXAMPLES[0]!.x);
  const [y, setY] = useState(EXAMPLES[0]!.y);
  const [lambda, setLambda] = useState(EXAMPLES[0]!.lambda);
  const [width, setWidth] = useState(320);
  const parsed = parseRegularise(x, y, lambda);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RegulariseResult>(() => solveRegularise(parseRegularise(EXAMPLES[0]!.x, EXAMPLES[0]!.y, EXAMPLES[0]!.lambda).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRegularise(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setX(e.x);
    setY(e.y);
    setLambda(e.lambda);
  };

  return (
    <Screen title="Ridge and lasso: shrinking a slope" subtitle="How an L2 or L1 penalty pulls a fitted line towards flat" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={x === e.x && y === e.y && lambda === e.lambda} onPress={() => load(e)} testID={`rg-example-${i}`} />
              ))}
            </Row>
            <Input label="x values" value={x} onChangeText={setX} testID="rg-x" />
            <Input label="y values (one for each x)" value={y} onChangeText={setY} testID="rg-y" />
            <Input label="Penalty λ" value={lambda} onChangeText={setLambda} testID="rg-lambda" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The three lines</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Plot of ${r.n} points with three fitted lines. Least squares: ${r.ols.line}. Ridge: ${r.ridge.line}. Lasso: ${r.lasso.line}.`}
            >
              <Plot r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="—" label={`Least squares: ${r.ols.line}`} />
              <LegendItem color={c.accent} mark="– –" label={`Ridge (long dashes): ${r.ridge.line}`} />
              <LegendItem color={c.secondary} mark="···" label={`Lasso (dots): ${r.lasso.line}`} />
              <LegendItem color={c.text} mark="○" label="Your points" />
            </Row>
            <T variant="caption" tone="muted">
              Every line passes through the mean point (x̄, ȳ), because the intercept is not penalised. A bigger λ turns the line flatter about that point.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`rg-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Ridge: min Σ(y − b − wx)² + λw²   →  w = Sxy/(Sxx + λ)\nLasso: min Σ(y − b − wx)² + λ|w|  →  w = S(Sxy, λ/2)/Sxx\nS(a, t) = sign(a) × max(|a| − t, 0)'}
            </T>
            <T variant="small">{'A penalty on the size of the weights trades a little extra error on the training points for a simpler model that usually predicts new points better (less overfitting). Ridge divides the slope by a larger number, so it shrinks smoothly and never reaches 0. Lasso subtracts a fixed amount (soft thresholding), so a weak feature is cut to exactly 0: lasso also selects features.'}</T>
            <T variant="small">{'Check which objective your course uses: many books write ½Σ(…)² or divide by the number of points, which rescales λ. Here the plain sum of squares is used, so the lasso threshold is λ/2.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 3 to 10 points with values between −1000 and 1000, one feature, λ from 0 to 10000, and the intercept left unpenalised. With several features ridge has the closed form (XᵀX + λI)⁻¹Xᵀy but lasso needs an iterative method such as coordinate descent; features should then be standardised first. Values are shown to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="regularise" />
      </Stack>
    </Screen>
  );
}
