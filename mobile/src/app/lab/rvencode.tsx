import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { solveRv, type RvField, type RvResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'R: add', text: 'add x9, x20, x21' },
  { label: 'I: load', text: 'lw x5, 40(x6)' },
  { label: 'S: store', text: 'sw ra, 12(sp)' },
  { label: 'B: branch', text: 'bne x10, x11, -16' },
  { label: 'J: jump', text: 'jal ra, 2048' },
  { label: 'Decode a word', text: '0x40335293' },
];

/** The 32 bits in two rows of 16, coloured by the field each belongs to. */
function BitStrip({ r, width, color }: { r: RvResult; width: number; color: (f: RvField) => string }) {
  const { c } = useTheme();
  const cell = width / 16;
  const rowH = 58;
  return (
    <Svg width={width} height={rowH * 2}>
      {[...r.bin].map((b, k) => {
        const bit = 31 - k;
        const f = r.fields.find((q) => bit <= q.hi && bit >= q.lo)!;
        const x = (k % 16) * cell;
        const y = Math.floor(k / 16) * rowH;
        const edge = bit === f.hi || bit === f.lo;
        return (
          <G key={bit}>
            {edge ? (
              <SvgText x={x + cell / 2} y={y + 11} fontSize={9} textAnchor="middle" fill={c.text}>
                {String(bit)}
              </SvgText>
            ) : null}
            <Rect x={x + (bit === f.hi ? 1.5 : 0)} y={y + 15} width={cell - (bit === f.hi ? 1.5 : 0) - (bit === f.lo ? 1.5 : 0)} height={26} fill={color(f)} fillOpacity={0.28} />
            <Rect x={x + (bit === f.hi ? 1.5 : 0)} y={y + 41} width={cell - (bit === f.hi ? 1.5 : 0) - (bit === f.lo ? 1.5 : 0)} height={3} fill={color(f)} />
            <SvgText x={x + cell / 2} y={y + 33} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {b}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function RiscvLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = solveRv(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RvResult>(() => solveRv(EXAMPLES[0]!.text).values!);
  if (parsed.values && parsed.values.input !== last.input) setLast(parsed.values);
  const r = last;
  const color = (f: RvField) => (f.name === 'opcode' ? c.textMuted : f.name.startsWith('funct') ? c.warning : f.name === 'rd' ? c.success : f.name.startsWith('rs') ? c.secondary : c.danger);

  return (
    <Screen title="RISC-V instruction encoding" subtitle="One line of assembly, packed into 32 bits. Type a word to go the other way." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`rv-example-${i}`} />
              ))}
            </Row>
            <Input label="Instruction, or a 32-bit word starting with 0x" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="rv-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rv-does">
              {`${r.format}-type. It means: ${r.does}.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The 32 bits by field. ${r.fields.map((f) => `Bits ${f.hi} to ${f.lo}, ${f.name}: ${f.bits}`).join('. ')}.`}
            >
              <BitStrip r={r} width={width} color={color} />
            </View>
            <Stack gap={space.xs}>
              {r.fields.map((f) => (
                <Row key={f.name + f.hi} gap={space.sm} style={{ alignItems: 'flex-start' }}>
                  <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: color(f) }} />
                  <T variant="small" style={{ flex: 1 }} testID="rv-field">
                    {`${f.name}, bits ${f.hi}–${f.lo}: ${f.bits}, ${f.meaning}`}
                  </T>
                </Row>
              ))}
            </Stack>
            <T variant="small" testID="rv-imm">
              {r.immNote}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Binary to hexadecimal</T>
            <MonoTable label="Four bits at a time" rows={[r.bin.match(/.{4}/g)!, [...r.hex.slice(2)]]} testID="rv-nibbles" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'R  funct7 rs2 rs1 funct3 rd     opcode\nI  imm12      rs1 funct3 rd     opcode\nS  imm7   rs2 rs1 funct3 imm5   opcode\nB  imm7   rs2 rs1 funct3 imm5   opcode\nU  imm20                 rd     opcode\nJ  imm20                 rd     opcode'}
            </T>
            <T variant="small">Every instruction is 32 bits, and rs1, rs2 and rd never move. The processor can read the registers before it knows which instruction it has.</T>
            <T variant="small">The top bit of the word is always the sign of the immediate, so sign extension can also start early. Branch offsets count bytes from the branch itself.</T>
            <T variant="caption" tone="faint">
              37 of the RV32I instructions. Labels, pseudo-instructions such as li and mv, the M, F and compressed extensions, and fence, ecall and ebreak are not covered. Nothing is run.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rvencode" />
      </Stack>
    </Screen>
  );
}
