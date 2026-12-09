import { useState } from 'react';
import { View } from 'react-native';
import { DIV_METHODS, parseDivision, solveDivision, type DivMethod, type DivResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; dividend: string; divisor: string; bits: string }[] = [
  { label: '13 ÷ 4', dividend: '13', divisor: '4', bits: '' },
  { label: '7 ÷ 3 in 4 bits', dividend: '7', divisor: '3', bits: '4' },
  { label: '11 ÷ 3', dividend: '11', divisor: '3', bits: '' },
  { label: '14 ÷ 15', dividend: '14', divisor: '15', bits: '' },
];

export default function DivisionLab() {
  const [method, setMethod] = useState<DivMethod>('restoring');
  const [dividend, setDividend] = useState(EXAMPLES[0]!.dividend);
  const [divisor, setDivisor] = useState(EXAMPLES[0]!.divisor);
  const [bits, setBits] = useState(EXAMPLES[0]!.bits);
  const parsed = parseDivision(dividend, divisor, bits, method);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DivResult>(() => solveDivision({ dividend: 13, divisor: 4, bits: 4, method: 'restoring' }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDivision(parsed.values));
  const r = last;
  const n = r.input.bits;

  return (
    <Screen title="Division in hardware" subtitle="Restoring and non-restoring division of unsigned binary numbers, with registers A and Q after every step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={dividend === e.dividend && divisor === e.divisor && bits === e.bits}
                  onPress={() => {
                    setDividend(e.dividend);
                    setDivisor(e.divisor);
                    setBits(e.bits);
                  }}
                  testID={`div-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Method</T>
            <Row wrap gap={space.xs}>
              {DIV_METHODS.map((m) => (
                <Chip key={m.id} label={m.name} selected={method === m.id} onPress={() => setMethod(m.id)} testID={`div-method-${m.id}`} />
              ))}
            </Row>
            <Input label="Dividend (goes in Q), 0 to 255" value={dividend} onChangeText={setDividend} keyboardType="number-pad" testID="div-dividend" />
            <Input label="Divisor (M), 1 to 255" value={divisor} onChangeText={setDivisor} keyboardType="number-pad" testID="div-divisor" />
            <Input label="Bits in Q and M (empty = the fewest that fit)" value={bits} onChangeText={setBits} keyboardType="number-pad" testID="div-bits" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="div-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="div-answer" accessibilityLiveRegion="polite">
                {r.answer}
              </T>
              <Badge label={`${n} bits`} />
            </Row>
            <T variant="mono" testID="div-result">
              {r.result}
            </T>
            <T variant="small" tone="muted" testID="div-setup">
              {`M = ${r.m} (A and M have ${n + 1} bits: one extra for the sign). ${n} cycles, one for each bit of Q. ${
                r.input.method === 'restoring'
                  ? `A was restored ${r.restores} time${r.restores === 1 ? '' : 's'}.`
                  : r.restores
                    ? 'A needed one correction at the end.'
                    : 'No correction was needed at the end.'
              }`}
            </T>
            <T variant="small" testID="div-check">
              {r.check}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="mono" tone="muted">
              Registers are shown as A, Q
            </T>
            {r.rows.map((row, i) => (
              <View key={i} testID="div-step">
                <T variant="small" tone={row.cycle ? 'default' : 'muted'}>
                  {row.cycle ? `Cycle ${row.cycle}. ` : ''}
                  {row.action}
                </T>
                <T variant="mono">
                  {row.a} {row.q}
                </T>
              </View>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Restoring: shift A and Q left, subtract M. If A turns negative the subtraction was too much, so put M back and write 0 in Q₀; otherwise write 1.'}</T>
            <T variant="small">{'Non-restoring: never put M back inside the loop. If A was negative before the shift, add M after it instead of subtracting. Only a negative A at the very end is corrected, so each cycle needs just one addition or subtraction.'}</T>
            <T variant="caption" tone="faint">
              {'Unsigned whole numbers up to 8 bits. The leftmost bit of A is its sign in two\'s complement; a left shift can push that bit out for a moment, as it does in the real circuit. Signed division and floating-point division are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="division" />
      </Stack>
    </Screen>
  );
}
