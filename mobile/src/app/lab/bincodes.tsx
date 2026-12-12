import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseBinCodes, solveBinCodes, type BinCodeMode, type BinCodeResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  mode: BinCodeMode;
  a: string;
  b: string;
}
const EXAMPLES: { label: string; f: Fields }[] = [
  { label: '25 in every code', f: { mode: 'decimal', a: '25', b: '' } },
  { label: '2024 in BCD', f: { mode: 'decimal', a: '2024', b: '' } },
  { label: 'Gray 1101 to binary', f: { mode: 'gray', a: '1101', b: '' } },
  { label: 'BCD 47 + 38', f: { mode: 'bcdadd', a: '47', b: '38' } },
  { label: 'BCD 99 + 99', f: { mode: 'bcdadd', a: '99', b: '99' } },
];
const PLACE = ['units', 'tens', 'hundreds', 'thousands'];
const MODES: { id: BinCodeMode; label: string }[] = [
  { id: 'decimal', label: 'Decimal to codes' },
  { id: 'gray', label: 'Gray to binary' },
  { id: 'bcdadd', label: 'BCD addition' },
];

/** The XOR ladder: each output bit from two neighbouring bits (encode) or from the bit above it and the output before (decode). */
function XorLadder({ r, width }: { r: BinCodeResult; width: number }) {
  const { c } = useTheme();
  const decode = r.input.mode === 'gray';
  const top = decode ? r.gray : r.binary;
  const bottom = decode ? r.binary : r.gray;
  const n = top.length;
  const left = 44;
  const box = Math.min(34, (width - left - 8) / n - 4);
  const pitch = box + 4;
  const yTop = 6;
  const yX = yTop + box + 26;
  const yBot = yX + 26;
  const height = yBot + box + 6;
  const cx = (i: number) => left + i * pitch + box / 2;
  const cell = (bits: string, y: number, color: string, label: string) => (
    <G>
      <SvgText x={0} y={y + box / 2 + 4} fontSize={11} fill={c.text} fontWeight="bold">
        {label}
      </SvgText>
      {bits.split('').map((b, i) => (
        <G key={i}>
          <Rect x={left + i * pitch} y={y} width={box} height={box} rx={5} fill={color} fillOpacity={b === '1' ? 0.3 : 0.08} stroke={color} strokeWidth={1.5} />
          <SvgText x={cx(i)} y={y + box / 2 + 5} fontSize={Math.min(15, box * 0.55)} fill={c.text} textAnchor="middle" fontWeight="bold">
            {b}
          </SvgText>
        </G>
      ))}
    </G>
  );
  return (
    <Svg width={width} height={height}>
      <G>
        {Array.from({ length: n }, (_, i) => {
          if (i === 0) return <Line key={i} x1={cx(0)} y1={yTop + box} x2={cx(0)} y2={yBot} stroke={c.secondary} strokeWidth={2} />;
          // The second input: the top bit to the left (encode) or the output bit to the left (decode).
          const fromY = decode ? yBot + box / 2 : yTop + box;
          const fromX = decode ? cx(i - 1) + box / 2 : cx(i - 1);
          return (
            <G key={i}>
              <Line x1={cx(i)} y1={yTop + box} x2={cx(i)} y2={yX - 8} stroke={c.accent} strokeWidth={1.5} />
              <Line x1={fromX} y1={fromY} x2={cx(i) - 6} y2={yX - 4} stroke={c.warning} strokeWidth={1.5} />
              <Circle cx={cx(i)} cy={yX} r={8} fill={c.card} stroke={c.accent} strokeWidth={1.5} />
              <SvgText x={cx(i)} y={yX + 4} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
                ⊕
              </SvgText>
              <Line x1={cx(i)} y1={yX + 8} x2={cx(i)} y2={yBot} stroke={c.accent} strokeWidth={1.5} />
            </G>
          );
        })}
        {cell(top, yTop, decode ? c.secondary : c.accent, decode ? 'Gray' : 'Binary')}
        {cell(bottom, yBot, decode ? c.accent : c.secondary, decode ? 'Binary' : 'Gray')}
      </G>
    </Svg>
  );
}

/** BCD addition: one column of 4-bit groups per decimal digit, corrected digits outlined. */
function BcdColumns({ r, width }: { r: BinCodeResult; width: number }) {
  const { c } = useTheme();
  const cols = [...r.columns].reverse();
  const left = 54;
  const colW = Math.min(76, (width - left - 4) / cols.length);
  const rowH = 24;
  const labels = ['A', 'B', 'Sum', '+ 0110', 'Digit'];
  const height = labels.length * rowH + 22;
  return (
    <Svg width={width} height={height}>
      <G>
        {labels.map((l, k) => (
          <SvgText key={l} x={0} y={18 + k * rowH + 14} fontSize={11} fill={c.text} fontWeight="bold">
            {l}
          </SvgText>
        ))}
        {cols.map((col, j) => {
          const x = left + j * colW;
          const fix = col.corrected ? c.warning : c.accent;
          const vals = [`${col.aDigit} ${col.aDigit.toString(2).padStart(4, '0')}`, `${col.bDigit} ${col.bDigit.toString(2).padStart(4, '0')}`, col.rawBits, col.corrected ? '0110' : '—', `${parseInt(col.digitBits, 2)} ${col.digitBits}`];
          return (
            <G key={col.place}>
              <SvgText x={x + colW / 2} y={12} fontSize={10} fill={c.text} textAnchor="middle">
                {`${PLACE[col.place]}${col.carryIn ? ' +1' : ''}`}
              </SvgText>
              <Rect x={x + 2} y={18 + 4 * rowH} width={colW - 4} height={rowH - 4} rx={4} fill={fix} fillOpacity={0.2} stroke={fix} strokeWidth={col.corrected ? 2 : 1} />
              {col.corrected ? <Rect x={x + 2} y={18 + 3 * rowH} width={colW - 4} height={rowH - 4} rx={4} fill={c.warning} fillOpacity={0.12} stroke={c.warning} strokeWidth={1} strokeDasharray="3 2" /> : null}
              {vals.map((v, k) => (
                <SvgText key={k} x={x + colW / 2} y={18 + k * rowH + 14} fontSize={Math.min(11, colW / 6.5)} fill={c.text} textAnchor="middle" fontWeight={k === 4 ? 'bold' : 'normal'}>
                  {v}
                </SvgText>
              ))}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function BinCodesLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseBinCodes(f.mode, f.a, f.b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BinCodeResult>(() => solveBinCodes(parseBinCodes('decimal', '25', '').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBinCodes(parsed.values));
  const r = last;
  const add = r.input.mode === 'bcdadd';
  const firstLabel = f.mode === 'gray' ? 'Gray code' : f.mode === 'bcdadd' ? 'First number (0 to 9999)' : 'Decimal number (0 to 65535)';

  return (
    <Screen title="BCD and Gray codes" subtitle="Gray code, BCD, excess-3 and 2421 codes for a decimal number, Gray back to binary, and BCD addition with the +6 correction." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`bc-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={f.mode === m.id} onPress={() => setF((v) => ({ ...v, mode: m.id }))} testID={`bc-mode-${m.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label={firstLabel} value={f.a} onChangeText={(t) => setF((v) => ({ ...v, a: t }))} keyboardType="number-pad" autoCorrect={false} testID="bc-a" />
              </View>
              {f.mode === 'bcdadd' ? (
                <View style={{ flexGrow: 1, flexBasis: 140 }}>
                  <Input label="Second number (0 to 9999)" value={f.b} onChangeText={(t) => setF((v) => ({ ...v, b: t }))} keyboardType="number-pad" autoCorrect={false} testID="bc-b" />
                </View>
              ) : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID="bc-line">
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{add ? 'Digit by digit' : r.input.mode === 'gray' ? 'Gray to binary, bit by bit' : 'Binary to Gray, bit by bit'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                add
                  ? `BCD addition of ${r.input.mode === 'bcdadd' ? `${r.input.a} and ${r.input.b}` : ''}: one column per decimal digit, units on the right. ${r.corrections} column${r.corrections === 1 ? '' : 's'} needed 0110 added.`
                  : `XOR ladder from ${r.input.mode === 'gray' ? `Gray ${r.gray} to binary ${r.binary}` : `binary ${r.binary} to Gray ${r.gray}`}. The top bit is copied and every other output bit comes from an XOR gate.`
              }
            >
              {add ? <BcdColumns r={r} width={width} /> : <XorLadder r={r} width={width} />}
            </View>
            <Row wrap gap={space.md}>
              {add ? (
                <>
                  <LegendItem color={c.accent} mark="▢" label="Digit kept as it is" />
                  <LegendItem color={c.warning} mark="▢" label="Above 9: add 0110 and carry 1" />
                </>
              ) : (
                <>
                  <LegendItem color={c.accent} mark="━" label={r.input.mode === 'gray' ? 'Gray bit in the same place' : 'Binary bit in the same place'} />
                  <LegendItem color={c.warning} mark="━" label={r.input.mode === 'gray' ? 'Binary bit just found (to the left)' : 'Binary bit to the left'} />
                  <LegendItem color={c.secondary} mark="━" label="Top bit copied" />
                </>
              )}
            </Row>
            {add
              ? r.columns.map((col) => (
                  <T key={col.place} variant="small" testID="bc-col">
                    {`Digit ${col.place + 1} from the right: ${col.note}`}
                  </T>
                ))
              : r.xorRows.map((x) => (
                  <T key={x.bit} variant="small" testID="bc-xor">
                    {x.text}
                  </T>
                ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`${r.value} in each code`}</T>
            <MonoTable
              header={['Code', 'Bits']}
              rows={[
                ['Binary', r.binary],
                ['Gray', r.gray],
                ['BCD 8421', r.bcd.join(' ')],
                ['Excess-3', r.xs3.join(' ')],
                ['2421', r.aiken.join(' ')],
              ]}
              label={`${r.value} is binary ${r.binary}, Gray ${r.gray}, BCD ${r.bcd.join(' ')}, excess-3 ${r.xs3.join(' ')} and 2421 code ${r.aiken.join(' ')}.`}
              testID="bc-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Gray code changes exactly one bit between neighbouring values, so a shaft encoder or a K-map never passes through a wrong reading. g = b ⊕ (b >> 1); decoding XORs down from the top bit.'}</T>
            <T variant="small">{'BCD writes each decimal digit in 4 bits: easy to display, but it wastes the six codes 1010 to 1111. That is why a BCD digit sum above 9 needs 0110 added.'}</T>
            <T variant="small">{'Excess-3 (digit + 3) and 2421 are self-complementing: inverting every bit gives the 9s complement, which makes decimal subtraction simple. Excess-3 is not a weighted code; 8421 and 2421 are.'}</T>
            <T variant="caption" tone="faint">
              {'Whole numbers only: decimal up to 65535, Gray codes up to 16 bits and BCD addition up to 9999 + 9999. Packed BCD subtraction, 5421 and other codes, and error-detecting codes (parity, Hamming) are not covered here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bincodes" />
      </Stack>
    </Screen>
  );
}
