import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { HWT_POLICIES, hwtName, parseHwt, solveHwt, type HwtPolicy, type HwtRun } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two threads', width: '4', threads: '2 1 -3 2\n3 -1 2 1', long: '3', penalty: '1' },
  { label: 'Four threads', width: '4', threads: '2 3 -4 1 2\n1 1 -2 4\n3 -5 2 1\n2 -1 2 -1 2', long: '3', penalty: '2' },
  { label: 'Long cache misses', width: '4', threads: '3 2 -9 4 1\n2 4 -8 3 2', long: '5', penalty: '2' },
  { label: 'One thread', width: '4', threads: '2 1 -2 3 1', long: '3', penalty: '1' },
];

const ROW = 20;

/** Time runs to the right, the slots of one cycle are stacked; long runs go on in the next line. */
function Slots({ run, issue, width }: { run: HwtRun; issue: number; width: number }) {
  const { c } = useTheme();
  const tones = [c.accent, c.secondary, c.warning, c.danger];
  const left = 4;
  const per = Math.max(8, Math.floor((width - left - 2) / ROW));
  const lines = Math.ceil(run.cycles / per);
  const lineH = issue * ROW + 26;
  return (
    <Svg width={width} height={lines * lineH}>
      {run.grid.map((row, t) => {
        const x = left + (t % per) * ROW;
        const y = 16 + Math.floor(t / per) * lineH;
        return (
          <G key={t}>
            {t === 0 || (t + 1) % 5 === 0 ? (
              <SvgText x={x + ROW / 2} y={y - 4} fontSize={11} textAnchor="middle" fill={c.text}>
                {String(t + 1)}
              </SvgText>
            ) : null}
            {row.map((v, k) => (
              <G key={k}>
                <Rect x={x} y={y + k * ROW} width={ROW - 2} height={ROW - 2} rx={3} fill={v < 0 ? c.cardAlt : tones[v]!} fillOpacity={v < 0 ? 1 : 0.24} stroke={v < 0 ? c.border : tones[v]!} strokeWidth={1} />
                {v >= 0 || run.changing[t] ? (
                  <SvgText x={x + ROW / 2 - 1} y={y + k * ROW + 13} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {v < 0 ? '×' : hwtName(v)}
                  </SvgText>
                ) : null}
              </G>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

export default function HwThreadsLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [policy, setPolicy] = useState<HwtPolicy>('smt');
  const [width, setWidth] = useState(320);
  const parsed = parseHwt(f.width, f.threads, f.long, f.penalty);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveHwt(parseHwt(e0.width, e0.threads, e0.long, e0.penalty).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveHwt(parsed.values));
  const run = r.runs[policy];
  const { input } = r;
  const tones = [c.accent, c.secondary, c.warning, c.danger];
  const rule = {
    one: 'Thread A runs to its end, then B. Every stall leaves the whole core empty.',
    coarse: `The core stays with a thread until it meets a stall of ${input.long} or more cycles, or ends. Then it changes to another ready thread, which costs ${input.penalty} cycle${input.penalty === 1 ? '' : 's'}. Shorter stalls are waited out.`,
    fine: 'In every cycle the next ready thread in the circle A, B, … gets all slots. Threads that stall are skipped.',
    smt: 'All ready threads may issue in the same cycle. A fills slots first, then B, and so on. A group that does not fit is split.',
  }[policy];

  return (
    <Screen title="Hardware multithreading" subtitle="A stalled thread leaves the core empty. Other threads can use those cycles." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`ht-example-${i}`} />
              ))}
            </Row>
            <Input label="One thread per line: instructions per cycle, −3 = 3 stall cycles" value={f.threads} onChangeText={(threads) => setF({ ...f, threads })} multiline autoCorrect={false} testID="ht-threads" />
            <Input label="Slots per cycle (issue width)" value={f.width} onChangeText={(v) => setF({ ...f, width: v })} keyboardType="number-pad" testID="ht-width" />
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Input label="Coarse: long stall from" value={f.long} onChangeText={(v) => setF({ ...f, long: v })} keyboardType="number-pad" testID="ht-long" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Coarse: cost of a change" value={f.penalty} onChangeText={(v) => setF({ ...f, penalty: v })} keyboardType="number-pad" testID="ht-penalty" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ht-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {HWT_POLICIES.map((p) => (
                <Chip key={p.id} label={p.name} selected={p.id === policy} onPress={() => setPolicy(p.id)} testID={`ht-policy-${p.id}`} />
              ))}
            </Row>
            <T variant="h3" testID="ht-answer" accessibilityLiveRegion="polite">
              {run.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${run.name}, cycle by cycle: ${run.grid.map((row, t) => `${t + 1}: ${row.filter((v) => v >= 0).map(hwtName).join(' ') || 'empty'}`).join('; ')}.`}
            >
              <Slots run={run} issue={input.width} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              {input.threads.map((_, i) => (
                <LegendItem key={i} color={tones[i]!} mark={hwtName(i)} label={`thread ${hwtName(i)}`} />
              ))}
              {run.changing.includes(true) ? <LegendItem color={c.textMuted} mark="×" label="changing the thread" /> : null}
            </Row>
            <T variant="small">{rule}</T>
            <T variant="small" tone="muted" testID="ht-waste">
              {`Empty slots: ${run.vertical} in cycles with nothing at all (vertical waste) and ${run.horizontal} beside other instructions (horizontal waste).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All four compared</T>
            <MonoTable
              label="Cycles, instructions per cycle and wasted slots for the four ways"
              header={['', 'cycles', 'IPC', 'vert.', 'horiz.']}
              rows={HWT_POLICIES.map(({ id, name }) => [id === 'one' ? 'One by one' : name.replace('-grained', ''), String(r.runs[id].cycles), r.runs[id].ipc.toFixed(2), String(r.runs[id].vertical), String(r.runs[id].horizontal)])}
              testID="ht-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'IPC = instructions / cycles\nslots = width × cycles\n      = used + vertical + horizontal'}
            </T>
            <T variant="small">Coarse-grained and fine-grained multithreading fill empty cycles. They cannot fill the free slots beside a small group, because one cycle belongs to one thread.</T>
            <T variant="small">SMT fills both. Intel calls it Hyper-Threading: one core looks like two to the operating system.</T>
            <T variant="small">Each thread needs its own registers and program counter. Caches and execution units are shared.</T>
            <T variant="small">Multithreading raises the work done per second. A single thread does not get faster, and it can get slower when others take its slots.</T>
            <T variant="caption" tone="faint">
              A simple model: the groups and stalls are given and do not change when threads share the caches. Every slot can take every instruction. Real SMT cores choose the thread by other rules, for example the one with the fewest waiting instructions.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hwthreads" />
      </Stack>
    </Screen>
  );
}
