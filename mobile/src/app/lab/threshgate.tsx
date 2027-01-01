import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseThreshGate, solveThreshGate, THRESH_EXAMPLES, THRESH_NAMES, type ThreshMode, type ThreshResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { mode: ThreshMode; n: string; weights: string; t: string; on: string };
const minus = (v: number) => String(v).replace('-', '−');

/** The gate: one wire for each input with its weight, and the threshold inside. */
function Gate({ weights, t, width }: { weights: number[]; t: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 380);
  const H = 30 * weights.length + 12;
  const [bx, bw] = [w * 0.46, 84];
  return (
    <Svg width={w} height={H}>
      <G>
        {weights.map((v, i) => {
          const y = 21 + i * 30;
          const tone = v < 0 ? c.danger : v > 0 ? c.accent : c.textMuted;
          return (
            <G key={i}>
              <Line x1={34} y1={y} x2={bx} y2={y} stroke={tone} strokeWidth={1.4 + Math.min(4, Math.abs(v)) * 0.8} strokeDasharray={v === 0 ? '3 4' : undefined} />
              <SvgText x={14} y={y + 5} fontSize={14} fontWeight="700" fill={c.text}>
                {THRESH_NAMES[i]}
              </SvgText>
              <Rect x={bx / 2 - 2} y={y - 11} width={36} height={22} rx={6} fill={c.card} stroke={tone} strokeWidth={1.4} />
              <SvgText x={bx / 2 + 16} y={y + 4.5} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {`×${minus(v)}`}
              </SvgText>
            </G>
          );
        })}
        <Rect x={bx} y={6} width={bw} height={H - 12} rx={12} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={2} />
        <SvgText x={bx + bw / 2} y={H / 2 + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`sum ≥ ${minus(t)}`}
        </SvgText>
        <Line x1={bx + bw} y1={H / 2} x2={w - 34} y2={H / 2} stroke={c.text} strokeWidth={2} />
        <SvgText x={w - 28} y={H / 2 + 5} fontSize={13} fontWeight="700" fill={c.text}>
          out
        </SvgText>
      </G>
    </Svg>
  );
}

/** Every row of the truth table as a dot at its sum, with the threshold as a wall. */
function Sums({ r, width }: { r: ThreshResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const t = r.gate!.t;
  const sums = r.rows.map((x) => x.sum);
  const lo = Math.min(...sums, t - 1);
  const hi = Math.max(...sums, t);
  const stacks = new Map<number, number[]>();
  for (const x of r.rows) stacks.set(x.sum, [...(stacks.get(x.sum) ?? []), x.row]);
  const tall = Math.max(...[...stacks.values()].map((s) => s.length));
  const pitch = (w - 40) / Math.max(1, hi - lo);
  const R = Math.min(10, pitch * 0.48);
  const gap = 2 * R + 2;
  const base = 24 + tall * gap;
  const X = (v: number) => 20 + (v - lo) * pitch;
  const every = Math.ceil((hi - lo) / 12) || 1;
  const wall = X(t - 0.5);
  return (
    <Svg width={w} height={base + 26}>
      <G>
        <Line x1={6} x2={w - 6} y1={base} y2={base} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={wall} x2={wall} y1={18} y2={base + 6} stroke={c.warning} strokeWidth={2.4} strokeDasharray="6 4" />
        <SvgText x={Math.min(Math.max(wall, 24), w - 24)} y={12} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`T = ${minus(t)}`}
        </SvgText>
        {[...stacks].map(([sum, rows]) =>
          rows.map((row, i) => {
            const on = sum >= t;
            const tone = on ? c.accent : c.textMuted;
            return (
              <G key={row}>
                <Circle cx={X(sum)} cy={base - R - 2 - i * gap} r={R} fill={tone} fillOpacity={on ? 0.22 : 0.06} stroke={tone} strokeWidth={on ? 2 : 1.3} />
                {R >= 7 ? (
                  <SvgText x={X(sum)} y={base - R + 2 - i * gap} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {String(row)}
                  </SvgText>
                ) : null}
              </G>
            );
          }),
        )}
        {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
          .filter((v) => (v - lo) % every === 0)
          .map((v) => (
            <SvgText key={v} x={X(v)} y={base + 18} fontSize={11} textAnchor="middle" fill={c.textMuted}>
              {minus(v)}
            </SvgText>
          ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ mode: e.mode, n: e.n, weights: e.weights, t: e.t, on: e.on });
const START = pickFields(THRESH_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseThreshGate(f.mode, f.n, f.weights, f.t, f.on);
  return v.values ? { r: solveThreshGate(v.values) } : { error: v.error };
};

export default function ThreshGateLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ThreshResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const n = r.input.n;
  const names = THRESH_NAMES.slice(0, n);
  const inputs = (row: number) => row.toString(2).padStart(n, '0');
  const plus = (p: [number, number]) => `${inputs(p[0])} and ${inputs(p[1])}`;
  const totals = r.proof ? names.map((_, i) => Number(inputs(r.proof!.on[0])[i]) + Number(inputs(r.proof!.on[1])[i])) : [];

  return (
    <Screen title="Threshold gate" subtitle="A gate that adds up weighted inputs and fires when the sum is large enough. One can replace several AND and OR gates." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {THRESH_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`tg-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Your own</T>
            <Row wrap gap={space.xs}>
              <Chip label="I have the weights" selected={f.mode === 'gate'} onPress={() => setF({ ...f, mode: 'gate' })} testID="tg-mode-gate" />
              <Chip label="Find weights for a truth table" selected={f.mode === 'find'} onPress={() => setF({ ...f, mode: 'find' })} testID="tg-mode-find" />
            </Row>
            {f.mode === 'gate' ? (
              <Row wrap gap={space.sm}>
                <View style={{ flexBasis: 180, flexGrow: 2 }}>
                  <Input label="Weights of A, B, C, D (2 to 4)" value={f.weights} onChangeText={(t) => setF({ ...f, weights: t })} autoCorrect={false} testID="tg-weights" />
                </View>
                <View style={{ flexBasis: 110, flexGrow: 1 }}>
                  <Input label="Threshold T" value={f.t} onChangeText={(t) => setF({ ...f, t })} autoCorrect={false} testID="tg-t" />
                </View>
              </Row>
            ) : (
              <Row wrap gap={space.sm}>
                <View style={{ flexBasis: 100, flexGrow: 1 }}>
                  <Input label="Inputs (2 to 4)" value={f.n} onChangeText={(t) => setF({ ...f, n: t })} keyboardType="number-pad" testID="tg-n" />
                </View>
                <View style={{ flexBasis: 190, flexGrow: 2 }}>
                  <Input label="Rows with output 1 (A is the high bit)" value={f.on} onChangeText={(t) => setF({ ...f, on: t })} autoCorrect={false} testID="tg-on" />
                </View>
              </Row>
            )}
            {now.error ? (
              <T variant="small" tone="danger" testID="tg-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="tg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} />
            {r.gate ? (
              <>
                <View accessible accessibilityRole="image" accessibilityLabel={`A gate with weights ${r.gate.weights.map(minus).join(', ')} and threshold ${minus(r.gate.t)}.`} style={{ alignItems: 'center' }}>
                  <Gate weights={r.gate.weights} t={r.gate.t} width={width} />
                </View>
                <T variant="smallStrong">Each row of the truth table, placed at its sum</T>
                <View accessible accessibilityRole="image" accessibilityLabel={`Rows ${r.on.join(', ') || 'none'} are at or above the threshold.`} style={{ alignItems: 'center' }}>
                  <Sums r={r} width={width} />
                </View>
                <Row wrap gap={space.sm}>
                  <LegendItem color={c.accent} mark="○" label="output 1" />
                  <LegendItem color={c.textMuted} mark="○" label="output 0" />
                  <LegendItem color={c.warning} mark="¦" label="threshold" />
                </Row>
                <T variant="small" testID="tg-gap">
                  {r.offMax === null ? 'Every row fires.' : r.onMin === null ? `The largest sum is ${minus(r.offMax)}, so no row fires.` : `The largest sum with output 0 is ${minus(r.offMax)} and the smallest with output 1 is ${minus(r.onMin)}. The threshold sits between them.`}
                </T>
              </>
            ) : r.proof ? (
              <>
                <T variant="h3">Why it is impossible</T>
                <T variant="small" testID="tg-proof-1">{`1. The output is 1 for ${names.join('')} = ${plus(r.proof.on)}. Added together, their inputs are ${totals.join(', ')}.`}</T>
                <T variant="small" testID="tg-proof-2">{`2. The output is 0 for ${plus(r.proof.off)}. Their inputs add up to ${totals.join(', ')} too.`}</T>
                <T variant="small">{'3. So for any weights the two pairs have the same total sum. The first pair would need at least 2T and the second pair less than 2T. That cannot be.'}</T>
              </>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Truth table</T>
            <MonoTable label="Truth table with sums" header={['Row', ...names, ...(r.gate ? ['Sum'] : []), 'Out']} rows={r.rows.map((x) => [String(x.row), ...x.bits.map(String), ...(r.gate ? [minus(x.sum)] : []), String(x.out)])} testID="tg-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'out = 1 when w₁x₁ + w₂x₂ + … ≥ T'}
            </T>
            <T variant="small">{'AND of n inputs: all weights 1, T = n. OR: all weights 1, T = 1. NOT: weight −1, T = 0.'}</T>
            <T variant="small">{'A function made by one gate is called linearly separable. Of the 16 functions of two inputs, only XOR and XNOR are not. With three inputs 104 of 256 are, and with four only 1882 of 65 536.'}</T>
            <T variant="small">{'An input that must both help and hurt, depending on the others, always rules out a single gate. A neuron with a step output is a threshold gate whose weights are learned.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 2 to 4 inputs and whole-number weights. The search uses weights from −3 to 3, which is enough for every possible function of up to 4 inputs. Noise and tolerances in real circuits are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="threshgate" />
      </Stack>
    </Screen>
  );
}
