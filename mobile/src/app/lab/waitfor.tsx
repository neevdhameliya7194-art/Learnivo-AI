import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseWaitFor, solveWaitFor, type WaitForResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  holds: string;
  waits: string;
}

const EXAMPLES: Example[] = [
  { label: 'Cycle of three', holds: 'P1: R1, P2: R2, P3: R3, P4: R4', waits: 'P1: R2, P2: R3, P3: R1, P4: R1' },
  { label: 'Chain, no cycle', holds: 'P1: R1, P2: R2, P3: R3, P4: R4', waits: 'P1: R2, P2: R3, P4: R3' },
  { label: 'Two apart', holds: 'P1: R1, P2: R2, P3: R3, P5: R5', waits: 'P1: R5, P2: R3, P3: R2' },
];

/** Processes on a ring; an arrow Pi → Pj means Pi waits for a resource Pj holds. */
function Graph({ r, finished, width }: { r: WaitForResult; finished: string[]; width: number }) {
  const { c } = useTheme();
  const n = r.processes.length;
  const h = 250;
  const cx = width / 2;
  const cy = h / 2;
  const ring = Math.min(width / 2 - 34, h / 2 - 30);
  const rad = 18;
  const pos = (p: string) => {
    const i = r.processes.indexOf(p);
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: cx + ring * Math.cos(a), y: cy + ring * Math.sin(a) };
  };
  const onCycle = (a: string, b: string) => r.cycle.some((p, k) => p === a && r.cycle[k + 1] === b);
  const end = finished.length === r.order.length;
  const colour = (p: string) => (finished.includes(p) ? c.accent : !end ? c.secondary : r.behind.includes(p) ? c.warning : r.deadlocked.includes(p) ? c.danger : c.secondary);
  return (
    <Svg width={width} height={h}>
      <G>
        {r.edges.map((e) => {
          const a = pos(e.from);
          const b = pos(e.to);
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / len;
          const uy = (b.y - a.y) / len;
          // Two-way edges are drawn side by side.
          const both = r.edges.some((f) => f.from === e.to && f.to === e.from);
          const ox = both ? -uy * 5 : 0;
          const oy = both ? ux * 5 : 0;
          const x1 = a.x + ux * rad + ox;
          const y1 = a.y + uy * rad + oy;
          const x2 = b.x - ux * (rad + 2) + ox;
          const y2 = b.y - uy * (rad + 2) + oy;
          const done = finished.includes(e.from);
          const col = done ? c.textFaint : onCycle(e.from, e.to) && end ? c.danger : c.text;
          const head = `${x2},${y2} ${x2 - 9 * ux - 4.5 * uy},${y2 - 9 * uy + 4.5 * ux} ${x2 - 9 * ux + 4.5 * uy},${y2 - 9 * uy - 4.5 * ux}`;
          return (
            <G key={`${e.from}-${e.to}-${e.resource}`}>
              <Line x1={x1} y1={y1} x2={x2 - 6 * ux} y2={y2 - 6 * uy} stroke={col} strokeWidth={2} strokeDasharray={done ? '4 4' : undefined} />
              <Polygon points={head} fill={col} />
              <SvgText x={(x1 + x2) / 2 + ox * 2 - uy * 8} y={(y1 + y2) / 2 + oy * 2 + ux * 8 + 4} fontSize={11} fill={c.text} textAnchor="middle">
                {e.resource}
              </SvgText>
            </G>
          );
        })}
        {r.processes.map((p) => {
          const { x, y } = pos(p);
          return (
            <G key={p}>
              <Circle cx={x} cy={y} r={rad} fill={colour(p)} fillOpacity={0.22} stroke={colour(p)} strokeWidth={2} />
              <SvgText x={x} y={y + 4} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {p}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function WaitForLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [holds, setHolds] = useState(e0.holds);
  const [waits, setWaits] = useState(e0.waits);
  const [width, setWidth] = useState(320);
  const parsed = parseWaitFor(holds, waits);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WaitForResult>(() => solveWaitFor(parseWaitFor(e0.holds, e0.waits).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWaitFor(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Deadlock detection" subtitle="Build the wait-for graph from who holds and who waits for each resource, then reduce it to find a cycle and every deadlocked process." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={holds === e.holds && waits === e.waits}
                  onPress={() => {
                    setHolds(e.holds);
                    setWaits(e.waits);
                  }}
                  testID={`wf-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Holds (process: resources), such as P1: R1, P2: R2 R3" value={holds} onChangeText={setHolds} autoCapitalize="characters" autoCorrect={false} testID="wf-holds" />
            <Input label="Waits for (process: resources)" value={waits} onChangeText={setWaits} autoCapitalize="characters" autoCorrect={false} testID="wf-waits" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Wait-for graph</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Wait-for graph: ${r.edges.length ? r.edges.map((e) => `${e.from} waits for ${e.to} (${e.resource})`).join(', ') : 'no edges'}. Finished so far: ${step.finished.join(', ') || 'none'}.`}
            >
              <Graph r={r} finished={step.finished} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="✓" label="Finished" />
              <LegendItem color={c.secondary} mark="…" label="Not finished yet" />
              <LegendItem color={c.danger} mark="↻" label="On the cycle" />
              <LegendItem color={c.warning} mark="!" label="Stuck behind the cycle" />
            </Row>
            <MonoTable
              label="Wait-for edges: who waits for whom, and for which resource"
              header={['Waiting', 'For', 'Resource']}
              rows={r.edges.length ? r.edges.map((e) => [e.from, e.to, e.resource]) : [['—', '—', '—']]}
              testID="wf-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Wait-for graph: draw Pi → Pj when Pi waits for a resource that Pj holds. It is the resource-allocation graph with the resource nodes taken out.'}</T>
            <T variant="small">{'With one instance of each resource, a cycle in the wait-for graph means deadlock, and no cycle means no deadlock. Finding a cycle takes O(n²) for n processes.'}</T>
            <T variant="small">{'Detection only finds the deadlock. Recovery then aborts a process on the cycle or takes a resource back (pre-emption), choosing a victim by cost.'}</T>
            <T variant="caption" tone="faint">
              {'Every resource here has a single instance. With several instances a cycle is necessary but not enough, so use the matrix detection algorithm (like the Banker’s safety check) instead.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="waitfor" />
      </Stack>
    </Screen>
  );
}
