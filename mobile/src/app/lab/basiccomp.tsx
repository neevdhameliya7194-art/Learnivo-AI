import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { bcHex, bcSigned, BC_LIMITS, parseBasicComputer, solveBasicComputer, type BcRegs, type BcResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Add two numbers', text: 'ORG 100\nLDA A\nADD B\nSTA C\nHLT\nA, DEC 83\nB, DEC -23\nC, DEC 0' },
  { label: 'Indirect, then negate', text: 'ORG 100\nLDA PTR I\nCMA\nINC\nHLT\nPTR, HEX 105\nVAL, DEC 25' },
  { label: 'Loop with ISZ: 4 × 7', text: 'ORG 100\nLOP, LDA SUM\nADD X\nSTA SUM\nISZ CTR\nBUN LOP\nHLT\nX, DEC 7\nCTR, DEC -4\nSUM, DEC 0' },
  { label: 'Subroutine: shift left 4', text: 'ORG 100\nLDA X\nBSA SH4\nSTA X\nHLT\nX, HEX 000F\nSH4, HEX 0\nCIL\nCIL\nCIL\nCIL\nAND MSK\nBUN SH4 I\nMSK, HEX FFF0' },
];

const REGS: { key: keyof BcRegs; digits: number; label: string }[] = [
  { key: 'PC', digits: 3, label: 'PC' },
  { key: 'AR', digits: 3, label: 'AR' },
  { key: 'IR', digits: 4, label: 'IR' },
  { key: 'DR', digits: 4, label: 'DR' },
  { key: 'AC', digits: 4, label: 'AC' },
  { key: 'E', digits: 1, label: 'E' },
];

/** The registers after the current clock cycle; the ones it changed are in the accent colour. */
function Registers({ r, step, width }: { r: BcResult; step: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const cyc = r.cycles[step]!;
  const cols = 3;
  const bw = (w - 8) / cols - 8;
  const bh = 44;
  const h = Math.ceil(REGS.length / cols) * (bh + 10) + 30;
  return (
    <Svg width={w} height={h}>
      <G>
        {REGS.map((g, i) => {
          const x = 4 + (i % cols) * (bw + 8);
          const y = Math.floor(i / cols) * (bh + 10);
          const changed = cyc.changed.includes(g.key);
          const color = changed ? c.accent : c.secondary;
          return (
            <G key={g.key}>
              <Rect x={x} y={y} width={bw} height={bh} rx={8} fill={color} fillOpacity={changed ? 0.3 : 0.1} stroke={color} strokeWidth={changed ? 2.5 : 1} />
              <SvgText x={x + 8} y={y + 16} fontSize={11} fontWeight="bold" fill={c.text}>
                {g.label}
              </SvgText>
              <SvgText x={x + bw - 8} y={y + 34} fontSize={15} fontWeight="bold" fill={c.text} textAnchor="end">
                {bcHex(cyc.regs[g.key], g.digits)}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={4} y={h - 8} fontSize={12} fill={c.text}>
          {`Instruction ${cyc.instr}, clock cycle T${cyc.t}${cyc.write ? `; memory ${bcHex(cyc.write.addr, 3)} ← ${bcHex(cyc.write.value)}` : ''}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function BasicComputerLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseBasicComputer(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BcResult>(() => solveBasicComputer(parseBasicComputer(e0.text).values!));
  if (parsed.values && parsed.values.text !== last.input.text) setLast(solveBasicComputer(parsed.values));
  const r = last;
  const s = useStepper(r.cycles.length, r.input.text);
  const cyc = r.cycles[s.index]!;
  // Memory as it stands after this cycle.
  const mem = new Map(r.words.map((w) => [w.addr, w.value]));
  for (const x of r.cycles.slice(0, s.index + 1)) if (x.write) mem.set(x.write.addr, x.write.value);

  return (
    <Screen title="Basic computer instruction cycle" subtitle="Assemble a short program for the classic accumulator machine and run it clock cycle by clock cycle: fetch, decode, indirect address and execute, with every register transfer." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`bcu-example-${i}`} />
              ))}
            </Row>
            <Input label="Program: one line each, label and comma optional (ORG, DEC, HEX, I for indirect)" value={text} onChangeText={setText} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 160, fontFamily: 'monospace' }} testID="bcu-text" />
            <T variant="caption" tone="faint">{`Memory-reference AND ADD LDA STA BUN BSA ISZ; register CLA CLE CMA CME CIR CIL INC SPA SNA SZA SZE HLT. At most ${BC_LIMITS.maxLines} lines; it stops after ${BC_LIMITS.maxInstructions} instructions.`}</T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bcu-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bcu-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Registers, cycle by cycle</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After instruction ${cyc.instr}, cycle T${cyc.t}: ${REGS.map((g) => `${g.label} ${bcHex(cyc.regs[g.key], g.digits)}`).join(', ')}.`}
            >
              <Registers r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▢" label="Changed in this cycle" />
              <LegendItem color={c.secondary} mark="▢" label="Unchanged" />
            </Row>
            <StepControls s={s} note={`T${cyc.t}: ${cyc.rtl}. ${cyc.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Memory</T>
            {r.words.map((w) => {
              const v = mem.get(w.addr)!;
              const here = w.addr === cyc.regs.AR;
              return (
                <T key={w.addr} variant="mono" tone={here ? 'accent' : 'default'} testID={`bcu-mem-${bcHex(w.addr, 3)}`}>
                  {`${here ? '▶' : ' '} ${bcHex(w.addr, 3)}  ${bcHex(v)}  ${w.source}${w.isCode ? '' : `  (${bcSigned(v)})`}`}
                </T>
              );
            })}
            <T variant="caption" tone="faint">{'▶ marks the address in AR after this cycle.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Every instruction starts with the same fetch: T0 AR ← PC, T1 IR ← M[AR] and PC ← PC + 1, then T2 decodes the opcode (bits 12–14) and copies the address part into AR.'}</T>
            <T variant="small">{'At T3 a register instruction (opcode 7, I = 0) executes and ends; a memory instruction with I = 1 reads the effective address from memory, AR ← M[AR]. Execution then runs from T4: LDA, ADD and AND take 6 cycles, STA and BUN 5, BSA 6 and ISZ 7.'}</T>
            <T variant="small">{'BSA saves the return address in the first word of the subroutine and BUN with I returns through it; ISZ counts up and skips the next instruction at zero, which makes a loop counter from a negative number.'}</T>
            <T variant="caption" tone="faint">
              {'Input/output instructions and interrupts are left out. Each line becomes one 16-bit word; a program that runs into its own data is stopped when it reaches a word that is not an instruction.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="basiccomp" />
      </Stack>
    </Screen>
  );
}
