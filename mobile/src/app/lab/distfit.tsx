import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { DIST_FIT_ALPHAS, parseDistFit, showDistFit, solveDistFit, type DistFitModel, type DistFitResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Alpha = (typeof DIST_FIT_ALPHAS)[number];

const EXAMPLES: { label: string; freq: string; model: DistFitModel; alpha: Alpha }[] = [
  { label: 'Horse kicks (Poisson)', freq: '109 65 22 3 1', model: 'poisson', alpha: 0.05 },
  { label: 'Five coins (binomial)', freq: '2 14 20 34 22 8', model: 'binomial', alpha: 0.05 },
  { label: 'Misprints per page', freq: '211 90 19 5 0', model: 'poisson', alpha: 0.05 },
  { label: 'Too spread for Poisson', freq: '30 10 10 10 20 20', model: 'poisson', alpha: 0.05 },
];

const MODELS: { id: DistFitModel; label: string }[] = [
  { id: 'binomial', label: 'Binomial' },
  { id: 'poisson', label: 'Poisson' },
];

/** Observed frequencies as bars, expected frequencies as dots joined by a line. */
function FitChart({ r, width }: { r: DistFitResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, width);
  const h = 210;
  const padL = 34;
  const padR = 10;
  const top = 14;
  const base = h - 34;
  const k = r.classes.length;
  const slot = (w - padL - padR) / k;
  const peak = Math.max(...r.classes.map((x) => Math.max(x.observed, x.expected)), 1);
  const Y = (v: number) => base - (v / peak) * (base - top);
  const X = (i: number) => padL + slot * (i + 0.5);
  const barW = Math.min(44, slot * 0.6);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={padL} y1={top} x2={padL} y2={base} stroke={c.border} strokeWidth={1} />
        <SvgText x={padL - 4} y={top + 4} fontSize={10} fill={c.text} textAnchor="end">
          {showDistFit(peak)}
        </SvgText>
        <SvgText x={padL - 4} y={base} fontSize={10} fill={c.text} textAnchor="end">
          0
        </SvgText>
        {r.classes.map((cl, i) => (
          <G key={i}>
            <Rect x={X(i) - barW / 2} y={Y(cl.observed)} width={barW} height={base - Y(cl.observed)} fill={c.accent} fillOpacity={0.45} stroke={c.accent} strokeWidth={1} />
            <SvgText x={X(i)} y={base + 14} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
              {cl.label}
            </SvgText>
          </G>
        ))}
        <Polyline points={r.classes.map((cl, i) => `${X(i).toFixed(1)},${Y(cl.expected).toFixed(1)}`).join(' ')} stroke={c.secondary} strokeWidth={2} fill="none" />
        {r.classes.map((cl, i) => (
          <Circle key={i} cx={X(i)} cy={Y(cl.expected)} r={4} fill={c.secondary} />
        ))}
        <Line x1={padL} y1={base} x2={w - padR} y2={base} stroke={c.text} strokeWidth={1} />
        <SvgText x={(padL + w - padR) / 2} y={h - 4} fontSize={11} fill={c.text} textAnchor="middle">
          x
        </SvgText>
      </G>
    </Svg>
  );
}

export default function DistFitLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [freq, setFreq] = useState(e0.freq);
  const [model, setModel] = useState<DistFitModel>(e0.model);
  const [alpha, setAlpha] = useState<Alpha>(e0.alpha);
  const [width, setWidth] = useState(320);
  const parsed = parseDistFit(freq, model, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DistFitResult>(() => solveDistFit(parseDistFit(e0.freq, e0.model, e0.alpha).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDistFit(parsed.values));
  const r = last;
  const paramName = r.input.model === 'binomial' ? 'p' : 'λ';

  return (
    <Screen title="Fitting binomial and Poisson" subtitle="Fit a distribution to a frequency table: the parameter from the mean, expected frequencies, and a chi-square test of the fit." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={freq === e.freq && model === e.model && alpha === e.alpha}
                  onPress={() => {
                    setFreq(e.freq);
                    setModel(e.model);
                    setAlpha(e.alpha);
                  }}
                  testID={`df-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Frequencies for x = 0, 1, 2, … (2 to 12 of them)" value={freq} onChangeText={setFreq} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="df-freq" />
            <T variant="smallStrong">Model</T>
            <Row wrap gap={space.xs}>
              {MODELS.map((m) => (
                <Chip key={m.id} label={m.label} selected={model === m.id} onPress={() => setModel(m.id)} testID={`df-model-${m.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">Level of significance</T>
            <Row wrap gap={space.xs}>
              {DIST_FIT_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`df-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="df-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="df-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="df-summary">{`N = ${r.total}, mean ${showDistFit(r.mean)}, ${paramName} = ${showDistFit(r.param)}; variance ${showDistFit(r.variance)} in the data against ${showDistFit(r.modelVariance)} in the model.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Observed against expected</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Observed frequencies ${r.classes.map((x) => x.observed).join(', ')} and expected frequencies ${r.classes.map((x) => showDistFit(x.expected)).join(', ')} for x = ${r.classes.map((x) => x.label).join(', ')}.`}
            >
              <FitChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Observed frequency" />
              <LegendItem color={c.secondary} mark="●" label={`Expected frequency (${r.input.model === 'binomial' ? 'binomial' : 'Poisson'})`} />
            </Row>
            <MonoTable
              label="Probability and expected frequency of each class"
              header={['x', 'Observed', 'P(x)', 'Expected']}
              rows={r.classes.map((x) => [x.label, String(x.observed), showDistFit(x.prob), showDistFit(x.expected)])}
              testID="df-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Chi-square test of the fit</T>
            <MonoTable
              label="Pooled groups with their chi-square parts"
              header={['Group', 'O', 'E', '(O − E)²/E']}
              rows={r.groups.map((g) => [g.label, String(g.observed), showDistFit(g.expected), showDistFit(g.part)])}
              testID="df-groups"
            />
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`df-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Binomial: n is the most successes possible, p = x̄ / n, and the variance npq is always less than the mean. Poisson: λ = x̄, and the variance equals the mean. Comparing the variance of the data with the mean is a quick first check of which model can fit.'}</T>
            <T variant="small">{'Expected frequency = N × P(x). Each probability follows from the one before: × (n − x)/(x + 1) × p/q for the binomial, × λ/(x + 1) for the Poisson.'}</T>
            <T variant="small">{'For the chi-square test, join neighbouring classes until every expected frequency is at least 5. Degrees of freedom = groups − 1 − 1, because p or λ was estimated from the same data.'}</T>
            <T variant="caption" tone="faint">
              {'x runs from 0 in steps of 1, with 2 to 12 classes. For the binomial, n is taken as the largest x; the last Poisson class takes the whole tail. Classes are pooled from the left, and a short last group joins the one before. If p is known in advance (such as fair coins), only one degree of freedom is lost, which is not done here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="distfit" />
      </Stack>
    </Screen>
  );
}
