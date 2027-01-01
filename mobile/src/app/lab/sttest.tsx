import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { STTEST_EXAMPLES, parseStTest, solveStTest, type StTestResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** One frame per state reached while running the student's tests, in order. */
interface Frame {
  test: number;
  step: number;
  state: string;
  /** The transition just taken, or null at the start of a test. */
  via: string | null;
  note: string;
}

function framesOf(r: StTestResult): Frame[] {
  const frames: Frame[] = [];
  r.runs.forEach((run, k) => {
    frames.push({ test: k + 1, step: 0, state: r.start, via: null, note: `Test ${k + 1} starts in ${r.start}.` });
    run.path.forEach((id, j) => {
      const t = r.input.transitions.find((x) => x.id === id)!;
      frames.push({ test: k + 1, step: j + 1, state: t.to, via: id, note: `Test ${k + 1}, event ${j + 1}: ${t.from} --${t.event}--> ${t.to} (${t.id}).` });
    });
    if (run.stoppedAt !== null) {
      const at = run.states.at(-1)!;
      frames.push({ test: k + 1, step: run.stoppedAt, state: at, via: null, note: run.note });
    }
  });
  return frames.length ? frames : [{ test: 0, step: 0, state: r.start, via: null, note: 'No tests yet: type some event sequences to step through them.' }];
}

const NODE_H = 26;
const nodeW = (name: string) => Math.max(46, name.length * 7 + 14);

/** Distance from a box centre to its edge along the unit direction (dx, dy). */
function edgeDist(name: string, dx: number, dy: number) {
  const hw = nodeW(name) / 2 + 2;
  const hh = NODE_H / 2 + 2;
  return Math.min(Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity);
}

function Arrowhead({ x, y, ux, uy, color }: { x: number; y: number; ux: number; uy: number; color: string }) {
  const s = 7;
  const pts = [
    [x, y],
    [x - ux * s - uy * s * 0.55, y - uy * s + ux * s * 0.55],
    [x - ux * s + uy * s * 0.55, y - uy * s - ux * s * 0.55],
  ];
  return <Polygon points={pts.map((p) => p.join(',')).join(' ')} fill={color} />;
}

/** States on a circle, transitions as curved arrows; covered ones in the accent colour. */
function StateDiagram({ r, frame, width }: { r: StTestResult; frame: Frame; width: number }) {
  const { c } = useTheme();
  const W = Math.max(280, Math.min(width, 520));
  const H = Math.round(W * 0.85);
  const cx = W / 2;
  const cy = H / 2;
  const n = r.states.length;
  // Leave room round the circle for the widest state and for self-loops drawn outside it.
  const loops = r.input.transitions.some((t) => t.from === t.to);
  const maxW = Math.max(...r.states.map(nodeW));
  const R = n === 1 ? 0 : Math.max(40, Math.min(W / 2 - maxW / 2 - (loops ? 48 : 6), H / 2 - NODE_H / 2 - (loops ? 58 : 10)));
  const pos = new Map(r.states.map((s, i) => [s, { x: cx + R * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / n), y: cy + R * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / n) }]));
  const covered = new Set(r.coveredTransitions);
  return (
    <Svg width={W} height={H}>
      <G>
        {r.input.transitions.map((t) => {
          const a = pos.get(t.from)!;
          const b = pos.get(t.to)!;
          const on = covered.has(t.id);
          const now = frame.via === t.id;
          const color = now ? c.secondary : on ? c.accent : c.textMuted;
          const sw = now ? 3.5 : on ? 2.5 : 1.5;
          if (t.from === t.to) {
            // A self-loop on the outer side of the state.
            const ox = a.x - cx;
            const oy = a.y - cy;
            const len = Math.hypot(ox, oy) || 1;
            const ux = n === 1 ? 0 : ox / len;
            const uy = n === 1 ? -1 : oy / len;
            const rot = (k: number) => ({ x: ux * Math.cos(k) - uy * Math.sin(k), y: ux * Math.sin(k) + uy * Math.cos(k) });
            const d0 = edgeDist(t.from, ux, uy);
            const p0 = { x: a.x + rot(-0.5).x * d0, y: a.y + rot(-0.5).y * d0 };
            const p3 = { x: a.x + rot(0.5).x * d0, y: a.y + rot(0.5).y * d0 };
            const c1 = { x: a.x + rot(-0.7).x * (d0 + 40), y: a.y + rot(-0.7).y * (d0 + 40) };
            const c2 = { x: a.x + rot(0.7).x * (d0 + 40), y: a.y + rot(0.7).y * (d0 + 40) };
            const ex = p3.x - c2.x;
            const ey = p3.y - c2.y;
            const el = Math.hypot(ex, ey) || 1;
            return (
              <G key={t.id}>
                <Path d={`M ${p0.x} ${p0.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p3.x} ${p3.y}`} stroke={color} strokeWidth={sw} fill="none" strokeDasharray={on || now ? undefined : '5 4'} />
                <Arrowhead x={p3.x} y={p3.y} ux={ex / el} uy={ey / el} color={color} />
                <SvgText x={a.x + ux * (d0 + 38)} y={a.y + uy * (d0 + 38) + 4} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                  {t.event}
                </SvgText>
              </G>
            );
          }
          // Curve every edge to its left, so A→B and B→A never overlap.
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const L = Math.hypot(dx, dy) || 1;
          const ctrl = { x: (a.x + b.x) / 2 - (dy / L) * L * 0.25, y: (a.y + b.y) / 2 + (dx / L) * L * 0.25 };
          const s1x = ctrl.x - a.x;
          const s1y = ctrl.y - a.y;
          const s1 = Math.hypot(s1x, s1y) || 1;
          const s2x = b.x - ctrl.x;
          const s2y = b.y - ctrl.y;
          const s2 = Math.hypot(s2x, s2y) || 1;
          const p0 = { x: a.x + (s1x / s1) * edgeDist(t.from, s1x / s1, s1y / s1), y: a.y + (s1y / s1) * edgeDist(t.from, s1x / s1, s1y / s1) };
          const p2 = { x: b.x - (s2x / s2) * edgeDist(t.to, s2x / s2, s2y / s2), y: b.y - (s2y / s2) * edgeDist(t.to, s2x / s2, s2y / s2) };
          const mid = { x: 0.25 * a.x + 0.5 * ctrl.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * ctrl.y + 0.25 * b.y };
          return (
            <G key={t.id}>
              <Path d={`M ${p0.x} ${p0.y} Q ${ctrl.x} ${ctrl.y} ${p2.x} ${p2.y}`} stroke={color} strokeWidth={sw} fill="none" strokeDasharray={on || now ? undefined : '5 4'} />
              <Arrowhead x={p2.x} y={p2.y} ux={s2x / s2} uy={s2y / s2} color={color} />
              <Rect x={mid.x - t.event.length * 3.4 - 4} y={mid.y - 9} width={t.event.length * 6.8 + 8} height={16} rx={4} fill={c.card} fillOpacity={0.9} />
              <SvgText x={mid.x} y={mid.y + 3} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                {t.event}
              </SvgText>
            </G>
          );
        })}
        {r.states.map((s) => {
          const p = pos.get(s)!;
          const w = nodeW(s);
          const here = frame.state === s;
          const dead = r.unreachable.includes(s);
          return (
            <G key={s}>
              {s === r.start ? <Circle cx={p.x - w / 2 - 6} cy={p.y} r={4} fill={c.text} /> : null}
              {s === r.start ? <Line x1={p.x - w / 2 - 6} y1={p.y} x2={p.x - w / 2} y2={p.y} stroke={c.text} strokeWidth={2} /> : null}
              <Rect
                x={p.x - w / 2}
                y={p.y - NODE_H / 2}
                width={w}
                height={NODE_H}
                rx={NODE_H / 2}
                fill={here ? c.secondary : c.card}
                fillOpacity={here ? 0.22 : 1}
                stroke={here ? c.secondary : s === r.start ? c.text : c.border}
                strokeWidth={here || s === r.start ? 2.5 : 1.5}
                strokeDasharray={dead ? '4 3' : undefined}
              />
              <SvgText x={p.x} y={p.y + 4} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                {s}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (machine: string, tests: string) => {
  const p = parseStTest(machine, tests);
  return p.values ? { r: solveStTest(p.values) } : { error: p.error };
};
const first = STTEST_EXAMPLES[0];

export default function StTestLab() {
  const { c } = useTheme();
  const [machine, setMachine] = useState<string>(first.machine);
  const [tests, setTests] = useState<string>(first.tests);
  const [width, setWidth] = useState(320);
  const now = solve(machine, tests);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StTestResult>(() => solve(first.machine, first.tests).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const frames = framesOf(r);
  const s = useStepper(frames.length, JSON.stringify(r.input));
  const f = frames[Math.min(s.index, frames.length - 1)]!;

  return (
    <Screen title="State transition testing" subtitle="Black-box test cases from a state machine: which transitions and pairs your tests cover, and which state–event pairs should be rejected." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {STTEST_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={machine === e.machine && tests === e.tests}
                  onPress={() => {
                    setMachine(e.machine);
                    setTests(e.tests);
                  }}
                  testID={`st-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Transitions, one per line: From event To (the first state is the start)"
              value={machine}
              onChangeText={setMachine}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 130 }}
              testID="st-machine"
            />
            <Input
              label="Your tests, one per line: the events in order"
              value={tests}
              onChangeText={setTests}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 70 }}
              testID="st-tests"
            />
            {now.error ? (
              <T variant="small" tone="danger" testID="st-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 10 states, 20 transitions and 8 tests of 20 events. A line may also be written Idle --card--> PIN. Each state may have one transition per event (a deterministic machine).'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="st-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`State diagram starting in ${r.start}: ${r.input.transitions.map((t) => `${t.from} on ${t.event} to ${t.to}${r.coveredTransitions.includes(t.id) ? ', covered' : ', not covered'}`).join('; ')}. Now in ${f.state}.`}
            >
              <StateDiagram r={r} frame={f} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Covered by your tests" />
              <LegendItem color={c.textMuted} mark="- -" label="Not covered yet" />
              <LegendItem color={c.secondary} mark="●" label="Current state and last transition" />
              <LegendItem color={c.text} mark="•–" label="Start state" />
            </Row>
            <StepControls s={s} note={f.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">State table</T>
            <MonoTable
              label="Next state for every state and event; a dash marks an invalid pair"
              header={['State', ...r.events]}
              rows={r.states.map((st, i) => [st, ...r.table[i]!.map((x) => x ?? '—')])}
              testID="st-table"
            />
            <T variant="small" testID="st-invalid">
              {`${r.invalidPairs} of ${r.states.length * r.events.length} cells are empty: each is a negative test (the event must be rejected or ignored in that state).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Your tests</T>
            {r.runs.length ? (
              r.runs.map((run, k) => (
                <T key={k} variant={run.stoppedAt !== null ? 'smallStrong' : 'small'} testID={`st-run-${k}`}>
                  {`${run.states.join(' → ')}${run.path.length ? ` (${run.path.join(', ')})` : ''}. ${run.note}`}
                </T>
              ))
            ) : (
              <T variant="small">No tests yet.</T>
            )}
            <T variant="small" testID="st-uncovered">
              {(() => {
                const miss = r.input.transitions.filter((t) => !r.coveredTransitions.includes(t.id));
                const missPairs = r.pairs.filter((p) => !r.coveredPairs.includes(p));
                return `${miss.length ? `Transitions not covered: ${miss.map((t) => `${t.id} (${t.from} ${t.event})`).join(', ')}.` : 'Every transition is covered (0-switch coverage 100%).'} ${missPairs.length ? `Pairs not covered: ${missPairs.join(', ')}.` : 'Every pair is covered (1-switch coverage 100%).'}`;
              })()}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">A suite that covers every transition</T>
            {r.suite.map((seq, k) => (
              <T key={k} variant="small" testID={`st-suite-${k}`}>
                {`Test ${k + 1}: ${seq.join(' ')}`}
              </T>
            ))}
            <T variant="caption" tone="faint">
              {`Built greedily: from the current state, walk the shortest way to the nearest transition not yet covered; at a dead end, start again from ${r.start}. Short, not always the shortest possible.`}
            </T>
            <T variant="caption" tone="faint" testID="st-ids">
              {r.input.transitions.map((t) => `${t.id}: ${t.from} ${t.event} ${t.to}`).join(', ')}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'0-switch coverage: every transition is taken at least once. 1-switch coverage: every pair of consecutive transitions; a state with i transitions in and o out gives i × o pairs.'}</T>
            <T variant="small">{'The state table shows what the diagram hides: every empty cell is an event that must be rejected or ignored in that state. Test those too (negative tests); many defects live there.'}</T>
            <T variant="small">{'Each test starts in the start state and checks the state after every event, not only at the end.'}</T>
            <T variant="caption" tone="faint">
              {'Guards, actions and outputs on transitions are not modelled, and the machine must be deterministic. A test here stops at the first event the state cannot take; real software might ignore it instead, so decide which the specification wants.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sttest" />
      </Stack>
    </Screen>
  );
}
