import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { ASMTWO_CONDS, ASMTWO_EXAMPLES, ASMTWO_OPCODES, ASMTWO_REGS, parseAsmTwo, solveAsmTwo, type AsmTwoResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type WordKind = 'code' | 'constant' | 'space';

/** Every address of the finished program, coloured by what it holds. */
function MemoryMap({ r, here, width }: { r: AsmTwoResult; here: number | null; width: number }) {
  const { c } = useTheme();
  const words = Math.min(r.end - r.start, 60);
  const cell = 36;
  const cols = Math.max(4, Math.floor(Math.min(Math.max(width, 260), 520) / cell));
  const rows = Math.ceil(words / cols);
  const tone: Record<WordKind, string> = { code: c.accent, constant: c.warning, space: c.textMuted };
  return (
    <Svg width={cols * cell} height={Math.max(1, rows) * 30}>
      <G>
        {Array.from({ length: words }, (_, i) => {
          const address = r.start + i;
          const hit = r.code.find((x) => x.address === address);
          const kind: WordKind = !hit ? 'space' : hit.from.startsWith('=') || / DC /.test(hit.from) ? 'constant' : 'code';
          const [x, y] = [(i % cols) * cell, Math.floor(i / cols) * 30];
          return (
            <G key={address}>
              <Rect x={x + 2} y={y + 2} width={cell - 4} height={26} rx={4} fill={tone[kind]} fillOpacity={kind === 'space' ? 0.08 : 0.2} stroke={tone[kind]} strokeWidth={address === here ? 3 : 1} strokeDasharray={kind === 'space' ? '3 2' : undefined} />
              <SvgText x={x + cell / 2} y={y + 19} fontSize={11} fontWeight={address === here ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {String(address)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (source: string) => {
  const v = parseAsmTwo(source);
  return v.values ? { r: solveAsmTwo(v.values) } : { error: v.error };
};
const codes = (t: Record<string, number>, digits: number) =>
  Object.entries(t)
    .map(([k, v]) => `${k} ${String(v).padStart(digits, '0')}`)
    .join(', ');

export default function AsmTwoLab() {
  const { c } = useTheme();
  const [source, setSource] = useState<string>(ASMTWO_EXAMPLES[0].source);
  const [width, setWidth] = useState(320);
  const now = solve(source);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AsmTwoResult>(() => solve(ASMTWO_EXAMPLES[0].source).r!);
  if (now.r && now.r.source !== last.source) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, r.source);
  const step = r.steps[s.index]!;
  const n = r.lines.length;
  const inPass2 = step.pass === 2;
  // The machine code column fills up as pass 2 moves down the program.
  const shown = (i: number) => (inPass2 && i + n <= s.index ? r.steps[i + n]!.code.join('\n') : '');
  const lcShown = (i: number) => (i <= s.index ? r.steps[i]!.lc : null);

  return (
    <Screen title="Two-pass assembler" subtitle="Turn assembly language into machine code: pass 1 finds every address, pass 2 writes the code." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ASMTWO_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={source === e.source} onPress={() => setSource(e.source)} testID={`as-example-${i}`} />
              ))}
            </Row>
            <Input label="Program, one instruction on each line" value={source} onChangeText={setSource} multiline autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 200 }} testID="as-source" />
            {now.error ? (
              <T variant="small" tone="danger" testID="as-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="as-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="as-pass">{inPass2 ? 'Pass 2: write the code' : 'Pass 1: find the addresses'}</T>
            <StepControls s={s} note={step.note} />
            <View>
              <Row gap={space.sm}>
                <T variant="caption" tone="muted" style={{ width: 34 }}>
                  LC
                </T>
                <T variant="caption" tone="muted" style={{ flex: 1 }}>
                  Program
                </T>
                <T variant="caption" tone="muted" style={{ width: 84 }}>
                  Machine code
                </T>
              </Row>
              {r.lines.map((line, i) => {
                const current = step.line.line === line.line;
                return (
                  <View key={line.line} style={{ flexDirection: 'row', gap: space.sm, paddingVertical: 2, paddingHorizontal: 4, marginHorizontal: -4, borderRadius: radius.sm, borderWidth: 1, borderColor: current ? c.accent : 'transparent', backgroundColor: current ? c.accentSoft : 'transparent' }}>
                    <T variant="mono" style={{ width: 34 }}>
                      {lcShown(i) === null ? '' : String(lcShown(i))}
                    </T>
                    <T variant="mono" style={{ flex: 1 }}>
                      {line.text}
                    </T>
                    <T variant="mono" style={{ width: 84 }} testID={`as-code-${i}`}>
                      {shown(i)}
                    </T>
                  </View>
                );
              })}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Tables at this step</T>
            {step.symbols.length ? <MonoTable label="Symbol table" header={['Symbol', 'Address']} rows={step.symbols.map((x) => [x.name, String(x.address)])} testID="as-symbols" /> : <T variant="small" testID="as-symbols">The symbol table is empty.</T>}
            {r.literals.length ? (
              step.literals.length ? (
                <MonoTable label="Literal table" header={['Literal', 'Address']} rows={step.literals.map((x) => [`='${x.value}'`, x.address === null ? '?' : String(x.address)])} testID="as-literals" />
              ) : (
                <T variant="small" testID="as-literals">The literal table is empty.</T>
              )
            ) : null}
            <T variant="small" testID="as-forward">{r.forward.length ? `Used before they are defined: ${r.forward.join(', ')}. A single pass would not know these addresses in time.` : 'Every symbol here is defined before it is used.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Memory after assembly</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Addresses ${r.start} to ${r.end - 1}: ${r.code.length} words written, the rest reserved.`} style={{ alignItems: 'center' }}>
              <MemoryMap r={r} here={step.lc} width={width} />
            </View>
            {r.end - r.start > 60 ? <T variant="caption" tone="muted">Only the first 60 addresses are drawn.</T> : null}
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="instruction" />
              <LegendItem color={c.warning} mark="■" label="constant or literal" />
              <LegendItem color={c.textMuted} mark="□" label="reserved space" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">The machine</T>
            <T variant="small">{`Opcodes: ${codes(ASMTWO_OPCODES, 2)}.`}</T>
            <T variant="small">{`Registers: ${codes(ASMTWO_REGS, 1)}. Conditions for BC: ${codes(ASMTWO_CONDS, 1)}.`}</T>
            <T variant="small">{'Each word is written as opcode, register (or condition), address: 04 1 107 is MOVER AREG from address 107.'}</T>
            <T variant="small">{"X: DS 3 reserves three words, X: DC '5' stores the constant 5, and LTORG stores the literals used so far."}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Pass 1 only counts sizes. The location counter gives each label its address, and nothing is written yet.'}</T>
            <T variant="small">{'Pass 2 replaces every name with the address found in pass 1. That is why a program may jump forward to a label it has not reached yet.'}</T>
            <T variant="small">{'Literals wait in a pool until LTORG or END gives them addresses. After LTORG a new pool starts, so the same literal may be stored again.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: a made-up decimal teaching machine where everything takes one word, up to 30 lines, no ORIGIN, EQU or macros. Real instruction sets have several sizes and binary encodings.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="asmtwo" />
      </Stack>
    </Screen>
  );
}
