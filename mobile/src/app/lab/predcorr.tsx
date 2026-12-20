import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { evalExpr, fmtPredCorr, fmtPredCorrError, parsePredCorr, PREDCORR_INFO, solvePredCorr, type PredCorrMethod, type PredCorrResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { f: string; exact: string; method: PredCorrMethod; x0: string; y0: string; h: string; steps: string; corr: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Textbook: y′ = x + y, Adams', f: { f: 'x + y', exact: '2exp(x) - x - 1', method: 'adams', x0: '0', y0: '1', h: '0.1', steps: '4', corr: '1' } },
  { label: 'Same, by Milne', f: { f: 'x + y', exact: '2exp(x) - x - 1', method: 'milne', x0: '0', y0: '1', h: '0.1', steps: '4', corr: '1' } },
  { label: 'y′ = x − y², corrected twice', f: { f: 'x - y^2', exact: '', method: 'milne', x0: '0', y0: '1', h: '0.2', steps: '5', corr: '2' } },
  { label: 'y′ = 1 + y², step too big', f: { f: '1 + y^2', exact: 'tan(x + pi/4)', method: 'adams', x0: '0', y0: '1', h: '0.1', steps: '6', corr: '1' } },
];

const fx = fmtPredCorr;

function run(f: Fields): PredCorrResult | string {
  const p = parsePredCorr(f.f, f.exact, f.method, f.x0, f.y0, f.h, f.steps, f.corr);
  if (!p.values) return p.error ?? 'Check the inputs.';
  const r = solvePredCorr(p.values);
  return 'error' in r ? r.error : r;
}

/** The solution points: Runge–Kutta starts, each predicted and corrected value, and the exact curve when known. */
function SolutionPlot({ r, width }: { r: PredCorrResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 220;
  const left = 46;
  const right = w - 12;
  const top = 12;
  const bottom = h - 30;
  const x0 = r.rows[0]!.x;
  const x1 = r.x;
  const ex = r.input.exact;
  const curve: { x: number; y: number }[] = [];
  if (ex) {
    for (let i = 0; i <= 80; i++) {
      const x = x0 + ((x1 - x0) * i) / 80;
      const y = evalExpr(ex, x, 0);
      if (Number.isFinite(y)) curve.push({ x, y });
    }
  }
  const values = [...r.rows.map((q) => q.y), ...r.rows.flatMap((q) => (q.predicted === undefined ? [] : [q.predicted])), ...curve.map((p) => p.y)];
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.08;
  lo -= pad;
  hi += pad;
  const X = (x: number) => left + ((x - x0) / (x1 - x0)) * (right - left);
  const Y = (y: number) => bottom - ((y - lo) / (hi - lo)) * (bottom - top);
  const path = curve.map((p, i) => `${i ? 'L' : 'M'} ${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      {path ? <Path d={path} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" /> : null}
      {r.rows.map((q) => (
        <G key={q.n}>
          {q.predicted !== undefined ? (
            <G>
              <Line x1={X(q.x)} y1={Y(q.predicted)} x2={X(q.x)} y2={Y(q.y)} stroke={c.warning} strokeWidth={1.5} />
              <Circle cx={X(q.x)} cy={Y(q.predicted)} r={5} fill="none" stroke={c.warning} strokeWidth={2} />
            </G>
          ) : null}
          <Circle cx={X(q.x)} cy={Y(q.y)} r={4.5} fill={q.how === 'pc' ? c.accent : c.text} />
        </G>
      ))}
      <SvgText x={left - 4} y={Y(hi - pad) + 4} fontSize={9} textAnchor="end" fill={c.text}>
        {fx(Number((hi - pad).toPrecision(3)))}
      </SvgText>
      <SvgText x={left - 4} y={Y(lo + pad) + 4} fontSize={9} textAnchor="end" fill={c.text}>
        {fx(Number((lo + pad).toPrecision(3)))}
      </SvgText>
      <SvgText x={left} y={bottom + 14} fontSize={9} textAnchor="middle" fill={c.text}>
        {fx(x0)}
      </SvgText>
      <SvgText x={right} y={bottom + 14} fontSize={9} textAnchor="end" fill={c.text}>
        {fx(x1)}
      </SvgText>
      <SvgText x={(left + right) / 2} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        x
      </SvgText>
    </Svg>
  );
}

export default function PredCorrLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const now = run(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PredCorrResult>(() => run(e0.f) as PredCorrResult);
  if (typeof now !== 'string' && now.answer !== last.answer) setLast(now);
  const r = last;
  const error = typeof now === 'string' ? now : '';
  const info = PREDCORR_INFO[r.input.method];
  const field = (label: string, key: Exclude<keyof Fields, 'method'>, testID: string, numeric = true) => (
    <View style={{ flexBasis: 100, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType={numeric ? 'numbers-and-punctuation' : 'default'} autoCorrect={false} autoCapitalize="none" testID={testID} />
    </View>
  );
  const hasExact = r.rows[0]!.exact !== undefined;
  const header = ['n', 'x', 'from', 'predicted', ...Array.from({ length: r.input.corrections }, (_, k) => (r.input.corrections === 1 ? 'corrected' : `corr ${k + 1}`)), 'f(x, y)', 'est. error', ...(hasExact ? ['true error'] : [])];
  const rows = r.rows.map((q) => [
    String(q.n),
    fx(q.x),
    q.how === 'given' ? 'given' : q.how === 'rk4' ? 'RK4' : 'P–C',
    q.predicted === undefined ? '' : fx(q.predicted),
    ...Array.from({ length: r.input.corrections }, (_, k) => (q.how === 'pc' ? fx(q.corrected[k]!) : k === 0 ? fx(q.y) : '')),
    fx(q.slope),
    q.estimate === undefined ? '' : fmtPredCorrError(q.estimate),
    ...(hasExact ? [fmtPredCorrError(q.error!)] : []),
  ]);

  return (
    <Screen title="Predictor–corrector methods" subtitle="Solve y′ = f(x, y) with Milne or Adams–Bashforth–Moulton: start with Runge–Kutta, then predict each new value and correct it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`pc-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {(['adams', 'milne'] as const).map((m) => (
                <Chip key={m} label={PREDCORR_INFO[m].name} selected={f.method === m} onPress={() => setF({ ...f, method: m })} testID={`pc-method-${m}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('y′ = f(x, y)', 'f', 'pc-f', false)}
              {field('Exact y(x), if known', 'exact', 'pc-exact', false)}
            </Row>
            <Row wrap gap={space.sm}>
              {field('x₀', 'x0', 'pc-x0')}
              {field('y₀', 'y0', 'pc-y0')}
              {field('Step h', 'h', 'pc-h')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Number of steps', 'steps', 'pc-steps')}
              {field('Corrections per step', 'corr', 'pc-corr')}
            </Row>
            {error ? (
              <T variant="small" tone="danger" testID="pc-error" accessibilityLiveRegion="polite">
                {error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The formulas</T>
            <T variant="small" testID="pc-formulas">
              {`Predictor: ${info.predictor}. Corrector: ${info.corrector}. Error of the corrected value ≈ ${info.errorText}.`}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The solution from x = ${fx(r.rows[0]!.x)} to ${fx(r.x)}: ${r.rows.map((q) => `y(${fx(q.x)}) ≈ ${fx(q.y)}`).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <SolutionPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="●" label="given and Runge–Kutta starts" />
              <LegendItem color={c.warning} mark="○" label="predicted" />
              <LegendItem color={c.accent} mark="●" label="corrected" />
              {hasExact ? <LegendItem color={c.secondary} mark="- -" label="exact solution" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <MonoTable label="Predictor–corrector table" header={header} rows={rows} testID="pc-table" />
            <T variant="small" testID="pc-check">
              {r.maxEstimate < 5e-7
                ? 'Predicted and corrected values agree to six decimal places at every step, so the step size is small enough.'
                : `The largest estimated error is ${fmtPredCorrError(r.maxEstimate)}. If that is more than you can accept, halve h and work again.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A multistep method uses the last four values instead of fresh slopes inside each step, so it needs only one or two new evaluations of f per step, against four for Runge–Kutta. It cannot start itself: y₁, y₂ and y₃ come from a single-step method.'}</T>
            <T variant="small">{'The predictor extrapolates from old slopes; the corrector then uses the slope at the new point. The gap between the two values estimates the error, which is how the step size can be checked as you go.'}</T>
            <T variant="small">{'Both methods are fourth order: halving h cuts the error about sixteen times. Milne’s corrector is Simpson’s rule and can grow unstable over long ranges; Adams–Moulton is the safer choice.'}</T>
            <T variant="caption" tone="faint">{'Values are shown to six decimal places. The starting values come from fourth-order Runge–Kutta with the same h. Equal steps only; adaptive step size and stiff equations are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="predcorr" />
      </Stack>
    </Screen>
  );
}
