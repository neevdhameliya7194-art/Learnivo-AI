import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseMem, solveMem, type MemFrame, type MemResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; p: string[] }[] = [
  { label: 'Store, then load', p: ['x = 1; r1 = y', 'y = 1; r2 = x', '', ''] },
  { label: 'With fences', p: ['x = 1; fence; r1 = y', 'y = 1; fence; r2 = x', '', ''] },
  { label: 'Message and flag', p: ['x = 5; y = 1', 'r1 = y; r2 = x', '', ''] },
  { label: 'Own store first', p: ['x = 1; r1 = x; r2 = y', 'y = 1; r3 = y; r4 = x', '', ''] },
  { label: 'Two readers', p: ['x = 1', 'y = 1', 'r1 = x; r2 = y', 'r3 = y; r4 = x'] },
];

/** The processors with their programs and store buffers, and the shared memory below. */
function Machine({ r, frame, width }: { r: MemResult; frame: MemFrame; width: number }) {
  const { c } = useTheme();
  const { programs } = r.input;
  const n = programs.length;
  const gap = 8;
  const w = (width - gap * (n - 1)) / n;
  const rows = Math.max(...programs.map((p) => p.length));
  const slots = Math.max(1, ...programs.map((p) => p.filter((o) => o.kind === 'store').length));
  const small = n > 2 ? 12 : 14;
  const code = 26;
  const buf = code + rows * 22 + 26;
  const cell = 22;
  const mem = buf + slots * cell + 30;
  const mw = Math.min(90, (width - 20) / r.vars.length);
  const memLeft = (width - mw * r.vars.length) / 2;
  return (
    <Svg width={width} height={mem + 60}>
      {programs.map((ops, p) => {
        const x = p * (w + gap);
        const active = frame.who === p;
        return (
          <G key={p}>
            <Rect x={x + 1} y={1} width={w - 2} height={mem - 28} rx={10} fill={c.cardAlt} stroke={active ? c.accent : c.border} strokeWidth={active ? 2.5 : 1} />
            <SvgText x={x + w / 2} y={18} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`P${p + 1}`}
            </SvgText>
            {ops.map((op, i) => {
              const done = i < frame.pc[p]!;
              const got = op.kind === 'load' && done ? ` → ${frame.regs[op.reg]}` : '';
              return (
                <G key={i}>
                  {done ? <Rect x={x + 6} y={code + i * 22} width={w - 12} height={20} rx={5} fill={c.accent} fillOpacity={0.16} /> : null}
                  <SvgText x={x + (n > 2 ? 9 : 14)} y={code + i * 22 + 15} fontSize={small} fontWeight={done ? '700' : '400'} fill={c.text}>
                    {op.text + got}
                  </SvgText>
                </G>
              );
            })}
            <SvgText x={x + w / 2} y={buf - 7} fontSize={11} textAnchor="middle" fill={c.text}>
              store buffer
            </SvgText>
            {Array.from({ length: slots }, (_, i) => {
              const e = frame.buffers[p]![i];
              return (
                <G key={i}>
                  <Rect x={x + w * 0.16} y={buf + i * cell} width={w * 0.68} height={cell - 2} rx={4} fill={c.warning} fillOpacity={e ? 0.28 : 0} stroke={e ? c.warning : c.textMuted} strokeWidth={e ? 1.5 : 0.7} strokeDasharray={e ? undefined : '3,3'} />
                  {e ? (
                    <SvgText x={x + w / 2} y={buf + i * cell + 15} fontSize={small} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {`${e.v} = ${e.value}`}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
            <Line x1={x + w / 2} y1={mem - 27} x2={x + w / 2} y2={mem} stroke={c.textMuted} strokeWidth={2} />
          </G>
        );
      })}
      <Line x1={w / 2} y1={mem} x2={width - w / 2} y2={mem} stroke={c.textMuted} strokeWidth={2} />
      {r.vars.map((v, i) => (
        <G key={v}>
          <Rect x={memLeft + i * mw + 3} y={mem + 6} width={mw - 6} height={30} rx={6} fill={c.secondary} fillOpacity={0.22} stroke={c.secondary} strokeWidth={1.5} />
          <SvgText x={memLeft + i * mw + mw / 2} y={mem + 26} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`${v} = ${frame.memory[v]}`}
          </SvgText>
        </G>
      ))}
      <SvgText x={width / 2} y={mem + 53} fontSize={12} textAnchor="middle" fill={c.text}>
        shared memory
      </SvgText>
    </Svg>
  );
}

export default function MemoryBufferLab() {
  const { c } = useTheme();
  const [p, setP] = useState(EXAMPLES[0]!.p);
  const [chosen, setChosen] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseMem(p);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MemResult>(() => solveMem(parseMem(EXAMPLES[0]!.p).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveMem(parsed.values));
    setChosen(0);
  }
  const r = last;
  const o = r.outcomes[Math.min(chosen, r.outcomes.length - 1)]!;
  const s = useStepper(o.frames.length, o);
  const frame = o.frames[s.index]!;

  return (
    <Screen title="Store buffers and memory order" subtitle="Why two processors can both read old values, and what a fence does." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={x.p.join('|') === p.join('|')} onPress={() => setP(x.p)} testID={`sb-example-${i}`} />
              ))}
            </Row>
            {[0, 1, 2, 3].map((i) => (
              <Input key={i} label={i < 2 ? `Program of P${i + 1}` : `Program of P${i + 1} (may stay empty)`} value={p[i]!} onChangeText={(v) => setP(p.map((x, j) => (j === i ? v : x)))} autoCapitalize="none" autoCorrect={false} testID={`sb-p${i + 1}`} />
            ))}
            <T variant="caption" tone="faint">
              Shared variables x, y, z start at 0. Store: x = 1. Load into a register: r1 = y. Or: fence. Put ; between instructions.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.notes.map((n, i) => (
              <T key={i} variant="small" testID="sb-note">
                {n}
              </T>
            ))}
            <T variant="smallStrong">Choose a result to see how it happens. ● needs store buffers.</T>
            <Row wrap gap={space.xs}>
              {r.outcomes.map((x, i) => (
                <Chip key={x.text} label={x.sc ? x.text : `● ${x.text}`} selected={x === o} onPress={() => setChosen(i)} testID={`sb-outcome-${i}`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sb-run">{`${o.text}: ${o.sc ? 'possible without buffers' : 'only with store buffers'}`}</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.input.programs.map((_, i) => `P${i + 1} has done ${frame.pc[i]} of ${r.input.programs[i]!.length} instructions${frame.buffers[i]!.length ? ` and ${frame.buffers[i]!.map((b) => `${b.v} = ${b.value}`).join(', ')} waits in its buffer` : ''}.`).join(' ')} Memory: ${r.vars.map((v) => `${v} = ${frame.memory[v]}`).join(', ')}.`}>
              <Machine r={r} frame={frame} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="✓" label="done" />
              <LegendItem color={c.warning} mark="…" label="store that still waits" />
              <LegendItem color={c.secondary} mark="M" label="shared memory" />
            </Row>
            <StepControls s={s} note={frame.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Sequential consistency: the result is as if all instructions ran one after another in some order that keeps the order of each program.</T>
            <T variant="small">A store takes long, so a processor puts it into a buffer and goes on. A later load of another variable can then finish first. This is the only change of order on x86 processors (total store order, TSO).</T>
            <T variant="small">Peterson’s algorithm needs “I store my flag, then I read yours”. Without a fence both can read 0 and both enter. Locks and atomic operations of a language contain the needed fences.</T>
            <T variant="caption" tone="faint">
              ARM, RISC-V and compilers may change the order in more ways, which this lab does not show. In a run without buffers every store is drawn as going straight to the memory. For each result one shortest run is shown; there can be others.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="membuf" />
      </Stack>
    </Screen>
  );
}
