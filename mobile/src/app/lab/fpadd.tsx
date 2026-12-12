import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseFpAdd, showFloat, solveFpAdd, type FpAddResult, type FpUnpacked } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '12.375 + (−3.0625)', a: '12.375', b: '-3.0625' },
  { label: '0.1 + 0.2', a: '0.1', b: '0.2' },
  { label: 'Tie to even', a: '16777216', b: '3' },
  { label: 'Cancellation', a: '1', b: '-0.99999994' },
  { label: 'Overflow', a: '3e38', b: '3e38' },
];

interface FieldColors {
  sign: string;
  exp: string;
  frac: string;
}

/** One 32-bit word drawn as its three fields. */
function Word({ label, w, top, width, colors, textColor }: { label: string; w: FpUnpacked; top: number; width: number; colors: FieldColors; textColor: string }) {
  const [s, e, f] = w.bits.split(' ') as [string, string, string];
  const left = 58;
  const avail = Math.max(200, width - left - 4);
  const signW = avail * 0.08;
  const expW = avail * 0.3;
  const fracW = avail - signW - expW;
  const h = 26;
  const fs = Math.max(7, Math.min(11, fracW / 15));
  const field = (x: number, wd: number, color: string, text: string, key: string) => (
    <G key={key}>
      <Rect x={x} y={top} width={wd - 2} height={h} rx={4} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.5} />
      <SvgText x={x + (wd - 2) / 2} y={top + h / 2 + 4} fontSize={fs} fill={textColor} textAnchor="middle" fontFamily="monospace" fontWeight="bold">
        {text}
      </SvgText>
    </G>
  );
  return (
    <G>
      <SvgText x={0} y={top + h / 2 + 4} fontSize={11} fill={textColor} fontWeight="bold">
        {label}
      </SvgText>
      {field(left, signW, colors.sign, s, 's')}
      {field(left + signW, expW, colors.exp, e, 'e')}
      {field(left + signW + expW, fracW, colors.frac, f.length > 23 ? f.slice(0, 23) : `${f.slice(0, 12)} ${f.slice(12)}`, 'f')}
    </G>
  );
}

function Words({ r, width }: { r: FpAddResult; width: number }) {
  const { c } = useTheme();
  const colors: FieldColors = { sign: c.warning, exp: c.secondary, frac: c.accent };
  const rowH = 34;
  return (
    <Svg width={width} height={rowH * 3 + 4}>
      <Word label="A" w={r.a} top={2} width={width} colors={colors} textColor={c.text} />
      <Word label="B" w={r.b} top={2 + rowH} width={width} colors={colors} textColor={c.text} />
      <Word label="A + B" w={r.result} top={2 + 2 * rowH} width={width} colors={colors} textColor={c.text} />
    </Svg>
  );
}

export default function FpAddLab() {
  const { c } = useTheme();
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [width, setWidth] = useState(320);
  const parsed = parseFpAdd(a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FpAddResult>(() => solveFpAdd(parseFpAdd('12.375', '-3.0625').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFpAdd(parsed.values));
  const r = last;
  const stored = [r.a, r.b].filter((x) => x.inexact);

  return (
    <Screen title="Floating-point addition" subtitle="IEEE 754 single precision the way the hardware adds: align the exponents, add the significands, normalise, then round to nearest even." back>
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
                  testID={`fa-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="First number A" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="fa-a" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Second number B (negative to subtract)" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="fa-b" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {stored.map((x, i) => (
              <T key={i} variant="small" testID="fa-stored">
                {`${x === r.a ? 'A' : 'B'} cannot be stored exactly in binary: it is kept as ${showFloat(x.value)}.`}
              </T>
            ))}
            <T variant="small" testID="fa-grs">
              {`Guard, round and sticky bits: ${r.guard}${r.round}${r.sticky}. ${r.inexact ? `Bits were lost, so the result was ${r.roundedUp ? 'rounded up' : 'rounded down'}.` : 'No bits were lost.'}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The three 32-bit words</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A = ${r.a.bits}, B = ${r.b.bits}, A + B = ${r.result.bits}: sign bit, 8 exponent bits, 23 fraction bits.`}
            >
              <Words r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="▢" label="Sign (1 bit)" />
              <LegendItem color={c.secondary} mark="▢" label="Exponent + 127 (8 bits)" />
              <LegendItem color={c.accent} mark="▢" label="Fraction (23 bits)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <MonoTable label="Significands at each stage; after | come the guard, round and sticky bits" header={['Stage', 'Significand | GRS', 'Exp']} rows={r.rows.map((x) => [x.label, x.sig, x.exp])} testID="fa-table" />
            {r.steps.map((st, i) => (
              <T key={i} variant="small" testID="fa-step">
                {`${i + 1}. ${st}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Value = (−1)^sign × 1.fraction × 2^(exponent − 127). The leading 1 is not stored (the hidden bit).'}</T>
            <T variant="small">{'Shift the number with the SMALLER exponent right; never the larger one, or its top bits would be lost.'}</T>
            <T variant="small">{'Round to nearest even: GRS above 100 rounds up, below 100 truncates, exactly 100 rounds to make the last kept bit 0.'}</T>
            <T variant="caption" tone="faint">
              {'Single precision with normal numbers only: subnormal results are flagged as underflow rather than worked through, and NaN and infinity cannot be typed. The sticky bit is the OR of every bit shifted past the round bit.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fpadd" />
      </Stack>
    </Screen>
  );
}
