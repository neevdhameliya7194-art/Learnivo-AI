import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { RESTABLE_EXAMPLES, parseResTable, resStateBits, solveResTable, type ResTableResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const sig = (x: number) => String(Number(x.toPrecision(4)));

/** Stages down, time across; each cell carries the letter of the task using it. */
function Schedule({ r, shown, width }: { r: ResTableResult; shown: number; width: number }) {
  const { c } = useTheme();
  const palette = [c.accent, c.secondary, c.warning, c.success, c.danger, c.accent];
  const cols = r.grid[0]!.length;
  const w = Math.max(280, Math.min(width, 640));
  const left = 30;
  const top = 18;
  const cw = Math.min(30, (w - left - 6) / cols);
  const rh = 28;
  const h = top + r.stages * rh + 6;
  const visible = new Set(r.schedule.slice(0, shown + 1).map((t) => t.name));
  const label = r.grid.map((row, s) => `S${s + 1}: ${row.map((x, t) => (x && [...x].some((n) => visible.has(n)) ? `${t} ${x}` : '')).filter(Boolean).join(', ')}`).join('; ');
  return (
    <Svg width={w} height={h} accessibilityLabel={`Schedule of tasks ${[...visible].join(', ')}. ${label}.`}>
      <G>
        {Array.from({ length: cols }, (_, t) => (
          <SvgText key={t} x={left + t * cw + cw / 2} y={12} fontSize={9} fill={c.text} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
        {r.grid.map((row, s) => (
          <G key={s}>
            <SvgText x={4} y={top + s * rh + rh / 2 + 4} fontSize={11} fill={c.text}>
              {`S${s + 1}`}
            </SvgText>
            {row.map((cell, t) => {
              const names = [...cell].filter((n) => visible.has(n));
              const name = names[0];
              const colour = name ? palette[(name.charCodeAt(0) - 65) % palette.length]! : c.card;
              return (
                <G key={t}>
                  <Rect x={left + t * cw + 1} y={top + s * rh + 1} width={cw - 2} height={rh - 2} rx={3} fill={colour} fillOpacity={name ? 0.3 : 1} stroke={names.length > 1 ? c.danger : c.border} strokeWidth={names.length > 1 ? 2.5 : 1} />
                  {name ? (
                    <SvgText x={left + t * cw + cw / 2} y={top + s * rh + rh / 2 + 4} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                      {names.join('')}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </G>
        ))}
        <Line x1={left + r.schedule[shown]!.start * cw} y1={top - 3} x2={left + r.schedule[shown]!.start * cw} y2={h - 2} stroke={c.secondary} strokeWidth={2} />
      </G>
    </Svg>
  );
}

const solve = (table: string, tasks: string) => {
  const p = parseResTable(table, tasks);
  return p.values ? { r: solveResTable(p.values) } : { error: p.error };
};

export default function ResTableLab() {
  const { c } = useTheme();
  const e0 = RESTABLE_EXAMPLES[0];
  const [table, setTable] = useState<string>(e0.table);
  const [tasks, setTasks] = useState<string>(e0.tasks);
  const [width, setWidth] = useState(320);
  const now = solve(table, tasks);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ResTableResult>(() => solve(e0.table, e0.tasks).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.schedule.length, JSON.stringify(r.input));
  const task = r.schedule[s.index]!;
  const bits = (x: number) => resStateBits(x, r.m);

  return (
    <Screen title="Reservation tables and MAL" subtitle="Schedule a non-linear pipeline: forbidden latencies, the collision vector, its state diagram and the minimum average latency." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RESTABLE_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={table === e.table && tasks === e.tasks}
                  onPress={() => {
                    setTable(e.table);
                    setTasks(e.tasks);
                  }}
                  testID={`rt-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Reservation table: one row per stage, X busy, . free, rows split by ;" value={table} onChangeText={setTable} autoCapitalize="characters" autoCorrect={false} testID="rt-table" />
            <Input label="Tasks to schedule (2 to 6)" value={tasks} onChangeText={setTasks} keyboardType="number-pad" testID="rt-tasks" />
            {now.error ? (
              <T variant="small" tone="danger" testID="rt-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rt-bounds">
              {`Bounds: the busiest stage is used ${r.lowerBound} time${r.lowerBound === 1 ? '' : 's'}, so MAL ≥ ${r.lowerBound}; a greedy cycle never averages more than ${r.upperBound} (ones in the collision vector + 1). Throughput ${sig(r.throughput)} tasks per cycle.`}
            </T>
            <T variant="small" testID="rt-greedy">
              {`Greedy cycles (always the smallest allowed latency): ${r.greedy.map((g) => `${g.text} averaging ${sig(g.average)}`).join('; ')}. From the start, greedy settles into ${r.greedyFromStart.text}.`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Schedule r={r} shown={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="A" label="first task" />
              <LegendItem color={c.secondary} mark="B" label="second task" />
              <LegendItem color={c.warning} mark="C" label="third task" />
              <LegendItem color={c.secondary} mark="|" label="the newest task enters" />
            </Row>
            <T variant="small" tone="muted" testID="rt-collisions">
              {r.collisions ? `${r.collisions} collisions in this schedule.` : `No stage is ever wanted by two tasks at once: the schedule ${r.schedule.map((t) => t.start).join(', ')} is collision-free.`}
            </T>
            <StepControls s={s} note={task.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">State diagram</T>
            <T variant="small" tone="muted">
              {`From each state, a latency p whose bit is 0 leads to (state shifted right p) OR ${r.vector}; ${r.m + 1}+ means any latency of ${r.m + 1} or more, which always leads back to ${r.vector}.`}
            </T>
            <MonoTable
              label="State transitions"
              header={['State', 'Latency → next state']}
              rows={r.states.map((st) => [bits(st), r.edges.filter((e) => e.from === st).map((e) => `${e.label}→${bits(e.to)}`).join('  ')])}
              testID="rt-states"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A latency is forbidden when two marks in the same row are that many slots apart: two tasks started that far apart would want the stage at the same time.'}</T>
            <T variant="small">{'Collision vector bit Ci is 1 for every forbidden latency i. A new task is allowed only at a latency whose bit is 0 in the current state; then shift the state right by the latency and OR in the collision vector.'}</T>
            <T variant="small">{'Greedy cycles are easy to find but not always best. MAL is at least the largest number of marks in any row, and at most the number of 1s in the collision vector plus 1.'}</T>
            <T variant="caption" tone="faint">
              {'Static pipeline with one function, as in the classic reservation-table method. Real pipelines also stall on data and control hazards; up to 6 stages and 10 time slots here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="restable" />
      </Stack>
    </Screen>
  );
}
