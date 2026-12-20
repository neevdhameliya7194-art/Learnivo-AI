import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseFastAdd, solveFastAdd, type FastAddResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '16 bits, 4-bit blocks', n: '16', k: '4', a: '0b1010110011110000', b: '0b0101001100001111' },
  { label: '16 bits, 3-bit blocks', n: '16', k: '3', a: '1', b: '65535' },
  { label: '8 bits, 2-bit blocks', n: '8', k: '2', a: '200', b: '100' },
  { label: '32 bits', n: '32', k: '4', a: '123456789', b: '987654321' },
];

const bin = (x: number, n: number) => x.toString(2).padStart(n, '0');

/** Worst-case delay against block size for both schemes, with ripple carry as a flat line. */
function Sweep({ r, width }: { r: FastAddResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 520));
  const h = 220;
  const left = 34;
  const right = 12;
  const top = 12;
  const bottom = 34;
  const n = r.input.n;
  const max = r.ripple.total + 2;
  const min = 0;
  const x = (k: number) => left + ((k - 1) / Math.max(1, n - 1)) * (w - left - right);
  const y = (t: number) => top + (1 - (t - min) / (max - min)) * (h - top - bottom);
  const yTicks = Array.from({ length: 5 }, (_, i) => Math.round((max * i) / 4));
  const step = n <= 8 ? 1 : n <= 16 ? 3 : 5;
  const xTicks = Array.from({ length: n }, (_, i) => i + 1).filter((k) => k === 1 || k % step === 0 || k === n);
  const k = r.input.k;
  return (
    <Svg width={w} height={h} accessibilityLabel={`Worst-case delay against block size for ${n} bits. Ripple carry ${r.ripple.total} gate delays. Carry-skip is fastest at block size ${r.bestSkip.k}, ${r.bestSkip.t} gate delays; carry-select at ${r.bestSelect.k}, ${r.bestSelect.t}. Your block size ${k}: skip ${r.skip.total}, select ${r.select.total}.`}>
      <G>
        {yTicks.map((t) => (
          <G key={`y${t}`}>
            <Line x1={left} y1={y(t)} x2={w - right} y2={y(t)} stroke={c.textFaint} strokeWidth={0.5} />
            <SvgText x={left - 4} y={y(t) + 4} fontSize={10} fill={c.textMuted} textAnchor="end">
              {String(t)}
            </SvgText>
          </G>
        ))}
        {xTicks.map((t) => (
          <SvgText key={`x${t}`} x={x(t)} y={h - bottom + 14} fontSize={10} fill={c.textMuted} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
        <SvgText x={(left + w - right) / 2} y={h - 4} fontSize={11} fill={c.text} textAnchor="middle">
          {'Block size k (bits)'}
        </SvgText>
        <Line x1={x(k)} y1={top} x2={x(k)} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
        <Line x1={left} y1={y(r.ripple.total)} x2={w - right} y2={y(r.ripple.total)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="6 4" />
        <Polyline points={r.sweep.map((s) => `${x(s.k)},${y(s.skip)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Polyline points={r.sweep.map((s) => `${x(s.k)},${y(s.select)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.5} />
        <Circle cx={x(k)} cy={y(r.skip.total)} r={5} fill={c.accent} />
        <Circle cx={x(k)} cy={y(r.select.total)} r={5} fill={c.secondary} />
      </G>
    </Svg>
  );
}

const solve = (n: string, k: string, a: string, b: string) => {
  const p = parseFastAdd(n, k, a, b);
  return p.values ? { r: solveFastAdd(p.values) } : { error: p.error };
};

export default function FastAdderLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [k, setK] = useState(e0.k);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [width, setWidth] = useState(320);
  const now = solve(n, k, a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FastAddResult>(() => solve(e0.n, e0.k, e0.a, e0.b).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const N = r.input.n;
  const skips = r.blocks.filter((x) => x.propagate).map((x) => x.index);

  return (
    <Screen title="Carry-skip and carry-select adders" subtitle="Split an n-bit adder into blocks: let a carry jump over a block that only propagates, or add both ways in advance and pick. Compare worst-case gate delays with ripple carry." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && k === e.k && a === e.a && b === e.b}
                  onPress={() => {
                    setN(e.n);
                    setK(e.k);
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`fa-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Bits n (2 to 32)" value={n} onChangeText={setN} keyboardType="number-pad" testID="fa-n" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Block size k" value={k} onChangeText={setK} keyboardType="number-pad" testID="fa-k" />
              </View>
            </Row>
            <Input label="A (decimal, or binary starting 0b)" value={a} onChangeText={setA} autoCorrect={false} autoCapitalize="none" testID="fa-a" />
            <Input label="B (decimal, or binary starting 0b)" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" testID="fa-b" />
            {now.error ? (
              <T variant="small" tone="danger" testID="fa-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="fa-sum">
              {`${r.input.a} + ${r.input.b} = ${r.sum}${r.carryOut ? ` with carry-out 1 (the full total is ${r.input.a + r.input.b})` : ' with carry-out 0'}. ${skips.length ? `Block${skips.length === 1 ? '' : 's'} ${skips.join(', ')} only propagate${skips.length === 1 ? 's' : ''} (P = 1), so a carry-in would skip ${skips.length === 1 ? 'it' : 'them'}.` : 'No block has P = 1 for these numbers, so no carry skips.'}`}
            </T>
            <T variant="small" testID="fa-last">
              {`Last output ready: ripple ${r.ripple.last} at ${r.ripple.total}Δ, carry-skip ${r.skip.last} at ${r.skip.total}Δ, carry-select ${r.select.last} at ${r.select.total}Δ.`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Sweep r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Carry-skip" />
              <LegendItem color={c.secondary} mark="—" label="Carry-select" />
              <LegendItem color={c.danger} mark="- -" label={`Ripple carry (${r.ripple.total}Δ)`} />
              <LegendItem color={c.textMuted} mark="┆" label={`Your block size, ${r.input.k}`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Block by block</T>
            <MonoTable
              label="Each block's bits, whether it only propagates for these numbers, its real carry in and out, and when its carry-out is ready in each design"
              header={['Block', 'Bits', 'P', 'Cin', 'Cout', 'Skip t', 'Select t']}
              rows={r.blocks.map((x) => [String(x.index), `${x.hi}…${x.lo}`, x.propagate ? '1' : '0', String(x.carryIn), String(x.carryOut), `${x.skipOutTime}Δ`, `${x.selectOutTime}Δ`])}
              testID="fa-blocks"
            />
            <MonoTable label="The two numbers, the carries into each bit and the sum, most significant bit first" header={['', 'Bits']} rows={[['A', bin(r.input.a, N)], ['B', bin(r.input.b, N)], ['Carry', r.carries.slice(0, N).reverse().join('')], ['Sum', bin(r.sum, N)]]} testID="fa-bits" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Ripple carry passes the carry through every bit: about 2n gate delays. Carry-skip computes each block’s propagate P (all p_i = 1); when P = 1 the block’s carry-in goes straight to its carry-out through one AND-OR. Worst case: ripple out of the first block, skip the middle blocks, ripple inside the last: 4k + 2·(n/k) − 4 here, best near k = √(n/2).'}</T>
            <T variant="small">{'Carry-select adds each block twice in parallel, with carry-in 0 and 1, and a multiplexer picks when the real carry arrives: 2k + 2·(n/k) − 1 here, best near k = √n, at the cost of almost twice the adder hardware. Unequal (growing) block sizes do better still.'}</T>
            <T variant="caption" tone="faint">
              {'Model: unit delays (p and g at 1Δ, 2Δ per ripple stage, 1Δ per sum, P at 2Δ, 2Δ per skip or multiplexer), worst case for any numbers. Static timing tools would also report the ripple through a block with P = 1, a false path the skip makes impossible. Real gates differ in delay, fan-out and wiring.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fastadd" />
      </Stack>
    </Screen>
  );
}
