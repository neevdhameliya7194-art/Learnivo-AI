import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ADDRCODE_EXAMPLES, ADDR_INFO, ADDR_KINDS, parseAddrCode, solveAddrCode, type AddrCodeResult, type AddrInstr, type AddrKind } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The stack machine after one instruction: cells drawn bottom up, the top of stack marked, the last change highlighted. */
function StackPicture({ step, before, width }: { step: AddrInstr; before: string[]; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const cells = step.stack ?? [];
  const depth = Math.max(4, cells.length, before.length);
  const ch = 30;
  const top = 12;
  const h = top + depth * ch + 34;
  const cw = Math.min(220, w - 110);
  const x0 = (w - cw) / 2;
  const base = top + depth * ch;
  const changedFrom = cells.findIndex((v, i) => before[i] !== v);
  return (
    <Svg width={w} height={h}>
      {Array.from({ length: depth }, (_, i) => {
        const y = base - (i + 1) * ch;
        const v = cells[i];
        const fresh = v !== undefined && changedFrom !== -1 && i >= changedFrom;
        return (
          <G key={i}>
            <Rect x={x0} y={y} width={cw} height={ch - 4} rx={5} fill={v === undefined ? 'none' : fresh ? c.accent : c.secondary} fillOpacity={v === undefined ? 0 : fresh ? 0.28 : 0.16} stroke={v === undefined ? c.border : fresh ? c.accent : c.secondary} strokeWidth={fresh ? 2 : 1.2} strokeDasharray={v === undefined ? '4 3' : undefined} />
            {v !== undefined ? (
              <SvgText x={x0 + cw / 2} y={y + ch / 2 + 2} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
                {short(v, Math.floor(cw / 7.5))}
              </SvgText>
            ) : null}
            {i === cells.length - 1 ? (
              <SvgText x={x0 + cw + 8} y={y + ch / 2 + 2} fontSize={11} fontWeight="bold" fill={c.text}>
                ← TOS
              </SvgText>
            ) : null}
          </G>
        );
      })}
      <Line x1={x0 - 10} y1={base + 2} x2={x0 + cw + 10} y2={base + 2} stroke={c.text} strokeWidth={2} />
      <SvgText x={w / 2} y={base + 22} fontSize={12} textAnchor="middle" fill={c.text}>
        {cells.length ? `${cells.length} item${cells.length === 1 ? '' : 's'} on the stack` : 'The stack is empty'}
      </SvgText>
    </Svg>
  );
}

const solve = (text: string) => {
  const p = parseAddrCode(text);
  return p.values ? { r: solveAddrCode(p.values) } : { error: p.error };
};

export default function AddrCodeLab() {
  const { c } = useTheme();
  const [text, setText] = useState<string>(ADDRCODE_EXAMPLES[0].text);
  const [kind, setKind] = useState<AddrKind>('three');
  const [width, setWidth] = useState(320);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AddrCodeResult>(() => solve(ADDRCODE_EXAMPLES[0].text).r!);
  if (now.r && now.r.input.text !== last.input.text) setLast(now.r);
  const r = last;
  const prog = r.programs[kind];
  const zero = r.programs.zero.code;
  const s = useStepper(zero.length, r.input.text);
  const step = zero[s.index]!;
  const before = s.index ? (zero[s.index - 1]!.stack ?? []) : [];

  return (
    <Screen title="Instruction count: 0- to 3-address" subtitle="One assignment compiled for three-, two-, one- and zero-address machines and a load/store machine: every instruction, how many there are and how often memory is touched." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ADDRCODE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`ax-example-${i}`} />
              ))}
            </Row>
            <Input label="Assignment: X = expression with + − × ÷ and brackets" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: 'monospace' }} testID="ax-text" />
            {now.error ? (
              <T variant="small" tone="danger" testID="ax-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Variables are names of up to 4 letters or digits, all in memory. Up to 8 operands.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ax-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ax-postfix">
              {`${r.input.text}. Postfix: ${r.postfix}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All five machines</T>
            <MonoTable
              label="Instructions, memory references and registers for each kind of machine"
              header={['Machine', 'Instr.', 'Mem. refs', 'Registers']}
              rows={ADDR_KINDS.map((k) => {
                const p = r.programs[k];
                return [ADDR_INFO[k].name, String(p.instructions), String(p.memRefs), k === 'zero' ? `stack ${p.registers}` : k === 'one' ? `AC, ${p.temps} temp` : String(p.registers)];
              })}
              testID="ax-compare"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The program</T>
            <Row wrap gap={space.xs}>
              {ADDR_KINDS.map((k) => (
                <Chip key={k} label={ADDR_INFO[k].name} selected={kind === k} onPress={() => setKind(k)} testID={`ax-kind-${k}`} />
              ))}
            </Row>
            <T variant="small" testID="ax-rule">
              {ADDR_INFO[kind].rule}
            </T>
            <MonoTable label={`${ADDR_INFO[kind].name} program`} header={['#', 'Instruction', 'Effect']} rows={prog.code.map((x, i) => [String(i + 1), x.text, x.effect])} testID="ax-program" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The stack machine, step by step</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Stack after ${step.text}: ${(step.stack ?? []).join(', ') || 'empty'}.`}
            >
              <StackPicture step={step} before={before} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="just pushed" />
              <LegendItem color={c.secondary} mark="■" label="already there" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.text}: ${step.effect}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Fewer address fields make instructions shorter but programs longer: three-address code needs one instruction per operator, while a stack machine needs one per operand and operator, plus the POP.'}</T>
            <T variant="small">{'Zero-address code is the postfix form of the expression. On an accumulator machine, when both sides of an operator need work, one side is stored in a temporary cell; for − and ÷ that must be the right side.'}</T>
            <T variant="small">{'Load/store (RISC) machines reach memory only with LOAD and STORE, so each operand is read once and the result written once.'}</T>
            <T variant="caption" tone="faint">{'Memory references count operand reads and writes only, not instruction fetches. Registers are reused as soon as they are free; a compiler could order the work differently and sometimes use fewer. Operands are never overwritten.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="addrcode" />
      </Stack>
    </Screen>
  );
}
