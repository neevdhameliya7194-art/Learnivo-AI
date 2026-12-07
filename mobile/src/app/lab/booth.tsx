import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { booth, boothBits, checkBooth, COA_LIMITS, type BoothResult } from '@learnivo/shared';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

const EXAMPLES = [
  { label: '7 × −3', m: '7', q: '-3' },
  { label: '−5 × 6', m: '-5', q: '6' },
  { label: '−9 × −13', m: '-9', q: '-13' },
  { label: '3 × 7', m: '3', q: '7' },
] as const;

// Typed minus signs come in three shapes; a bare "-" or "" is not a number yet.
const int = (text: string): number | null => {
  const t = text.trim().replace(/[−–]/g, '-');
  return /^[+-]?\d+$/.test(t) ? Number(t) : null;
};

interface Answer {
  m: number;
  q: number;
  r: BoothResult;
}

export default function BoothLab() {
  const [mText, setMText] = useState('7');
  const [qText, setQText] = useState('-3');
  const [bitsText, setBitsText] = useState('');
  const m = int(mText);
  const q = int(qText);
  const auto = bitsText.trim() === '';
  const bits = m === null || q === null ? null : auto ? boothBits(m, q) : int(bitsText);
  const numberError = (text: string, v: number | null) => (v === null ? (text.trim() ? 'Type a whole number, such as 7 or -3.' : 'Type a number.') : null);
  const bitsError = m === null || q === null ? null : bits === null ? `Type the number of bits, from ${COA_LIMITS.minBits} to ${COA_LIMITS.maxBits}, or leave it empty.` : checkBooth(m, q, bits);
  const fresh = useMemo<Answer | null>(() => (m !== null && q !== null && bits !== null && !checkBooth(m, q, bits) ? { m, q, r: booth(m, q, bits) } : null), [m, q, bits]);
  // The last valid working stays on screen while a mistake is being corrected.
  const [a, setA] = useState<Answer>(() => ({ m: 7, q: -3, r: booth(7, -3, 4) }));
  if (fresh && (fresh.m !== a.m || fresh.q !== a.q || fresh.r.bits !== a.r.bits)) setA(fresh);
  const { r } = a;
  const show = (v: number) => String(v).replace('-', '−');

  return (
    <Screen title="Booth's multiplication" subtitle="Signed multiplication in two's complement, register by register." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mText === e.m && qText === e.q && auto}
                  onPress={() => {
                    setMText(e.m);
                    setQText(e.q);
                    setBitsText('');
                  }}
                  testID={`booth-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Multiplicand (M)" value={mText} onChangeText={setMText} keyboardType="numbers-and-punctuation" autoCorrect={false} error={numberError(mText, m)} testID="booth-m" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Multiplier (Q)" value={qText} onChangeText={setQText} keyboardType="numbers-and-punctuation" autoCorrect={false} error={numberError(qText, q)} testID="booth-q" />
              </View>
            </Row>
            <Input label="Bits in each register (empty = the fewest that fit)" value={bitsText} onChangeText={setBitsText} keyboardType="number-pad" error={bitsError} testID="booth-bits" />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="booth-answer" accessibilityLiveRegion="polite">
                {show(a.m)} × {show(a.q)} = {show(r.product)}
              </T>
              <Badge label={`${r.bits} bits`} />
            </Row>
            <T variant="mono" testID="booth-product">
              AQ = {r.productBits}
            </T>
            <T variant="small" tone="muted" testID="booth-setup">
              M = {r.m}, −M = {r.minusM} (two&apos;s complement of M), Q = {r.q}. {r.bits} cycles: {r.adds} addition{r.adds === 1 ? '' : 's'}, {r.subtracts} subtraction{r.subtracts === 1 ? '' : 's'}, {r.bits} shifts.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="mono" tone="muted">
              Registers are shown as A, Q, Q₋₁
            </T>
            {r.rows.map((row, i) => (
              <View key={i} testID="booth-step">
                <T variant="small" tone={row[0] ? 'default' : 'muted'}>
                  {row[0] ? `Cycle ${row[0]}. ` : ''}
                  {row[1]}
                </T>
                <T variant="mono">
                  {row[2]} {row[3]} {row[4]}
                </T>
              </View>
            ))}
            <T variant="bodyStrong" testID="booth-result">
              After {r.bits} cycles the product is in A and Q together: {r.productBits} = {show(r.product)}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">The rule in each cycle</T>
            <T variant="small">Look at Q₀ (the last bit of Q) and Q₋₁.</T>
            <T variant="small">10: subtract, A = A − M. 01: add, A = A + M. 00 or 11: do nothing.</T>
            <T variant="small">Then shift A, Q and Q₋₁ one place right together, keeping the sign bit of A (arithmetic shift).</T>
            <T variant="caption" tone="faint">
              Carries out of A are dropped. The most negative value (such as −8 in 4 bits) cannot be the multiplicand, because +8 does not fit; use one more bit.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="booth" />
      </Stack>
    </Screen>
  );
}
