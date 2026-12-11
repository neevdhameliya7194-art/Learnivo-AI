import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { claBits, parseCla, solveCla, type ClaResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; a: string; b: string; cin: 0 | 1 }[] = [
  { label: '1011 + 0110', a: '1011', b: '0110', cin: 0 },
  { label: 'Carry-in ripples through', a: '1111', b: '0000', cin: 1 },
  { label: '8-bit', a: '1001 1101', b: '0110 0111', cin: 0 },
  { label: '16-bit worst case', a: '1111 1111 1111 1111', b: '0000 0000 0000 0001', cin: 0 },
];

const ROWS = ['A', 'B', 'P', 'G', 'C', 'S'] as const;

/** Bits as columns (most significant on the left), signals as rows; the chosen carry's chain is outlined. */
function BitGrid({ r, carry, width }: { r: ClaResult; carry: number; width: number }) {
  const { c } = useTheme();
  const label = 26;
  const col = Math.min(40, (width - label - 4) / r.n);
  const rowH = 26;
  const top = 18;
  const x = (i: number) => label + (r.n - 1 - i) * col;
  const ch = r.carries[carry - 1]!;
  // The generating bit's G, the propagating bits' P and the carry itself.
  const lit = (row: (typeof ROWS)[number], i: number) => {
    if (ch.value === 0) return row === 'C' && i === carry;
    const lo = ch.from === -1 ? 0 : ch.from! + 1;
    if (row === 'G') return i === ch.from;
    if (row === 'P') return i >= lo && i <= carry - 1;
    if (row === 'C') return (ch.from === -1 && i === 0) || i === carry;
    return false;
  };
  const value = (row: (typeof ROWS)[number], i: number): number => {
    const b = r.bits[i]!;
    return { A: b.a, B: b.b, P: b.p, G: b.g, C: b.c, S: b.s }[row];
  };
  return (
    <Svg width={width} height={top + ROWS.length * rowH + 2}>
      {Array.from({ length: r.n }, (_, i) => (
        <SvgText key={`h${i}`} x={x(i) + col / 2} y={12} fontSize={10} textAnchor="middle" fill={c.text}>
          {String(i)}
        </SvgText>
      ))}
      {ROWS.map((row, k) => (
        <G key={row}>
          <SvgText x={4} y={top + k * rowH + rowH / 2 + 4} fontSize={12} fontWeight="700" fill={c.text}>
            {row}
          </SvgText>
          {Array.from({ length: r.n }, (_, i) => {
            const v = value(row, i);
            const on = lit(row, i);
            return (
              <G key={i}>
                <Rect x={x(i) + 1} y={top + k * rowH + 1} width={col - 2} height={rowH - 2} rx={4} fill={c.accent} fillOpacity={v ? 0.3 : 0.05} stroke={on ? c.secondary : c.border} strokeWidth={on ? 2.5 : 1} />
                <SvgText x={x(i) + col / 2} y={top + k * rowH + rowH / 2 + 4} fontSize={12} fontWeight={v ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {String(v)}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

/** When the carry-out is ready in each design, as bars on one scale. */
function Timing({ r, width }: { r: ClaResult; width: number }) {
  const { c } = useTheme();
  const shown = r.schemes.filter((s) => s.id !== 'block' || r.n > 4);
  const max = Math.max(...shown.map((s) => s.carryOut));
  const left = 8;
  const barW = width - left - 48;
  return (
    <Svg width={width} height={shown.length * 42 + 4}>
      {shown.map((s, k) => {
        const w = Math.max(4, (barW * s.carryOut) / max);
        return (
          <G key={s.id}>
            <SvgText x={left} y={k * 42 + 13} fontSize={11} fill={c.text}>
              {s.name}
            </SvgText>
            <Rect x={left} y={k * 42 + 18} width={w} height={16} rx={4} fill={s.id === 'ripple' ? c.secondary : c.accent} fillOpacity={0.35} stroke={s.id === 'ripple' ? c.secondary : c.accent} strokeWidth={1.5} />
            <SvgText x={left + w + 6} y={k * 42 + 31} fontSize={12} fontWeight="700" fill={c.text}>
              {`${s.carryOut}Δ`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ClaLab() {
  const { c } = useTheme();
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [cin, setCin] = useState<0 | 1>(0);
  const [width, setWidth] = useState(320);
  const [timeWidth, setTimeWidth] = useState(320);
  const parsed = parseCla(a, b, cin);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ClaResult>(() => solveCla(parseCla(EXAMPLES[0]!.a, EXAMPLES[0]!.b, 0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCla(parsed.values));
  const r = last;
  const s = useStepper(r.n, JSON.stringify(r.input));
  const ch = r.carries[s.index]!;

  return (
    <Screen title="Carry-lookahead adder" subtitle="Propagate and generate signals give every carry at once instead of waiting for it to ripple bit by bit." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && cin === e.cin}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setCin(e.cin);
                  }}
                  testID={`cla-example-${i}`}
                />
              ))}
            </Row>
            <Input label="A (binary, up to 16 bits)" value={a} onChangeText={setA} autoCorrect={false} autoCapitalize="none" keyboardType="number-pad" testID="cla-a" />
            <Input label="B (binary, up to 16 bits)" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" keyboardType="number-pad" testID="cla-b" />
            <T variant="smallStrong">Carry-in C0</T>
            <Row wrap gap={space.xs}>
              <Chip label="C0 = 0" selected={cin === 0} onPress={() => setCin(0)} testID="cla-cin-0" />
              <Chip label="C0 = 1" selected={cin === 1} onPress={() => setCin(1)} testID="cla-cin-1" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cla-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'A shorter number is padded with 0s on the left. Spaces between groups of bits are ignored.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cla-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Bit by bit</T>
            <T variant="small" tone="muted">
              {'Pi = Ai XOR Bi (bit i passes a carry on), Gi = Ai AND Bi (bit i makes a carry by itself), C is the carry into the bit and Si = Pi XOR Ci. Bit 0 is on the right.'}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A ${claBits(r.input.a)}, B ${claBits(r.input.b)}, P ${r.bits.map((x) => x.p).reverse().join('')}, G ${r.bits.map((x) => x.g).reverse().join('')}, sum ${claBits(r.sum)}. ${ch.why}`}
            >
              <BitGrid r={r} carry={ch.i} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Signal is 1" />
              <LegendItem color={c.secondary} mark="□" label={`What makes C${ch.i}`} />
            </Row>
            <T variant="smallStrong" testID="cla-formula">
              {ch.formula}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="cla-numbers">
              {ch.numbers}
            </T>
            <StepControls s={s} note={`C${ch.i}${ch.i === r.n ? ' (carry-out)' : ''} = ${ch.value}. ${ch.why}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every signal</T>
            <MonoTable label="Propagate, generate, carry and sum for every bit" header={['Bit', 'A', 'B', 'P', 'G', 'C', 'S']} rows={r.bits.map((x) => [String(x.i), String(x.a), String(x.b), String(x.p), String(x.g), String(x.c), String(x.s)])} testID="cla-table" />
            <T variant="smallStrong">Groups of four bits</T>
            {r.groups.map((g, i) => (
              <T key={g.lo} variant="small" testID={`cla-group-${i}`}>
                {g.line}
              </T>
            ))}
            <T variant="caption" tone="muted">
              {'A group’s carry out is G* + P*·(carry into the group), so a second level of lookahead can treat each group like one bit.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">When is the answer ready?</T>
            <View onLayout={(e) => setTimeWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Carry-out ready after: ${r.schemes.filter((x) => x.id !== 'block' || r.n > 4).map((x) => `${x.name} ${x.carryOut} gate delays`).join(', ')}.`}>
              <Timing r={r} width={timeWidth} />
            </View>
            {r.schemes
              .filter((x) => x.id !== 'block' || r.n > 4)
              .map((x) => (
                <T key={x.id} variant="small" testID={`cla-time-${x.id}`}>
                  {`${x.name}: carry-out after ${x.carryOut}Δ, every sum bit after ${x.lastSum}Δ.`}
                </T>
              ))}
            <T variant="caption" tone="faint">
              {'Model: every AND, OR and XOR gate takes one gate delay Δ whatever its number of inputs. A ripple full adder makes its carry with a two-level AND–OR circuit (2Δ a stage). Lookahead: P and G at 1Δ, carries 2Δ later, sums 1Δ after their carry.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'C(i+1) = Gi + Pi·Ci\nC2 = G1 + P1·G0 + P1·P0·C0'}
            </T>
            <T variant="small">{'Expanding the carry equation removes the wait: every carry becomes a two-level AND–OR of P, G and C0, so all carries are ready after 3Δ however wide the adder is.'}</T>
            <T variant="small">{'The price is gates with many inputs: C16 needs a 17-input OR and AND gates with up to 17 inputs. Real adders use 4-bit blocks with a second level of lookahead on the group P* and G*.'}</T>
            <T variant="caption" tone="faint">
              {'Gate delays here follow one common textbook model; real gates slow down with fan-in and wire length, and some books define Pi = Ai + Bi (OR), which gives the same carries. A second lookahead level is described but not timed in this lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cla" />
      </Stack>
    </Screen>
  );
}
