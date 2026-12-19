import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { IRQ_LIMITS, parseInterrupts, solveInterrupts, type IrqMode, type IrqResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; chain: string; reqs: string; mode: IrqMode }[] = [
  { label: 'Three deep (nested)', chain: 'DISK NET KBD', reqs: 'KBD@0+4, NET@1+3, DISK@2+2', mode: 'nested' },
  { label: 'Same, not nested', chain: 'DISK NET KBD', reqs: 'KBD@0+4, NET@1+3, DISK@2+2', mode: 'nonnested' },
  { label: 'Repeated keyboard', chain: 'DISK NET KBD', reqs: 'KBD@1+2, KBD@2+2, DISK@3+3, NET@4+1', mode: 'nested' },
  { label: 'Slow printer', chain: 'TIMR DISK PRN', reqs: 'PRN@0+6, TIMR@2+1, DISK@3+2, TIMR@6+1', mode: 'nested' },
];

const MODES: { id: IrqMode; label: string }[] = [
  { id: 'nested', label: 'Nested' },
  { id: 'nonnested', label: 'Not nested' },
];

/** One lane per device plus the main program; a column per time unit. */
function Timeline({ r, at, width }: { r: IrqResult; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 520);
  const lanes = [...r.input.chain, 'MAIN'];
  const labelW = 44;
  const laneH = 24;
  const top = 16;
  const cols = r.rows.length;
  const cw = (w - labelW - 4) / cols;
  const h = top + lanes.length * laneH + 4;
  const laneOf = (label: string) => (label === 'main' ? lanes.length - 1 : lanes.indexOf(label.replace(/\(\d+\)$/, '')));
  const step = cols <= 20 ? 1 : cols <= 40 ? 5 : 10;
  return (
    <Svg width={w} height={h}>
      <G>
        {lanes.map((l, i) => (
          <G key={l}>
            <SvgText x={2} y={top + i * laneH + 16} fontSize={10} fill={c.text}>
              {l}
            </SvgText>
            <Line x1={labelW} y1={top + (i + 1) * laneH} x2={w - 2} y2={top + (i + 1) * laneH} stroke={c.border} strokeWidth={1} />
          </G>
        ))}
        {Array.from({ length: Math.floor(cols / step) + 1 }, (_, k) => k * step).map((t) => (
          <SvgText key={t} x={labelW + t * cw} y={10} fontSize={9} fill={c.text} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
        {r.rows.map((row) => (
          <G key={row.t}>
            {row.stack.slice(0, -1).map((s) => (
              <Rect key={s} x={labelW + row.t * cw} y={top + laneOf(s) * laneH + 5} width={Math.max(1, cw - 1)} height={laneH - 10} fill={c.secondary} fillOpacity={0.18} stroke={c.secondary} strokeWidth={0.5} />
            ))}
            {row.pending.map((s) => (
              <Rect key={s} x={labelW + row.t * cw} y={top + laneOf(s) * laneH + 9} width={Math.max(1, cw - 1)} height={laneH - 18} fill={c.danger} fillOpacity={0.35} />
            ))}
            <Rect x={labelW + row.t * cw} y={top + laneOf(row.running) * laneH + 3} width={Math.max(1, cw - 1)} height={laneH - 6} fill={row.running === 'main' ? c.textMuted : c.accent} fillOpacity={row.running === 'main' ? 0.3 : 0.65} />
          </G>
        ))}
        {r.served.map((s) => (
          <Line key={s.label} x1={labelW + s.arrival * cw} y1={top + laneOf(s.label) * laneH + 1} x2={labelW + s.arrival * cw} y2={top + (laneOf(s.label) + 1) * laneH - 1} stroke={c.text} strokeWidth={2} />
        ))}
        <Rect x={labelW + at * cw - 1} y={top - 2} width={cw + 1} height={lanes.length * laneH + 4} fill="none" stroke={c.text} strokeWidth={1.5} strokeDasharray="3,2" />
      </G>
    </Svg>
  );
}

export default function InterruptsLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [chain, setChain] = useState(e0.chain);
  const [reqs, setReqs] = useState(e0.reqs);
  const [mode, setMode] = useState<IrqMode>(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseInterrupts(chain, reqs, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IrqResult>(() => solveInterrupts(parseInterrupts(e0.chain, e0.reqs, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInterrupts(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Interrupt priority and nesting" subtitle="Devices on a daisy chain interrupt the CPU: watch higher priorities break into running routines, the stack of saved states, and who waits." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={chain === e.chain && reqs === e.reqs && mode === e.mode}
                  onPress={() => {
                    setChain(e.chain);
                    setReqs(e.reqs);
                    setMode(e.mode);
                  }}
                  testID={`irq-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`irq-mode-${m.id}`} />
              ))}
            </Row>
            <Input label={`Daisy chain, highest priority first (up to ${IRQ_LIMITS.maxDevices} devices)`} value={chain} onChangeText={setChain} autoCapitalize="characters" autoCorrect={false} testID="irq-chain" />
            <Input label="Requests: device@arrival+routine length" value={reqs} onChangeText={setReqs} autoCapitalize="characters" autoCorrect={false} testID="irq-reqs" />
            <T variant="caption" tone="faint">{`Up to ${IRQ_LIMITS.maxRequests} requests, arriving at 0 to ${IRQ_LIMITS.maxArrival}, each routine 1 to ${IRQ_LIMITS.maxLength} time units.`}</T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="irq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="irq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline: ${r.rows.map((x) => `${x.t} ${x.running}`).join(', ')}. Now at time ${row.t}.`}
            >
              <Timeline r={r} at={row.t} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Routine running" />
              <LegendItem color={c.secondary} mark="□" label="Interrupted, on the stack" />
              <LegendItem color={c.danger} mark="■" label="Requested, waiting" />
              <LegendItem color={c.textMuted} mark="■" label="Main program" />
              <LegendItem color={c.text} mark="|" label="Request arrives" />
            </Row>
            <T variant="small" testID="irq-stack">
              {`Time ${row.t} to ${row.t + 1}: running ${row.running === 'main' ? 'the main program' : row.running}. Stack (bottom first): ${row.stack.length ? row.stack.join(', ') : 'empty'}. Waiting: ${row.pending.join(', ') || 'none'}.`}
            </T>
            <StepControls s={s} note={`t = ${row.t}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every request</T>
            <MonoTable
              label="Start, finish and wait of every request"
              header={['Request', 'Prio', 'Arrives', 'Starts', 'Ends', 'Wait', 'Cut']}
              rows={r.served.map((x) => [x.label, String(x.priority), String(x.arrival), String(x.start), String(x.finish), String(x.wait), String(x.interrupted)])}
              testID="irq-table"
            />
            <T variant="caption" tone="faint">{'Prio 1 is the highest (nearest the CPU on the chain). Cut: how many times a higher request interrupted the routine.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'In a daisy chain the acknowledge signal passes from the CPU through each device in turn, so the device nearest the CPU wins when several request at once.'}</T>
            <T variant="small">{'With nesting, a routine re-enables interrupts so a higher-priority device can break in; the CPU pushes the interrupted state (PC, flags, registers) on the stack and pops it on return. Equal or lower priorities wait.'}</T>
            <T variant="small">{'Without nesting, a long low-priority routine delays even the most urgent device: that wait is the interrupt latency nesting is meant to cut.'}</T>
            <T variant="caption" tone="faint">
              {'Saving and restoring state is taken as instant, and the CPU checks for requests only at whole time units. Real controllers also mask, vector and edge-trigger requests.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="interrupts" />
      </Stack>
    </Screen>
  );
}
