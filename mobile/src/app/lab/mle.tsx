import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { MLE_MODEL_LABEL, mleLogLik, mleSig, parseMle, solveMle, type MleModel, type MleResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const MODELS: MleModel[] = ['bernoulli', 'poisson', 'exponential', 'normal', 'uniform'];

const EXAMPLES: { label: string; model: MleModel; data: string }[] = [
  { label: 'Calls per minute (Poisson)', model: 'poisson', data: '2 0 3 1 4 2 1 3' },
  { label: '7 heads in 10 tosses', model: 'bernoulli', data: '1 1 0 1 1 1 0 1 0 1' },
  { label: 'Bus waiting times (exponential)', model: 'exponential', data: '0.5 1.5 2 4 1' },
  { label: 'Heights (normal)', model: 'normal', data: '162 170 158 175 168 171' },
  { label: 'Uniform: the MLE is the largest value', model: 'uniform', data: '0.8 2.5 1.2 3.1 0.4' },
];

/** The log-likelihood over the parameter, with the estimate and the approximate 95% interval. */
function Curve({ r, width }: { r: MleResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 190;
  const left = 46;
  const right = w - 10;
  const top = 14;
  const bottom = h - 30;
  const { model, xs } = r.input;
  const [lo, hi] = r.range;
  const f = (t: number) => mleLogLik(model, xs, t, r.sigma);
  const N = 240;
  const pts = Array.from({ length: N + 1 }, (_, i) => lo + ((hi - lo) * i) / N).map((t) => ({ t, v: f(t) }));
  const best = r.logLik;
  // Show the top 8 units of log-likelihood (or less if the curve is flatter).
  const finite = pts.filter((p) => Number.isFinite(p.v)).map((p) => p.v);
  const floor = Math.max(best - 8, Math.min(...finite));
  const span = best - floor || 1;
  const px = (t: number) => left + ((t - lo) / (hi - lo)) * (right - left);
  const py = (v: number) => bottom - ((Math.max(v, floor) - floor) / span) * (bottom - top);
  let d = '';
  let pen = false;
  for (const p of pts) {
    if (!Number.isFinite(p.v)) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${px(p.t).toFixed(1)},${py(p.v).toFixed(1)} `;
    pen = true;
  }
  const ci = r.ci && r.se ? [Math.max(r.ci[0], lo), Math.min(r.ci[1], hi)] : null;
  return (
    <Svg width={w} height={h}>
      <G>
        {ci ? <Rect x={px(ci[0]!)} y={top} width={Math.max(px(ci[1]!) - px(ci[0]!), 1)} height={bottom - top} fill={c.secondary} fillOpacity={0.15} /> : null}
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={0.8} />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={0.8} />
        <SvgText x={left - 4} y={top + 8} fontSize={10} fill={c.text} textAnchor="end">
          {mleSig(best)}
        </SvgText>
        <SvgText x={left - 4} y={bottom} fontSize={10} fill={c.text} textAnchor="end">
          {mleSig(floor)}
        </SvgText>
        <SvgText x={left} y={bottom + 13} fontSize={10} fill={c.text} textAnchor="start">
          {mleSig(lo)}
        </SvgText>
        <SvgText x={right} y={bottom + 13} fontSize={10} fill={c.text} textAnchor="end">
          {mleSig(hi)}
        </SvgText>
        <SvgText x={(left + right) / 2} y={bottom + 26} fontSize={10} fill={c.text} textAnchor="middle">
          {`${r.param}  (curve: log-likelihood ℓ)`}
        </SvgText>
        <Path d={d} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Line x1={px(r.estimate)} y1={top} x2={px(r.estimate)} y2={bottom} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        <Circle cx={px(r.estimate)} cy={py(best)} r={5} fill={c.warning} />
        <SvgText x={px(r.estimate) + (px(r.estimate) > (left + right) / 2 ? -9 : 9)} y={top + 34} fontSize={11} fontWeight="bold" fill={c.text} textAnchor={px(r.estimate) > (left + right) / 2 ? 'end' : 'start'}>
          {`MLE ${r.param} = ${mleSig(r.estimate)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function MleLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [model, setModel] = useState<MleModel>(e0.model);
  const [data, setData] = useState(e0.data);
  const [width, setWidth] = useState(320);
  const parsed = parseMle(model, data);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MleResult>(() => solveMle(parseMle(e0.model, e0.data).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMle(parsed.values));
  const r = last;
  const m = r.input.model;
  // ℓ at the estimate and at nearby values, to show it really is the top.
  const step = r.se && r.se > 0 ? r.se : Math.abs(r.estimate) * 0.25 || 0.1;
  const probes = [-2, -1, 0, 1, 2].map((k) => r.estimate + k * step).filter((t) => t >= r.range[0] - 1e-12 && t <= r.range[1] + 1e-12);

  return (
    <Screen title="Maximum likelihood estimation" subtitle="Which parameter value makes the sample most likely? Write the log-likelihood, find its peak, and see how sure the estimate is." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={model === e.model && data === e.data}
                  onPress={() => {
                    setModel(e.model);
                    setData(e.data);
                  }}
                  testID={`mle-example-${n}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODELS.map((k) => (
                <Chip key={k} label={MLE_MODEL_LABEL[k]} selected={model === k} onPress={() => setModel(k)} testID={`mle-model-${k}`} />
              ))}
            </Row>
            <Input label="Sample values, separated by spaces or commas" value={data} onChangeText={setData} autoCapitalize="none" autoCorrect={false} testID="mle-data" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mle-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mle-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mle-working">
              {`n = ${r.n}, Σx = ${mleSig(r.sum)}, x̄ = ${mleSig(r.mean)}. ${r.formula}${m === 'normal' ? ` The MLE σ = ${mleSig(r.sigma!)}, while the sample standard deviation s (dividing by n − 1) is ${mleSig(r.s!)}: the MLE of σ² is biased low.` : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The log-likelihood</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Log-likelihood against ${r.param} from ${mleSig(r.range[0])} to ${mleSig(r.range[1])}, highest at ${mleSig(r.estimate)}.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="ℓ(θ)" />
              <LegendItem color={c.warning} mark="●" label="Estimate" />
              {r.ci && r.se ? <LegendItem color={c.secondary} mark="▮" label="Approx. 95% interval" /> : null}
            </Row>
            <MonoTable
              label="Log-likelihood near the estimate"
              header={[r.param, 'ℓ', 'vs the top']}
              rows={probes.map((t) => {
                const v = mleLogLik(m, r.input.xs, t, r.sigma);
                return [mleSig(t), Number.isFinite(v) ? mleSig(v) : '−∞', Number.isFinite(v) ? (Math.abs(v - r.logLik) < 1e-9 ? 'top' : mleSig(v - r.logLik)) : '—'];
              })}
              testID="mle-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The likelihood L(θ) is the probability (or density) of the whole sample as a function of θ. Taking logs turns the product into a sum; set dℓ/dθ = 0 and check it is a maximum.'}</T>
            <T variant="small">{'Bernoulli and Poisson: the sample mean. Exponential: 1/x̄. Normal: μ = x̄ and σ² = Σ(x − x̄)²/n, which divides by n and is slightly biased. Uniform on [0, θ]: the largest value, found without calculus because L only falls as θ grows.'}</T>
            <T variant="small">{'The sharper the peak, the surer the estimate: SE = 1/√(Fisher information), and with large samples MLE ± 1.96 SE is an approximate 95% interval.'}</T>
            <T variant="caption" tone="faint">
              {'The interval uses the large-sample normal approximation (Wald), which is poor for small samples or estimates near the edge (p near 0 or 1). The normal curve is drawn with σ held at its MLE.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mle" />
      </Stack>
    </Screen>
  );
}
