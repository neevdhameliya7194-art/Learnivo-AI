import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { hrrnShow, parseHrrn, solveHrrn, type HrrnResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Five processes', text: 'A:0,3 B:2,6 C:4,4 D:6,5 E:8,2' },
  { label: 'Long job, short stream', text: 'L:0,3 X:1,6 S1:2,2 S2:4,2 S3:6,2 S4:8,2 S5:10,2 S6:12,2' },
  { label: 'Idle CPU and a tie', text: 'A:5,2 B:0,2 C:5,2' },
];
const show = hrrnShow;

function Timelines({ r, width, at }: { r: HrrnResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 560));
  const left = 44;
  const row = 40;
  const lanes = [
    { name: 'HRRN', run: r.run },
    { name: 'FCFS', run: r.fcfs },
    { name: 'SJF', run: r.sjf },
  ];
  const hi = Math.max(...lanes.map((l) => l.run.bars[l.run.bars.length - 1]!.end));
  const sx = (t: number) => left + (t / hi) * (w - left - 12);
  const base = lanes.length * row + 4;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * hi));
  return (
    <Svg width={w} height={base + 20}>
      <G>
        {[...new Set(ticks)].map((t) => (
          <G key={t}>
            <Line x1={sx(t)} y1={2} x2={sx(t)} y2={base} stroke={c.border} />
            <SvgText x={sx(t)} y={base + 14} fontSize={10} textAnchor={t === hi ? 'end' : 'middle'} fill={c.text}>
              {String(t)}
            </SvgText>
          </G>
        ))}
        {lanes.map((l, k) => (
          <G key={l.name}>
            <SvgText x={left - 6} y={k * row + 25} fontSize={10} fontWeight={k === 0 ? '700' : '400'} textAnchor="end" fill={c.text}>
              {l.name}
            </SvgText>
            {l.run.bars.map((b, i) => {
              const later = k === 0 && i > at;
              const col = k === 0 ? c.accent : c.secondary;
              return (
                <G key={b.name}>
                  <Rect x={sx(b.start)} y={k * row + 8} width={sx(b.end) - sx(b.start)} height={26} rx={3} fill={col} fillOpacity={later ? 0.06 : 0.25} stroke={k === 0 && i === at ? c.text : col} strokeWidth={k === 0 && i === at ? 2.2 : 1} strokeDasharray={later ? '3,3' : undefined} />
                  {later ? null : (
                    <SvgText x={(sx(b.start) + sx(b.end)) / 2} y={k * row + 25} fontSize={10} textAnchor="middle" fill={c.text}>
                      {b.name}
                    </SvgText>
                  )}
                </G>
              );
            })}
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function HrrnLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseHrrn(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HrrnResult>(() => solveHrrn(parseHrrn(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.procs)) setLast(solveHrrn(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.procs));
  const st = r.steps[s.index]!;

  return (
    <Screen title="Highest response ratio next" subtitle="Short jobs first, but a long job’s claim grows while it waits, so it is never left behind for good." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={text === ex.text} onPress={() => setText(ex.text)} testID={`hr-example-${i}`} />
              ))}
            </Row>
            <Input label="Processes, name:arrival,burst" value={text} onChangeText={setText} autoCorrect={false} testID="hr-procs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timelines. HRRN: ${r.run.bars.map((b) => `${b.name} ${b.start} to ${b.end}`).join(', ')}. FCFS order: ${r.fcfs.bars.map((b) => b.name).join(', ')}. SJF order: ${r.sjf.bars.map((b) => b.name).join(', ')}.`}
            >
              <Timelines r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="HRRN, up to this decision" />
              <LegendItem color={c.secondary} mark="■" label="The other two, for comparison" />
            </Row>
            <MonoTable label="Waiting processes at this decision" header={['Waiting', 'Waited', 'Burst', 'Ratio']} rows={st.ready.map((x) => [x.name === st.chosen ? `▶ ${x.name}` : x.name, String(x.waited), String(x.burst), show(x.ratio)])} testID="hr-ready" />
            <StepControls s={s} note={st.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Results</T>
            <MonoTable label="Times of each process under HRRN" header={['Process', 'Arrives', 'Burst', 'Finishes', 'Turnaround', 'Waits']} rows={r.procs.map((p, i) => [p.name, String(p.arrival), String(p.burst), String(r.run.finish[i]), String(r.run.turnaround[i]), String(r.run.waiting[i])])} testID="hr-table" />
            <MonoTable
              label="The three schedulers compared"
              header={['Scheduler', 'Mean wait', 'Mean turnaround', 'Longest wait']}
              rows={[
                { n: 'HRRN', x: r.run },
                { n: 'FCFS', x: r.fcfs },
                { n: 'SJF', x: r.sjf },
              ].map(({ n, x }) => [n, show(x.meanWaiting), show(x.meanTurnaround), String(x.maxWaiting)])}
              testID="hr-compare"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'response ratio = (time waited + burst) / burst\nCPU free?  run the largest ratio'}
            </T>
            <T variant="small">{'Every process starts at a ratio of 1. After waiting 4, a job of 2 is at 3 but a job of 8 is only at 1.5: short jobs climb faster. A long job still climbs, so it cannot starve, as it can under shortest job first.'}</T>
            <T variant="small">{'Shortest job first usually has a lower mean wait. HRRN gives up a little of that to shorten the longest wait.'}</T>
            <T variant="caption" tone="faint">
              {'Non-preemptive: once a process starts, it runs to the end. The burst is taken as known; real systems have to estimate it. Switching between processes is free here. Ties go to the earlier arrival, then to the order typed.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hrrn" />
      </Stack>
    </Screen>
  );
}
