import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { ADDR_MODES, parseAddrMode, showAddr, solveAddrMode, type AddrModeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two-word LOAD', a: '300', pc: '102', r1: '250', xr: '40', memory: '249: 17, 250: 64, 300: 420, 340: 88, 402: 11, 420: 905', mode: 'indirect' },
  { label: 'Walking an array', a: '1000', pc: '20', r1: '1003', xr: '3', memory: '1000: 5, 1001: 8, 1002: 13, 1003: 21', mode: 'indexed' },
  { label: 'Branch back', a: '−6', pc: '60', r1: '0', xr: '0', memory: '54: 77, 60: 12', mode: 'relative' },
];

type Source = 'A' | 'PC' | 'R1' | 'XR';
const SOURCES: Source[] = ['A', 'PC', 'R1', 'XR'];

function sourcesOf(id: string): Source[] {
  if (id === 'immediate' || id === 'direct' || id === 'indirect') return ['A'];
  if (id === 'relative') return ['PC', 'A'];
  if (id === 'indexed') return ['XR', 'A'];
  return ['R1'];
}

/** Registers on the left, memory words on the right, and the path the processor follows. */
function Diagram({ r, width }: { r: AddrModeResult; width: number }) {
  const { c } = useTheme();
  const ch = r.chosen;
  const listed = new Map(r.input.memory.map((w) => [w.addr, w.value]));
  const addrs = [...new Set([...r.input.memory.map((w) => w.addr), ...ch.reads.filter((x) => x >= 0)])].sort((x, y) => x - y);
  const cellH = 26;
  const top = 22;
  const h = Math.max(top + addrs.length * cellH + 12, top + SOURCES.length * 40 + 10);
  const regX = 8;
  const regW = 92;
  const memW = Math.min(150, width * 0.42);
  const memX = width - memW - 34;
  const cellY = (addr: number) => top + addrs.indexOf(addr) * cellH;
  const regY = (k: number) => top + k * 40;
  const values: Record<Source, number> = { A: r.input.a, PC: r.input.pc, R1: r.input.r1, XR: r.input.xr };
  const used = sourcesOf(ch.id);
  const operandCell = ch.ea;
  const target = ch.invalid ? undefined : ch.reads[0];
  return (
    <Svg width={width} height={h}>
      <SvgText x={regX} y={13} fontSize={11} fontWeight="700" fill={c.text}>
        Registers and field
      </SvgText>
      <SvgText x={memX} y={13} fontSize={11} fontWeight="700" fill={c.text}>
        Memory
      </SvgText>
      {SOURCES.map((sname, k) => {
        const on = used.includes(sname);
        const isOperand = (ch.id === 'immediate' && sname === 'A') || (ch.id === 'register' && sname === 'R1');
        return (
          <G key={sname}>
            <Rect x={regX} y={regY(k)} width={regW} height={30} rx={6} fill={isOperand ? c.accent : on ? c.secondary : c.card} fillOpacity={isOperand ? 0.3 : on ? 0.2 : 1} stroke={on || isOperand ? (isOperand ? c.accent : c.secondary) : c.textFaint} strokeWidth={on || isOperand ? 2 : 1} />
            <SvgText x={regX + 8} y={regY(k) + 19} fontSize={11} fontWeight="700" fill={c.text}>
              {`${sname} = ${showAddr(values[sname])}`}
            </SvgText>
          </G>
        );
      })}
      {addrs.map((addr) => {
        const isOp = addr === operandCell;
        const isPtr = ch.id === 'indirect' && addr === ch.reads[0] && addr !== operandCell;
        return (
          <G key={addr}>
            <Rect x={memX} y={cellY(addr)} width={memW} height={cellH - 4} rx={4} fill={isOp ? c.accent : isPtr ? c.secondary : c.card} fillOpacity={isOp ? 0.3 : isPtr ? 0.2 : 1} stroke={isOp ? c.accent : isPtr ? c.secondary : c.textFaint} strokeWidth={isOp || isPtr ? 2 : 1} />
            <SvgText x={memX + 6} y={cellY(addr) + 15} fontSize={10} fill={c.text}>
              {`${showAddr(addr)}: ${showAddr(listed.get(addr) ?? 0)}${listed.has(addr) ? '' : ' (not listed)'}`}
            </SvgText>
          </G>
        );
      })}
      {target !== undefined ? (
        <G>
          <Line x1={regX + regW} y1={regY(SOURCES.indexOf(used[0]!)) + 15} x2={memX - 8} y2={cellY(target) + 11} stroke={c.secondary} strokeWidth={2} />
          <Polygon points={`${memX - 1},${cellY(target) + 11} ${memX - 10},${cellY(target) + 6} ${memX - 10},${cellY(target) + 16}`} fill={c.secondary} />
        </G>
      ) : null}
      {!ch.invalid && ch.id === 'indirect' && ch.reads[1] !== undefined && ch.reads[1] !== ch.reads[0] ? (
        <G>
          <Path d={`M ${memX + memW} ${cellY(ch.reads[0]!) + 11} C ${memX + memW + 30} ${cellY(ch.reads[0]!) + 11} ${memX + memW + 30} ${cellY(ch.reads[1]!) + 11} ${memX + memW + 6} ${cellY(ch.reads[1]!) + 11}`} stroke={c.accent} strokeWidth={2} fill="none" />
          <Polygon points={`${memX + memW},${cellY(ch.reads[1]!) + 11} ${memX + memW + 9},${cellY(ch.reads[1]!) + 6} ${memX + memW + 9},${cellY(ch.reads[1]!) + 16}`} fill={c.accent} />
        </G>
      ) : null}
    </Svg>
  );
}

export default function AddrModeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [pc, setPc] = useState(e0.pc);
  const [r1, setR1] = useState(e0.r1);
  const [xr, setXr] = useState(e0.xr);
  const [memory, setMemory] = useState(e0.memory);
  const [mode, setMode] = useState(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseAddrMode(a, pc, r1, xr, memory, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AddrModeResult>(() => solveAddrMode(parseAddrMode(e0.a, e0.pc, e0.r1, e0.xr, e0.memory, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAddrMode(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 70 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Addressing modes" subtitle="Where the operand of an instruction comes from: the effective address and the value loaded in nine addressing modes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && pc === e.pc && r1 === e.r1 && xr === e.xr && memory === e.memory && mode === e.mode}
                  onPress={() => {
                    setA(e.a);
                    setPc(e.pc);
                    setR1(e.r1);
                    setXr(e.xr);
                    setMemory(e.memory);
                    setMode(e.mode);
                  }}
                  testID={`am-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Address field A', a, setA, 'am-a')}
              {field('PC (next instruction)', pc, setPc, 'am-pc')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('R1', r1, setR1, 'am-r1')}
              {field('Index register XR', xr, setXr, 'am-xr')}
            </Row>
            <Input label="Memory words (address: value, separated by commas)" value={memory} onChangeText={setMemory} autoCorrect={false} testID="am-memory" />
            <Row wrap gap={space.xs}>
              {ADDR_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`am-mode-${m.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="am-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="am-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="am-rule">
              {`Rule: ${r.chosen.rule}`}
            </T>
            <T variant="small" testID="am-working">
              {r.chosen.working}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Following the address</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.chosen.name} addressing. ${r.chosen.working}.`}
            >
              <Diagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▭" label="Used to find the address" />
              <LegendItem color={c.accent} mark="▭" label="Where the operand is" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All nine modes</T>
            <MonoTable label="Effective address and operand in every mode" header={['Mode', 'EA', 'Operand', 'R1 after']} rows={r.rows.map((x) => (x.invalid ? [x.name, showAddr(x.ea!), 'invalid', '—'] : [x.name, x.ea === null ? '—' : showAddr(x.ea), showAddr(x.operand), showAddr(x.r1After)]))} testID="am-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The effective address (EA) is where the operand is in memory. Immediate and register modes need no memory access for the operand; indirect needs two.'}</T>
            <T variant="small">{'Relative addressing adds A to the PC, which already points at the next instruction. Indexed adds A to XR, which suits arrays; autoincrement and autodecrement step through them.'}</T>
            <T variant="caption" tone="faint">
              {'One word per address and memory that is not listed holds 0. Real processors differ in word size, byte addressing and when the PC is updated.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="addrmode" />
      </Stack>
    </Screen>
  );
}
