import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseFpMul, solveFpMul, type FpMulOperand, type FpMulResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '1.5 × 2.75', a: '1.5', b: '2.75' },
  { label: '0.1 × 3', a: '0.1', b: '3' },
  { label: 'Negative', a: '−6.5', b: '0.375' },
  { label: 'Overflow', a: '3e38', b: '2' },
];

function Bits({ name, o, y, w }: { name: string; o: FpMulOperand; y: number; w: number }) {
  const { c } = useTheme();
  const bits = o.bits.replace(/ /g, '');
  const left = 26;
  const cell = (w - left - 4) / 32;
  return (
    <G>
      <SvgText x={2} y={y + 15} fontSize={13} fontWeight="700" fill={c.text}>
        {name}
      </SvgText>
      {[...bits].map((bit, i) => {
        const field = i === 0 ? c.danger : i < 9 ? c.secondary : c.accent;
        return (
          <G key={i}>
            <Rect x={left + i * cell} y={y} width={cell - 1} height={22} rx={2} fill={field} fillOpacity={bit === '1' ? 0.35 : 0.08} stroke={field} strokeWidth={1} />
            {cell >= 8 ? (
              <SvgText x={left + i * cell + (cell - 1) / 2} y={y + 15} fontSize={Math.min(11, cell - 1)} fontWeight="700" fill={c.text} textAnchor="middle">
                {bit}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </G>
  );
}

function Picture({ r, width }: { r: FpMulResult; width: number }) {
  const w = Math.max(280, Math.min(width, 460));
  return (
    <Svg width={w} height={96}>
      <G>
        <Bits name="A" o={r.a} y={2} w={w} />
        <Bits name="B" o={r.b} y={34} w={w} />
        <Bits name="A×B" o={r.result} y={68} w={w} />
      </G>
    </Svg>
  );
}

export default function FpMulLab() {
  const { c } = useTheme();
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [width, setWidth] = useState(320);
  const parsed = parseFpMul(a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FpMulResult>(() => solveFpMul(parseFpMul(EXAMPLES[0]!.a, EXAMPLES[0]!.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFpMul(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Multiplying floating-point numbers" subtitle="IEEE 754 single precision as the hardware does it: XOR the signs, add the exponents, multiply the significands, normalise and round to nearest even." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`fm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="A" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="fm-a" />
            <Input label="B" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="fm-b" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Bit patterns. A: ${r.a.bits}. B: ${r.b.bits}. Product: ${r.result.bits}.`}>
              <Picture r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="1" label="Sign bit" />
              <LegendItem color={c.secondary} mark="8" label="Exponent field (bias 127)" />
              <LegendItem color={c.accent} mark="23" label="Fraction (hidden 1 not stored); darker boxes are 1s" />
            </Row>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="fm-step-value">
              {`${row.label}: ${row.value}`}
            </T>
            <StepControls s={s} note={`${s.index + 1}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The working</T>
            <MonoTable label="Multiplication steps" header={['Step', 'Value']} rows={r.rows.map((x) => [x.label, x.value])} testID="fm-table" />
            <T variant="small" tone="muted" testID="fm-grs">
              {r.zero || r.overflow ? 'No rounding was needed.' : `Guard ${r.guard}, round ${r.round}, sticky ${r.sticky}: ${r.roundedUp ? 'rounded up' : r.inexact ? 'rounded down' : 'exact'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Multiplying is simpler than adding: no alignment is needed. Signs XOR, exponents add (subtract the bias once, because both fields include it) and significands multiply.'}</T>
            <T variant="small">{'Two significands in [1, 2) give a product in [1, 4), so at most one right shift normalises it. Rounding can still carry out (1.111…1 rounding up) and needs one more shift.'}</T>
            <T variant="small">{'Round to nearest, ties to even: guard 0 truncates; guard 1 with round or sticky 1 rounds up; exactly half way rounds to the even last bit.'}</T>
            <T variant="caption" tone="faint">
              {'Normal numbers as inputs; subnormal results are only reported as underflow, and NaN and infinity inputs are not covered. Other rounding modes (towards zero, ±∞) are not shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fpmul" />
      </Stack>
    </Screen>
  );
}
