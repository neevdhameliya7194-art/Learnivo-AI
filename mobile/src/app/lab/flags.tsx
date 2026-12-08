import { useState } from 'react';
import { FLAG_WIDTHS, parseOperand, solveFlags, type FlagOp, type FlagWidth, type FlagsResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '127 + 1', bits: 8, op: 'add', a: '127', b: '1' },
  { label: '255 + 1', bits: 8, op: 'add', a: '255', b: '1' },
  { label: '5 − 7', bits: 8, op: 'sub', a: '5', b: '7' },
  { label: '−128 − 1', bits: 8, op: 'sub', a: '-128', b: '1' },
  { label: '4-bit 0110 + 0101', bits: 4, op: 'add', a: '0b0110', b: '0b0101' },
] as const;

export default function FlagsLab() {
  const [bits, setBits] = useState<FlagWidth>(8);
  const [op, setOp] = useState<FlagOp>('add');
  const [a, setA] = useState<string>(EXAMPLES[0].a);
  const [b, setB] = useState<string>(EXAMPLES[0].b);
  const pa = parseOperand(a, bits, 'A');
  const pb = parseOperand(b, bits, 'B');
  const error = pa.error ?? pb.error;
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FlagsResult>(() => solveFlags(8, 'add', 127, 1));
  if (pa.value !== undefined && pb.value !== undefined && (pa.value !== last.a || pb.value !== last.b || bits !== last.bits || op !== last.op)) setLast(solveFlags(bits, op, pa.value, pb.value));
  const r = last;

  return (
    <Screen title="Adder flags" subtitle="Binary addition and subtraction with the carry, overflow, zero and negative flags, read as unsigned and as signed numbers." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={bits === e.bits && op === e.op && a === e.a && b === e.b}
                  onPress={() => {
                    setBits(e.bits);
                    setOp(e.op);
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`flags-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Width of the adder</T>
            <Row wrap gap={space.xs}>
              {FLAG_WIDTHS.map((w) => (
                <Chip key={w} label={`${w} bits`} selected={bits === w} onPress={() => setBits(w)} testID={`flags-bits-${w}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="A + B" selected={op === 'add'} onPress={() => setOp('add')} testID="flags-add" />
              <Chip label="A − B" selected={op === 'sub'} onPress={() => setOp('sub')} testID="flags-sub" />
            </Row>
            <Input label="A" value={a} onChangeText={setA} autoCorrect={false} autoCapitalize="none" keyboardType="numbers-and-punctuation" testID="flags-a" />
            <Input label="B" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" keyboardType="numbers-and-punctuation" testID="flags-b" />
            {error ? (
              <T variant="small" tone="danger" testID="flags-error" accessibilityLiveRegion="polite">
                {error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Decimal (100 or −28), binary (0b0110) or hexadecimal (0x7F). A negative decimal number is stored in two’s complement.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="flags-answer" accessibilityLiveRegion="polite">
              Result {r.resultText}: C = {r.c}, V = {r.v}, Z = {r.z}, N = {r.n}
            </T>
            {r.operandLines.map((l, i) => (
              <T key={i} variant="small" testID={`flags-operand-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Column by column</T>
            <MonoTable
              rows={[
                ['Carries', r.carries],
                ['A', r.aText.replace(/ /g, '')],
                [r.op === 'add' ? 'B' : 'NOT B', r.bInText.replace(/ /g, '')],
                ['Result', r.resultText.replace(/ /g, '')],
              ]}
              label={`The carry into every column, with the carry out of the top bit first, above the two numbers being added and the result. Carries ${r.carries.split('').join(' ')}.`}
              testID="flags-table"
            />
            <T variant="caption" tone="muted">
              {'The first carry digit is the carry out of the top bit; the last is the carry-in (1 for subtraction). Each column adds its two bits and the carry above it.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The flags</T>
            {r.flagLines.map((f) => (
              <T key={f.id} variant="small" testID={`flags-flag-${f.id}`}>
                {f.text}
              </T>
            ))}
            <T variant="small" tone={r.unsignedOk ? undefined : 'danger'} testID="flags-unsigned">
              {r.unsignedLine}
            </T>
            <T variant="small" tone={r.signedOk ? undefined : 'danger'} testID="flags-signed">
              {r.signedLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The adder does not know whether its inputs are signed. It always sets both flags: C tells you about the unsigned answer, V about the signed one.'}</T>
            <T variant="small">{'Signed overflow happens only when two numbers of the same sign give a result of the other sign, which is exactly when the carries into and out of the top bit differ.'}</T>
            <T variant="caption" tone="faint">
              {'After a subtraction, C = 1 means no borrow here, as on ARM. On x86 the carry flag is the opposite (CF = 1 means a borrow). Check which convention your course uses.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="flags" />
      </Stack>
    </Screen>
  );
}
