import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseMagComp, solveMagComp, type MagCompResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '1011 vs 1001', a: '1011', b: '1001', signed: false },
  { label: 'Equal', a: '0101', b: '0101', signed: false },
  { label: 'Signed: −5 vs 6', a: '1011', b: '0110', signed: true },
  { label: '8 bits, two chips', a: '10110010', b: '10110111', signed: false },
];

const subscript = (i: number) =>
  String(i)
    .split('')
    .map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])
    .join('');

function Output({ label, value, testID }: { label: string; value: number; testID: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', padding: space.sm, borderRadius: radius.md, backgroundColor: c.cardAlt, borderWidth: value ? 2 : 1, borderColor: value ? c.accent : c.border }}>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="h2" testID={testID}>
        {String(value)}
      </T>
    </View>
  );
}

/** A, B and xᵢ in columns, most significant bit on the left; agreeing bits above the decider are shaded and the decider is outlined. */
function Bits({ r, width }: { r: MagCompResult; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  const left = 30;
  const cell = Math.min(40, (width - left - 4) / n);
  const rowH = 30;
  const top = 18;
  const height = top + 3 * rowH + 8;
  const rows: { label: string; bit: (i: number) => string }[] = [
    { label: 'A', bit: (i) => r.input.a[n - 1 - i]! },
    { label: 'B', bit: (i) => r.input.b[n - 1 - i]! },
    { label: 'x', bit: (i) => String(r.x[i]) },
  ];
  return (
    <Svg width={width} height={height}>
      <G>
        {Array.from({ length: n }, (_, k) => {
          const i = n - 1 - k;
          const xPos = left + k * cell;
          const above = r.decider < 0 || i > r.decider;
          return (
            <G key={i}>
              <SvgText x={xPos + cell / 2} y={top - 6} fontSize={cell < 22 ? 9 : 11} fill={c.text} textAnchor="middle">
                {String(i)}
              </SvgText>
              {above ? <Rect x={xPos + 1} y={top} width={cell - 2} height={3 * rowH} fill={c.success} fillOpacity={0.18} rx={4} /> : null}
              {i === r.decider ? <Rect x={xPos + 1} y={top} width={cell - 2} height={3 * rowH} fill={c.danger} fillOpacity={0.15} stroke={c.danger} strokeWidth={2} rx={4} /> : null}
              {rows.map((row, j) => (
                <SvgText key={row.label} x={xPos + cell / 2} y={top + j * rowH + 20} fontSize={cell < 22 ? 12 : 15} fill={c.text} textAnchor="middle" fontWeight={j === 2 ? 'normal' : 'bold'} fontFamily="monospace">
                  {row.bit(i)}
                </SvgText>
              ))}
            </G>
          );
        })}
        {rows.map((row, j) => (
          <SvgText key={row.label} x={left - 8} y={top + j * rowH + 20} fontSize={13} fill={c.text} textAnchor="end" fontWeight="bold">
            {row.label}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function MagCompLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [signed, setSigned] = useState(e0.signed);
  const [width, setWidth] = useState(320);
  const parsed = parseMagComp(a, b, signed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MagCompResult>(() => solveMagComp(parseMagComp(e0.a, e0.b, e0.signed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMagComp(parsed.values));
  const r = last;

  return (
    <Screen title="Magnitude comparator" subtitle="Compare two binary numbers with gates: equality signals, the A > B and A < B sums, signed numbers and 4-bit chips in cascade." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && signed === e.signed}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setSigned(e.signed);
                  }}
                  testID={`mc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Unsigned" selected={!signed} onPress={() => setSigned(false)} testID="mc-unsigned" />
              <Chip label="Two’s complement" selected={signed} onPress={() => setSigned(true)} testID="mc-signed" />
            </Row>
            <Input label="A in binary (up to 16 bits)" value={a} onChangeText={setA} keyboardType="number-pad" autoCorrect={false} testID="mc-a" />
            <Input label="B in binary (the same number of bits)" value={b} onChangeText={setB} keyboardType="number-pad" autoCorrect={false} testID="mc-b" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row gap={space.sm}>
              <Output label="A > B" value={r.g} testID="mc-g" />
              <Output label="A = B" value={r.e} testID="mc-e" />
              <Output label="A < B" value={r.l} testID="mc-l" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Bit by bit</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A = ${r.input.a}, B = ${r.input.b}. Equality signals from bit ${r.n - 1} down to 0: ${r.x.slice().reverse().join(' ')}. ${r.decider < 0 ? 'No bit differs.' : `Bit ${r.decider} decides.`}`}
            >
              <Bits r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.success} mark="■" label="Bits that agree above the decider" />
              <LegendItem color={c.danger} mark="□" label="Deciding bit" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The two sums</T>
            <MonoTable label="Terms of A > B" header={['A > B term', 'Value']} rows={r.greater.map((t) => [t.text, String(t.value)])} testID="mc-greater" />
            <MonoTable label="Terms of A < B" header={['A < B term', 'Value']} rows={r.less.map((t) => [t.text, String(t.value)])} testID="mc-less" />
            <T variant="small" testID="mc-equal">{`A = B = ${Array.from({ length: r.n }, (_, k) => `x${subscript(r.n - 1 - k)}`).join('')} = ${r.e}.`}</T>
          </Stack>
        </Card>

        {r.stages.length ? (
          <Card>
            <Stack gap={space.xs}>
              <T variant="h3">4-bit chips in cascade</T>
              {r.stages.map((s, i) => (
                <T key={s.lo} variant="small" testID={`mc-stage-${i}`}>
                  {`Chip ${i + 1}: ${s.note} Out: (${s.g}, ${s.e}, ${s.l}).`}
                </T>
              ))}
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'xᵢ = AᵢBᵢ + Aᵢ′Bᵢ′ (an XNOR) is 1 when bit i agrees. A = B needs every xᵢ = 1.'}</T>
            <T variant="small">{'A > B = A₃B₃′ + x₃A₂B₂′ + x₃x₂A₁B₁′ + x₃x₂x₁A₀B₀′ for 4 bits: the first bit from the left where they differ decides, so at most one term is 1.'}</T>
            <T variant="small">{'For two’s complement the sign bit counts the other way: in the top term A > B becomes Aₙ₋₁′Bₙ₋₁. A 7485-style chip has cascade inputs so that chips for the low bits feed the chip for the high bits.'}</T>
            <T variant="caption" tone="faint">
              {'Logic levels only: no gate delays. The cascade shown starts with inputs (A>B, A=B, A<B) = (0, 1, 0) on the lowest chip, as data sheets recommend.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="magcomp" />
      </Stack>
    </Screen>
  );
}
