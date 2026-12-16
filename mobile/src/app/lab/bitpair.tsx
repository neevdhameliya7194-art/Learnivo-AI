import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseBitPair, showBitPair, solveBitPair, type BitPairResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '13 × −6', m: '13', q: '-6', bits: '6' },
  { label: 'Alternating bits', m: '-7', q: '85', bits: '8' },
  { label: 'Most negative', m: '-8', q: '-8', bits: '4' },
  { label: 'Run of ones', m: '11', q: '62', bits: '8' },
];

function GroupsPicture({ r, current, width }: { r: BitPairResult; current: number; width: number }) {
  const { c } = useTheme();
  const n = r.input.bits;
  // Bits q(n−1) … q0 and then q₋₁ = 0, drawn left to right.
  const cells = [...r.qBits.split(''), '0'];
  const cellW = Math.max(22, Math.min(40, (width - 8) / cells.length));
  const x0 = 4;
  const top = 40;
  const h = 30;
  const xOfBit = (k: number) => x0 + (n - 1 - k) * cellW; // k = −1 is the extra cell
  return (
    <Svg width={width} height={top + h + 56}>
      {r.rows.map((row) => {
        const left = xOfBit(2 * row.i + 1);
        const right = xOfBit(2 * row.i - 1) + cellW;
        const on = row.i === current;
        const yb = row.i % 2 ? top - 22 : top - 10;
        return (
          <G key={row.i}>
            <Path d={`M ${left + 3} ${yb + 8} V ${yb} H ${right - 3} V ${yb + 8}`} stroke={on ? c.accent : c.textMuted} strokeWidth={on ? 3 : 1.2} fill="none" />
            <SvgText x={(left + right) / 2} y={top + h + 22} fontSize={13} fill={c.text} textAnchor="middle" fontWeight={on ? 'bold' : 'normal'}>
              {showBitPair(row.digit)}
            </SvgText>
          </G>
        );
      })}
      {cells.map((b, j) => {
        const k = n - 1 - j;
        const inCur = k <= 2 * current + 1 && k >= 2 * current - 1;
        return (
          <G key={j}>
            <Rect x={x0 + j * cellW + 1} y={top} width={cellW - 2} height={h} rx={4} fill={inCur ? c.accent : k < 0 ? c.secondary : c.card} fillOpacity={inCur ? 0.3 : k < 0 ? 0.15 : 1} stroke={c.border} />
            <SvgText x={x0 + j * cellW + cellW / 2} y={top + h / 2 + 5} fontSize={13} fill={c.text} textAnchor="middle" fontWeight="bold">
              {b}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={x0} y={top + h + 46} fontSize={11} fill={c.text}>
        {'digits under their groups; the last cell is q₋₁ = 0'}
      </SvgText>
    </Svg>
  );
}

export default function BitPairLab() {
  const { c } = useTheme();
  const [m, setM] = useState(EXAMPLES[0]!.m);
  const [q, setQ] = useState(EXAMPLES[0]!.q);
  const [bits, setBits] = useState(EXAMPLES[0]!.bits);
  const [width, setWidth] = useState(300);
  const parsed = parseBitPair(m, q, bits);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BitPairResult>(() => solveBitPair(parseBitPair(EXAMPLES[0]!.m, EXAMPLES[0]!.q, EXAMPLES[0]!.bits).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBitPair(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const w = 2 * r.input.bits;

  return (
    <Screen title="Bit-pair recoding" subtitle="Radix-4 Booth multiplication: recode the multiplier two bits at a time into digits from −2 to 2." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={m === e.m && q === e.q && bits === e.bits}
                  onPress={() => {
                    setM(e.m);
                    setQ(e.q);
                    setBits(e.bits);
                  }}
                  testID={`bp-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Multiplicand M" value={m} onChangeText={setM} keyboardType="numbers-and-punctuation" testID="bp-m" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Multiplier Q" value={q} onChangeText={setQ} keyboardType="numbers-and-punctuation" testID="bp-q" />
              </View>
            </Row>
            <Input label="Bits (even, 4 to 16)" value={bits} onChangeText={setBits} keyboardType="number-pad" testID="bp-bits" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="bp-bitsline">
              {`M = ${r.mBits}   Q = ${r.qBits}   product = ${r.productBits}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Overlapping groups of three bits</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Multiplier ${r.qBits} with q₋₁ = 0. Group ${row.i}: ${row.group}, digit ${showBitPair(row.digit)}.`}
            >
              <GroupsPicture r={r} current={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▢" label="the group being recoded" />
              <LegendItem color={c.secondary} mark="0" label="q₋₁, always 0" />
            </Row>
            <StepControls s={s} note={`Digit ${row.i}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Partial products, sign-extended to {String(w)} bits</T>
            <MonoTable
              label="Each partial product and the sum"
              header={['i', 'bits', 'digit', 'add', `${w}-bit pattern`, 'value']}
              rows={[...r.rows.map((x) => [String(x.i), x.group, showBitPair(x.digit), x.action, x.binary, showBitPair(x.value)]), ['', '', '', 'sum', r.productBits, showBitPair(r.product)]]}
              divider={r.rows.length}
              testID="bp-table"
            />
            <T variant="small" testID="bp-booth2">
              {`Radix-2 Booth digits (most significant first): ${[...r.booth2].reverse().map(showBitPair).join(' ')}, ${r.nonzeroBooth2} nonzero.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Groups (q₂ᵢ₊₁, q₂ᵢ, q₂ᵢ₋₁) from the right with q₋₁ = 0; digit = −2·q₂ᵢ₊₁ + q₂ᵢ + q₂ᵢ₋₁:\n000, 111 → 0   001, 010 → +1   011 → +2   100 → −2   101, 110 → −1'}</T>
            <T variant="small">{'An n-bit multiplier gives n/2 digits, so at most n/2 partial products, against up to n for radix-2 Booth. ±2M is just M shifted one place; −M is the two’s complement of M.'}</T>
            <T variant="caption" tone="faint">
              {'Signed two’s complement operands of 4 to 16 bits (an even number). Each partial product is sign-extended to 2n bits and the sum is kept to 2n bits, as in hardware.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bitpair" />
      </Stack>
    </Screen>
  );
}
