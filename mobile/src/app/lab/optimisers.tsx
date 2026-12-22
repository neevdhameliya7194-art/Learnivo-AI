import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { OPTIMISER_KEYS, OPTIMISER_NAMES, parseOptimisers, showOptimiser, solveOptimisers, type OptimiserKey, type OptimiserResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Long valley', a: '1', b: '50', x0: '-4', y0: '1', rate: '0.03', beta: '0.9', steps: '60' },
  { label: 'Rate too high for one', a: '1', b: '20', x0: '-4', y0: '2', rate: '0.12', beta: '0.9', steps: '40' },
  { label: 'Round bowl', a: '1', b: '1', x0: '-4', y0: '2', rate: '0.1', beta: '0.9', steps: '30' },
];
const FIELDS = ['a', 'b', 'x0', 'y0', 'rate', 'beta', 'steps'] as const;

const RULES: Record<OptimiserKey, string> = {
  sgd: 'w ← w − η·g',
  momentum: 'v ← β·v + g\nw ← w − η·v',
  rmsprop: 's ← 0.9·s + 0.1·g²\nw ← w − η·g/√s',
  adam: 'm ← β·m + (1 − β)·g      m̂ = m/(1 − βᵗ)\ns ← 0.999·s + 0.001·g²   ŝ = s/(1 − 0.999ᵗ)\nw ← w − η·m̂/√ŝ',
};

function useMethodStyle(): Record<OptimiserKey, { color: string; mark: string; dash?: string }> {
  const { c } = useTheme();
  return {
    sgd: { color: c.danger, mark: 'G' },
    momentum: { color: c.accent, mark: 'M', dash: '9 3' },
    rmsprop: { color: c.warning, mark: 'R', dash: '2 3' },
    adam: { color: c.secondary, mark: 'A', dash: '7 3 2 3' },
  };
}

/** Keeps a run that shoots off within numbers the drawing can take. */
const clamp = (v: number) => Math.max(-3000, Math.min(3000, v));

/** The four paths over the level curves of the bowl. */
function Paths({ r, chosen, width }: { r: OptimiserResult; chosen: OptimiserKey; width: number }) {
  const { c } = useTheme();
  const style = useMethodStyle();
  const { a, b, x0, y0 } = r.input;
  const h = 230;
  const half = 1.3 * Math.max(Math.abs(x0), (Math.abs(y0) * width) / h);
  const k = width / 2 / half;
  const X = (x: number) => clamp(width / 2 + x * k);
  const Y = (y: number) => clamp(h / 2 - y * k);
  const f0 = r.runs.sgd.rows[0]!.f;
  const order = [...OPTIMISER_KEYS.filter((m) => m !== chosen), chosen];
  return (
    <Svg width={width} height={h}>
      {[1, 0.5, 0.2, 0.05].map((q) => (
        <Ellipse key={q} cx={X(0)} cy={Y(0)} rx={Math.min(3000, Math.sqrt((2 * f0 * q) / a) * k)} ry={Math.min(3000, Math.sqrt((2 * f0 * q) / b) * k)} fill={c.accent} fillOpacity={0.05} stroke={c.textFaint} strokeWidth={0.8} />
      ))}
      {order.map((m) => (
        <G key={m}>
          <Polyline points={r.runs[m].rows.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')} fill="none" stroke={style[m].color} strokeWidth={m === chosen ? 3 : 1.6} strokeDasharray={m === chosen ? undefined : style[m].dash} />
          {m === chosen ? r.runs[m].rows.slice(0, 25).map((p, i) => <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={3} fill={style[m].color} />) : null}
        </G>
      ))}
      <Line x1={X(0) - 6} y1={Y(0)} x2={X(0) + 6} y2={Y(0)} stroke={c.text} strokeWidth={2} />
      <Line x1={X(0)} y1={Y(0) - 6} x2={X(0)} y2={Y(0) + 6} stroke={c.text} strokeWidth={2} />
      <Circle cx={X(x0)} cy={Y(y0)} r={6} fill="none" stroke={c.text} strokeWidth={2} />
      <SvgText x={X(x0)} y={Y(y0) + (y0 < 0 ? 20 : -11)} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        start
      </SvgText>
    </Svg>
  );
}

/** f against the step, on a logarithmic scale. */
function Loss({ r, chosen, width }: { r: OptimiserResult; chosen: OptimiserKey; width: number }) {
  const { c } = useTheme();
  const style = useMethodStyle();
  const all = OPTIMISER_KEYS.flatMap((m) => r.runs[m].rows.map((p) => p.f));
  const hi = Math.ceil(Math.log10(Math.min(Math.max(...all), 100 * all[0]!)) + 0.01);
  const lo = Math.max(hi - 8, Math.floor(Math.log10(Math.max(1e-300, Math.min(...all.filter((v) => v > 0))))));
  const [left, right, top, base] = [42, width - 10, 12, 150];
  const X = (n: number) => left + (n / r.input.steps) * (right - left);
  const Y = (f: number) => base - ((Math.max(lo, Math.min(hi, f > 0 ? Math.log10(f) : lo)) - lo) / (hi - lo)) * (base - top);
  const ticks = [lo, Math.round((lo + hi) / 2), hi].filter((t, i, xs) => xs.indexOf(t) === i);
  return (
    <Svg width={width} height={182}>
      {ticks.map((t) => (
        <G key={t}>
          <Line x1={left} y1={Y(10 ** t)} x2={right} y2={Y(10 ** t)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 5} y={Y(10 ** t) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {t < -2 || t > 3 ? `1e${String(t).replace('-', '−')}` : String(Number((10 ** t).toPrecision(1)))}
          </SvgText>
        </G>
      ))}
      {OPTIMISER_KEYS.map((m) => (
        <Polyline key={m} points={r.runs[m].rows.map((p, n) => `${X(n).toFixed(1)},${Y(p.f).toFixed(1)}`).join(' ')} fill="none" stroke={style[m].color} strokeWidth={m === chosen ? 3 : 1.6} strokeDasharray={m === chosen ? undefined : style[m].dash} />
      ))}
      <SvgText x={left} y={base + 16} fontSize={11} fill={c.text}>
        step 0
      </SvgText>
      <SvgText x={right} y={base + 16} fontSize={11} textAnchor="end" fill={c.text}>
        {`step ${r.input.steps}`}
      </SvgText>
    </Svg>
  );
}

export default function OptimisersLab() {
  const style = useMethodStyle();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [chosen, setChosen] = useState<OptimiserKey>('momentum');
  const [width, setWidth] = useState(320);
  const parsed = parseOptimisers(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OptimiserResult>(() => solveOptimisers(parseOptimisers(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveOptimisers(parsed.values));
  const r = last;
  const s = showOptimiser;

  return (
    <Screen title="Optimisers: momentum to Adam" subtitle="Four ways to walk downhill from the same point with the same learning rate." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={FIELDS.every((k) => f[k] === x[k])} onPress={() => setF(x)} testID={`op-example-${i}`} />
              ))}
            </Row>
            <T variant="small">f(x, y) = (a·x² + b·y²)/2, lowest at (0, 0)</T>
            <Input label="a, curvature along x" value={f.a} onChangeText={(a) => setF({ ...f, a })} keyboardType="decimal-pad" testID="op-a" />
            <Input label="b, curvature along y" value={f.b} onChangeText={(b) => setF({ ...f, b })} keyboardType="decimal-pad" testID="op-b" />
            <Input label="Start x" value={f.x0} onChangeText={(x0) => setF({ ...f, x0 })} testID="op-x" />
            <Input label="Start y" value={f.y0} onChangeText={(y0) => setF({ ...f, y0 })} testID="op-y" />
            <Input label="Learning rate η" value={f.rate} onChangeText={(rate) => setF({ ...f, rate })} keyboardType="decimal-pad" testID="op-rate" />
            <Input label="β, for momentum and Adam" value={f.beta} onChangeText={(beta) => setF({ ...f, beta })} keyboardType="decimal-pad" testID="op-beta" />
            <Input label="Steps" value={f.steps} onChangeText={(steps) => setF({ ...f, steps })} keyboardType="number-pad" testID="op-steps" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="op-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="op-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="op-limit">
              {`The valley is ${s(r.condition)} times steeper one way than the other. Plain gradient descent settles only when η is below 2/${s(Math.max(r.input.a, r.input.b))} = ${s(r.limit)}.`}
            </T>
            <Row wrap gap={space.xs}>
              {OPTIMISER_KEYS.map((m) => (
                <Chip key={m} label={OPTIMISER_NAMES[m]} selected={chosen === m} onPress={() => setChosen(m)} testID={`op-show-${m}`} />
              ))}
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Paths over the level curves of f. ${OPTIMISER_KEYS.map((m) => `${OPTIMISER_NAMES[m]} ${r.runs[m].diverged ? 'runs away' : `ends at (${s(r.runs[m].rows.at(-1)!.x)}, ${s(r.runs[m].rows.at(-1)!.y)})`}`).join('; ')}.`}
            >
              <Paths r={r} chosen={chosen} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              {OPTIMISER_KEYS.map((m) => (
                <LegendItem key={m} color={style[m].color} mark={style[m].mark} label={OPTIMISER_NAMES[m]} />
              ))}
            </Row>
            <T variant="smallStrong">f after every step (log scale)</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`f against the step on a logarithmic scale. ${r.answer}`}>
              <Loss r={r} chosen={chosen} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`${OPTIMISER_NAMES[chosen]}, first steps`}</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="op-rule">
              {RULES[chosen]}
            </T>
            <MonoTable
              label={`${OPTIMISER_NAMES[chosen]}, first steps`}
              header={['step', 'g along x', 'g along y', 'x', 'y', 'f']}
              rows={r.runs[chosen].rows.slice(0, 7).map((p, n) => [String(n), p.gx === undefined ? '—' : s(p.gx), p.gy === undefined ? '—' : s(p.gy), s(p.x), s(p.y), s(p.f)])}
              testID="op-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">In a long valley, plain gradient descent zigzags across the steep side and creeps along the flat one. Momentum adds up past gradients, so the zigzags cancel and the steady direction builds speed. It can also overshoot.</T>
            <T variant="small">RMSProp and Adam divide each direction by its own recent gradient size, so steep and flat directions move at a similar pace. Their steps are about η long however large the gradient is, which is why they start slowly from far away.</T>
            <T variant="small">Adam’s first step is η in every direction. Without the correction m̂, ŝ the first averages would be far too small, because they start at 0.</T>
            <T variant="caption" tone="faint">
              A smooth bowl with exact gradients. Real training uses noisy gradients from small batches, and each method needs its own learning rate, so this is not a ranking. Momentum is written as in PyTorch; some books scale g by (1 − β), which only changes η.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="optimisers" />
      </Stack>
    </Screen>
  );
}
