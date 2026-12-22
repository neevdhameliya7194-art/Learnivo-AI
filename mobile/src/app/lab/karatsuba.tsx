import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseKaratsuba, solveKaratsuba, type KaratsubaCall, type KaratsubaResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '1234 × 5678', x: '1234', y: '5678' },
  { label: '12 × 13', x: '12', y: '13' },
  { label: 'Seven digits', x: '3141592', y: '2718281' },
  { label: 'Nothing saved', x: '99', y: '99' },
];
const ROLE: Record<KaratsubaCall['role'], string> = { whole: 'the whole product', high: 'ac of the call above', low: 'bd of the call above', sums: '(a + b)(c + d) of the call above' };

/** One call: both numbers cut in two, the three products, and the shifted sum. */
function SplitView({ k, width }: { k: KaratsubaCall; width: number }) {
  const { c } = useTheme();
  const half = (width - 12) / 2;
  const box = (width - 16) / 3;
  const cell = Math.min(17, (width - 96) / Math.max(1, String(k.product).length));
  const right = width - 6;
  // Digits stand in columns, so a shift is a move to the left.
  const row = (value: number, shift: number, y: number, colour: string, bold = false) =>
    [...String(value)].map((ch, i, all) => (
      <SvgText key={i} x={right - (all.length - 1 - i + shift) * cell - cell / 2} y={y} fontSize={15} fontWeight={bold ? '700' : '400'} fill={colour} textAnchor="middle">
        {ch}
      </SvgText>
    ));
  return (
    <Svg width={width} height={262}>
      {[
        { n: k.x, hi: k.a, lo: k.b, names: ['a', 'b'], x: 0 },
        { n: k.y, hi: k.c, lo: k.d, names: ['c', 'd'], x: half + 12 },
      ].map((p) => (
        <G key={p.names[0]}>
          <SvgText x={p.x + half / 2} y={15} fontSize={15} fontWeight="700" fill={c.text} textAnchor="middle">
            {String(p.n)}
          </SvgText>
          {[p.hi, p.lo].map((v, i) => (
            <G key={i}>
              <Rect x={p.x + (i * half) / 2 + 1} y={24} width={half / 2 - 2} height={42} rx={5} fill={i ? c.secondary : c.accent} fillOpacity={0.18} stroke={i ? c.secondary : c.accent} strokeWidth={1.5} />
              <SvgText x={p.x + (i * half) / 2 + half / 4} y={41} fontSize={15} fontWeight="700" fill={c.text} textAnchor="middle">
                {String(v)}
              </SvgText>
              <SvgText x={p.x + (i * half) / 2 + half / 4} y={58} fontSize={12} fill={c.text} textAnchor="middle">
                {p.names[i]!}
              </SvgText>
            </G>
          ))}
        </G>
      ))}
      {[
        { name: 'ac', v: k.z2, colour: c.accent },
        { name: 'bd', v: k.z0, colour: c.secondary },
        { name: '(a+b)(c+d)', v: k.mixed, colour: c.warning },
      ].map((p, i) => (
        <G key={p.name}>
          <Rect x={i * (box + 8) + 1} y={80} width={box - 2} height={44} rx={5} fill={p.colour} fillOpacity={0.18} stroke={p.colour} strokeWidth={1.5} />
          <SvgText x={i * (box + 8) + box / 2} y={97} fontSize={12} fill={c.text} textAnchor="middle">
            {p.name}
          </SvgText>
          <SvgText x={i * (box + 8) + box / 2} y={115} fontSize={14} fontWeight="700" fill={c.text} textAnchor="middle">
            {String(p.v)}
          </SvgText>
        </G>
      ))}
      <SvgText x={2} y={156} fontSize={12} fill={c.text}>
        ac
      </SvgText>
      {row(k.z2, 2 * k.m, 156, c.text)}
      <SvgText x={2} y={180} fontSize={12} fill={c.text}>
        middle
      </SvgText>
      {row(k.z1, k.m, 180, c.text)}
      <SvgText x={2} y={204} fontSize={12} fill={c.text}>
        bd
      </SvgText>
      {row(k.z0, 0, 204, c.text)}
      <Line x1={0} y1={214} x2={width} y2={214} stroke={c.textMuted} strokeWidth={1.5} />
      <SvgText x={2} y={236} fontSize={12} fontWeight="700" fill={c.text}>
        product
      </SvgText>
      {row(k.product, 0, 236, c.text, true)}
    </Svg>
  );
}

export default function KaratsubaLab() {
  const { c } = useTheme();
  const [f, setF] = useState({ x: EXAMPLES[0]!.x, y: EXAMPLES[0]!.y });
  const [width, setWidth] = useState(320);
  const parsed = parseKaratsuba(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KaratsubaResult>(() => solveKaratsuba(parseKaratsuba(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKaratsuba(parsed.values));
  const r = last;
  const s = useStepper(r.calls.length, JSON.stringify(r.input));
  const k = r.calls[s.index];

  return (
    <Screen title="Karatsuba multiplication" subtitle="Multiply long numbers with three smaller products instead of four." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.x === x.x && f.y === x.y} onPress={() => setF(x)} testID={`ka-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="First number" value={f.x} onChangeText={(v) => setF({ ...f, x: v })} keyboardType="number-pad" testID="ka-x" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Second number" value={f.y} onChangeText={(v) => setF({ ...f, y: v })} keyboardType="number-pad" testID="ka-y" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ka-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ka-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {k ? (
              <>
                <T variant="smallStrong" testID="ka-role">
                  Level {k.depth + 1}: {ROLE[k.role]}
                </T>
                <View
                  onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`${k.x} is split into a ${k.a} and b ${k.b}; ${k.y} into c ${k.c} and d ${k.d}. The shifted sum of ${k.z2}, ${k.z1} and ${k.z0} is ${k.product}.`}
                >
                  <SplitView k={k} width={width} />
                </View>
                <StepControls s={s} note={k.note} />
                <Row wrap gap={space.sm}>
                  <LegendItem color={c.accent} mark="a" label="left halves" />
                  <LegendItem color={c.secondary} mark="b" label="right halves" />
                  <LegendItem color={c.warning} mark="+" label="product of the sums" />
                </Row>
              </>
            ) : (
              <T variant="body">One number is 0, so no multiplication is needed.</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ka-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'ad + bc = (a+b)(c+d) − ac − bd\nT(n) = 3T(n/2) + O(n)\n     = O(n^1.585)'}
            </T>
            <T variant="small">The school method needs ac, ad, bc and bd. Karatsuba gets ad + bc from one product and two subtractions, so each level has 3 calls instead of 4.</T>
            <T variant="small">By the master theorem the exponent is log₂ 3 ≈ 1.585, against 2 for the school method.</T>
            <T variant="caption" tone="faint">
              Additions are not counted here, though they cost time too. That is why real big-number libraries use the school method for short numbers and switch to Karatsuba for longer ones. They split binary words, not decimal digits.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="karatsuba" />
      </Stack>
    </Screen>
  );
}
