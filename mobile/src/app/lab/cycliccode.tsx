import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseCyclicCode, solveCyclicCode, type CyclicCodeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { n: string; g: string; msg: string; recv: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Textbook (7, 4), x³ + x + 1', f: { n: '7', g: '1011', msg: '1001', recv: '' } },
  { label: 'One error, corrected', f: { n: '7', g: '1011', msg: '1001', recv: '1011110' } },
  { label: 'Two errors, miscorrected', f: { n: '7', g: '1011', msg: '1001', recv: '0101110' } },
  { label: '(7, 3), d_min 4: two errors detected', f: { n: '7', g: '11101', msg: '101', recv: '0110011' } },
  { label: '(15, 11), x⁴ + x + 1', f: { n: '15', g: '10011', msg: '10110011101', recv: '' } },
];

/** One row of bit boxes. kind picks the tint of each box. */
function BitRow({ bits, y, x0, cell, label, kinds }: { bits: string; y: number; x0: number; cell: number; label: string; kinds: ('msg' | 'parity' | 'error' | 'fixed' | 'plain')[] }) {
  const { c } = useTheme();
  const tint = { msg: c.accent, parity: c.secondary, error: c.danger, fixed: c.warning, plain: c.textMuted };
  return (
    <G>
      <SvgText x={x0 - 6} y={y + cell * 0.65} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
        {label}
      </SvgText>
      {[...bits].map((b, i) => (
        <G key={i}>
          <Rect x={x0 + i * cell} y={y} width={cell - 2} height={cell - 2} rx={3} fill={tint[kinds[i]!]} fillOpacity={kinds[i] === 'plain' ? 0.08 : 0.28} stroke={tint[kinds[i]!]} strokeWidth={kinds[i] === 'error' || kinds[i] === 'fixed' ? 2 : 1} />
          <SvgText x={x0 + i * cell + (cell - 2) / 2} y={y + cell * 0.64} fontSize={Math.min(13, cell * 0.55)} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {b}
          </SvgText>
        </G>
      ))}
    </G>
  );
}

function CodewordPicture({ r, width }: { r: CyclicCodeResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const w = Math.min(Math.max(width, 280), 460);
  const x0 = 70;
  const cell = Math.min(26, (w - x0 - 8) / n);
  const rows = 4;
  const h = rows * (cell + 12) + 30;
  const code = [...r.codeword].map((_, i) => (i < r.k ? 'msg' : 'parity') as 'msg' | 'parity');
  const recv = [...r.received].map((b, i) => (b !== r.codeword[i] ? 'error' : 'plain') as 'error' | 'plain');
  const dec = [...r.decoded].map((b, i) => (i + 1 === r.flipBit ? 'fixed' : b !== r.codeword[i] ? 'error' : 'plain') as 'fixed' | 'error' | 'plain');
  const rot = [...r.rotated].map(() => 'plain' as const);
  const y = (k: number) => 8 + k * (cell + 12);
  return (
    <Svg width={w} height={h}>
      <BitRow bits={r.codeword} y={y(0)} x0={x0} cell={cell} label="sent" kinds={code} />
      <BitRow bits={r.received} y={y(1)} x0={x0} cell={cell} label="received" kinds={recv} />
      <BitRow bits={r.decoded} y={y(2)} x0={x0} cell={cell} label="decoded" kinds={dec} />
      <BitRow bits={r.rotated} y={y(3)} x0={x0} cell={cell} label="rotated" kinds={rot} />
      <Line x1={x0 + r.k * cell - 1} y1={y(0) - 4} x2={x0 + r.k * cell - 1} y2={y(0) + cell + 2} stroke={c.text} strokeWidth={1.5} strokeDasharray="3 2" />
      {[...r.codeword].map((_, i) => (
        <SvgText key={i} x={x0 + i * cell + (cell - 2) / 2} y={h - 8} fontSize={9} textAnchor="middle" fill={c.text}>
          {String(i + 1)}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function CyclicCodeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseCyclicCode(f.n, f.g, f.msg, f.recv);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CyclicCodeResult>(() => solveCyclicCode(parseCyclicCode(e0.f.n, e0.f.g, e0.f.msg, e0.f.recv).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCyclicCode(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string, numeric = false) => (
    <View style={{ flexBasis: 140, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType={numeric ? 'number-pad' : 'default'} autoCapitalize="none" testID={testID} />
    </View>
  );

  return (
    <Screen title="Cyclic codes" subtitle="Encode a message with a generator polynomial g(x) by modulo-2 division, then find and fix a single wrong bit from the syndrome of what arrives." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`cc-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Code length n', 'n', 'cc-n', true)}
              {field('Generator g(x) bits', 'g', 'cc-g', true)}
            </Row>
            <Row wrap gap={space.sm}>
              {field(`Message (${r.k} bits)`, 'msg', 'cc-msg', true)}
              {field('Received word (blank: no errors)', 'recv', 'cc-recv', true)}
            </Row>
            <T variant="caption" tone="faint">
              {'Bits are written highest power first: 1011 means x³ + x + 1.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Codeword, received and decoded</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Sent ${r.codeword}: ${r.k} message bits then ${r.r} parity bits. Received ${r.received}, ${r.errors} bit${r.errors === 1 ? '' : 's'} wrong. Decoded ${r.decoded}${r.flipBit ? `, bit ${r.flipBit} flipped` : ''}. Rotated by one place: ${r.rotated}, also a codeword.`}
              style={{ alignItems: 'center' }}
            >
              <CodewordPicture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="message bits" />
              <LegendItem color={c.secondary} mark="■" label="parity bits" />
              <LegendItem color={c.danger} mark="□" label="bit in error" />
              <LegendItem color={c.warning} mark="□" label="bit the decoder flipped" />
            </Row>
            <T variant="small" testID="cc-rotate">
              {`Rotating ${r.codeword} left by one place gives ${r.rotated}, which g(x) also divides: every cyclic shift of a codeword is a codeword. Non-systematic encoding m(x)·g(x) gives ${r.nonSystematic}, another word of the same code.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Dividing x^${r.r}·m(x) by g(x)`}</T>
            <MonoTable
              label="Modulo-2 division"
              header={['Value', 'XOR g(x)', 'Result']}
              rows={r.steps.length ? r.steps.map((s) => [s.value, s.subtract, s.result]) : [[r.shifted, '—', r.shifted]]}
              testID="cc-division"
            />
            <T variant="small">{`The remainder, ${r.parity}, is the parity. Dividing the codeword ${r.codeword} by g(x) leaves 0.`}</T>
            <T variant="h3">Syndrome table</T>
            <MonoTable
              label="Single-error syndromes"
              header={['Error in bit', 'Term', 'Syndrome', '']}
              rows={r.table.map((t) => [String(t.bit), t.power === 0 ? '1' : t.power === 1 ? 'x' : `x^${t.power}`, t.syndrome, t.bit === r.flipBit ? '← this one' : ''])}
              testID="cc-table"
            />
            <T variant="small" testID="cc-syndrome">
              {`Syndrome of the received word: ${r.syndrome}. ${r.correct >= 1 ? 'Every single-bit error gives a different, non-zero syndrome, so one error can be located.' : 'Some single-bit errors share a syndrome, so this code can detect errors but not say which bit is wrong.'}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'g(x) generates a cyclic code of length n only if it divides xⁿ + 1. Its degree is the number of parity bits, n − k.'}</T>
            <T variant="small">{'Systematic encoding: shift the message up by n − k places, divide by g(x) with XOR, and append the remainder. The codeword then divides exactly by g(x), and so does every rotation of it.'}</T>
            <T variant="small">{'The receiver divides by g(x) again. A zero syndrome means no error it can see; a single error in the xⁱ term leaves xⁱ mod g(x). With d_min = 3 one error is corrected, but two errors are mistaken for a different single error.'}</T>
            <T variant="caption" tone="faint">{'Binary codes up to n = 15 with a table look-up decoder for one error. Burst-error correction, the Meggitt shift-register decoder, BCH and Reed–Solomon codes are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="cyclic" />
      </Stack>
    </Screen>
  );
}
