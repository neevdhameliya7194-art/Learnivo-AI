import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { SIGOPS_EXAMPLES, parseSigOps, sig4, sigAt, solveSigOps, type SigOpsResult, type SigSeq } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** One stem plot of seq over n = −R…R, all plots sharing the same axis. */
function Stem({ seq, R, top, width, color, label }: { seq: SigSeq; R: number; top: number; width: number; color: string; label: string }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const x0 = 16;
  const step = (w - 32) / (2 * R);
  const X = (n: number) => x0 + (n + R) * step;
  const vals = Array.from({ length: 2 * R + 1 }, (_, i) => sigAt(seq, i - R));
  const peak = Math.max(top, 1e-9);
  const base = 66;
  const H = 42;
  return (
    <Svg width={w} height={130}>
      <SvgText x={4} y={14} fontSize={12} fontWeight="bold" fill={c.text}>
        {label}
      </SvgText>
      <Line x1={x0 - 6} y1={base} x2={w - 10} y2={base} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={X(0)} y1={base - H - 6} x2={X(0)} y2={base + H + 6} stroke={c.textMuted} strokeWidth={1} strokeDasharray="2 3" />
      {vals.map((v, i) => {
        const n = i - R;
        const y = base - (v / peak) * H;
        return (
          <G key={n}>
            {v !== 0 ? <Line x1={X(n)} y1={base} x2={X(n)} y2={y} stroke={color} strokeWidth={2} /> : null}
            <Circle cx={X(n)} cy={v !== 0 ? y : base} r={v !== 0 ? 3.5 : 2} fill={v !== 0 ? color : c.textMuted} />
            {v !== 0 && step > 13 ? (
              <SvgText x={X(n)} y={v > 0 ? y - 6 : y + 13} fontSize={10} textAnchor="middle" fill={c.text}>
                {sig4(v)}
              </SvgText>
            ) : null}
            {n % (step > 16 ? 1 : 2) === 0 ? (
              <SvgText x={X(n)} y={126} fontSize={9} textAnchor="middle" fill={c.text}>
                {sig4(n)}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

type Form = { samples: string; start: string; k: string; m: string };
const toForm = (e: (typeof SIGOPS_EXAMPLES)[number]): Form => ({ samples: e.samples, start: e.start, k: e.k, m: e.m });
const first = toForm(SIGOPS_EXAMPLES[0]);
const solve = (f: Form) => {
  const p = parseSigOps(f.samples, f.start, f.k, f.m);
  return p.values ? { r: solveSigOps(p.values) } : { error: p.error };
};

function Field({ label, value, onChange, testID }: { label: string; value: string; onChange: (v: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Input label={label} value={value} onChangeText={onChange} keyboardType="numbers-and-punctuation" testID={testID} />
    </View>
  );
}

const span = (s: SigSeq) => Math.max(Math.abs(s.start), Math.abs(s.start + s.values.length - 1));
const peakOf = (...ss: SigSeq[]) => Math.max(...ss.flatMap((s) => s.values.map(Math.abs)));

export default function SignalOpsLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SigOpsResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const x: SigSeq = { start: r.input.start, values: r.input.samples };
  const R = Math.max(3, span(x), span(r.shifted), span(r.y), span(r.even));
  const top = peakOf(x, r.shifted, r.y, r.even, r.odd);
  const yName = r.answer.slice(0, r.answer.indexOf(']', r.answer.indexOf('x[')) + 1);

  return (
    <Screen title="Signal operations" subtitle="Shift, fold and compress a discrete-time signal, and split it into even and odd parts." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SIGOPS_EXAMPLES.map((e, i) => {
                const f = toForm(e);
                return <Chip key={e.label} label={e.label} selected={(Object.keys(f) as (keyof Form)[]).every((k) => form[k] === f[k])} onPress={() => setForm(f)} testID={`so-example-${i}`} />;
              })}
            </Row>
            <Input label="Samples of x[n]" value={form.samples} onChangeText={set('samples')} autoCapitalize="none" autoCorrect={false} testID="so-samples" />
            <Row wrap gap={space.sm}>
              <Field label="n of the first sample" value={form.start} onChange={set('start')} testID="so-start" />
              <Field label="k in x[kn + m]" value={form.k} onChange={set('k')} testID="so-k" />
              <Field label="m in x[kn + m]" value={form.m} onChange={set('m')} testID="so-m" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="so-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="so-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Step by step</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Stem plots of x[n], the shifted signal and ${yName}.`}>
              <Stem seq={x} R={R} top={top} width={width} color={c.secondary} label="x[n]" />
              <Stem seq={r.shifted} R={R} top={top} width={width} color={c.warning} label={`v[n] = x[n ${r.input.m >= 0 ? '+' : '−'} ${Math.abs(r.input.m)}]`} />
              <Stem seq={r.y} R={R} top={top} width={width} color={c.accent} label={yName} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="⫯" label="original" />
              <LegendItem color={c.warning} mark="⫯" label="after the shift" />
              <LegendItem color={c.accent} mark="⫯" label="result" />
              <LegendItem color={c.textMuted} mark="┆" label="n = 0" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Even and odd parts of x[n]</T>
            <View accessible accessibilityRole="image" accessibilityLabel="Stem plots of the even part, symmetric about n = 0, and the odd part, antisymmetric about n = 0.">
              <Stem seq={r.even} R={R} top={top} width={width} color={c.accent} label="xe[n] = (x[n] + x[−n])/2" />
              <Stem seq={r.odd} R={R} top={top} width={width} color={c.secondary} label="xo[n] = (x[n] − x[−n])/2" />
            </View>
            <T variant="small" testID="so-energy">
              {`Energy: x has ${sig4(r.energyX)}, y has ${sig4(r.energyY)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`so-step-${i}`}>
                {`${i + 1}. ${s}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'For x[kn + m], shift first by m, then scale by k. A plus sign moves the signal left (it happens earlier); a minus sign moves it right. Folding (k = −1) mirrors about n = 0.'}</T>
            <T variant="small">{'Every signal is the sum of an even part, symmetric about n = 0, and an odd part, which is antisymmetric and always 0 at n = 0.'}</T>
            <T variant="caption" tone="faint">
              {'Discrete time only, with whole-number k: compression x[2n] throws samples away, and expansion x[n/2] (which would need interpolation) is not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sigops" />
      </Stack>
    </Screen>
  );
}
