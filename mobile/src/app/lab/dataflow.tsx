import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { DATAFLOW_PROGRAMS, parseDataflow, solveDataflow, type DfResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Loop skipped, then run once', program: 'sum', paths: '1 2 3 6; 1 2 3 4 5 3 6' },
  { label: 'Loop run twice', program: 'sum', paths: '1 2 3 6; 1 2 3 4 5 3 4 5 3 6' },
  { label: 'Larger, made positive', program: 'max', paths: '1 2 3 5 7; 1 2 4 5 6 7' },
  { label: 'Fast power', program: 'power', paths: '1 2 3 4 5 6 3 4 6 3 7' },
];

/** The control-flow graph: the chosen variable's definitions filled, its uses ringed, the current path outlined. */
function Graph({ r, variable, current, width }: { r: DfResult; variable: string; current: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 420));
  const rows = Math.max(...r.program.nodes.map((n) => n.row)) + 1;
  const gap = 56;
  const h = rows * gap + 6;
  const rad = 14;
  const pos = (id: number) => {
    const n = r.program.nodes.find((x) => x.id === id)!;
    return { x: w / 2 + (n.col - 1) * Math.min(110, w / 3), y: 22 + n.row * gap };
  };
  const path = r.runs[current]!.path;
  const onPath = new Set(path.slice(1).map((id, i) => `${path[i]}-${id}`));
  return (
    <Svg width={w} height={h} accessibilityLabel={`Control-flow graph of ${r.program.name}. ${variable} is defined at nodes ${r.program.nodes.filter((n) => n.defs.includes(variable)).map((n) => n.id).join(', ')} and used at nodes ${r.program.nodes.filter((n) => n.cuses.includes(variable) || n.puses.includes(variable)).map((n) => n.id).join(', ')}. Path ${current + 1} runs ${path.join(', ')}.`}>
      <G>
        {r.edges.map(([a, b, label]) => {
          const p = pos(a);
          const q = pos(b);
          const len = Math.hypot(q.x - p.x, q.y - p.y);
          const ux = (q.x - p.x) / len;
          const uy = (q.y - p.y) / len;
          // Loop-back edges bend out to the left so they do not cross the nodes below.
          const back = q.y < p.y;
          const bend = back ? 34 : 0;
          const mx = (p.x + q.x) / 2 - uy * bend;
          const my = (p.y + q.y) / 2 + ux * bend;
          const sx = mx - p.x;
          const sy = my - p.y;
          const sl = Math.hypot(sx, sy);
          const ex = q.x - mx;
          const ey = q.y - my;
          const el = Math.hypot(ex, ey);
          const x1 = p.x + (sx / sl) * rad;
          const y1 = p.y + (sy / sl) * rad;
          const dx = ex / el;
          const dy = ey / el;
          const x2 = q.x - dx * (rad + 2);
          const y2 = q.y - dy * (rad + 2);
          const k = `${a}-${b}`;
          const now = onPath.has(k);
          const col = now ? c.secondary : c.textMuted;
          const head = `${x2},${y2} ${x2 - dx * 8 - dy * 4},${y2 - dy * 8 + dx * 4} ${x2 - dx * 8 + dy * 4},${y2 - dy * 8 - dx * 4}`;
          return (
            <G key={k}>
              <Path d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} stroke={col} strokeWidth={now ? 3 : 1.5} fill="none" />
              <Polygon points={head} fill={col} />
              {label ? (
                <SvgText x={(x1 + x2) / 2 + (ux === 0 ? 8 : uy * 8)} y={(y1 + y2) / 2 + (ux === 0 ? 4 : -ux * 6)} fontSize={10} fontWeight="bold" fill={c.text} textAnchor="middle">
                  {label}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        {r.program.nodes.map((n) => {
          const p = pos(n.id);
          const def = n.defs.includes(variable);
          const use = n.cuses.includes(variable) || n.puses.includes(variable);
          return (
            <G key={n.id}>
              <Circle cx={p.x} cy={p.y} r={rad} fill={c.card} />
              <Circle cx={p.x} cy={p.y} r={rad} fill={def ? c.accent : c.card} fillOpacity={def ? 0.3 : 1} stroke={use ? c.danger : path.includes(n.id) ? c.secondary : c.textMuted} strokeWidth={use ? 3 : 1.5} strokeDasharray={use && !def ? '4 2' : undefined} />
              <SvgText x={p.x} y={p.y + 4} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {String(n.id)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (program: string, paths: string) => {
  const p = parseDataflow(program, paths);
  return p.values ? { r: solveDataflow(p.values) } : { error: p.error };
};

export default function DataflowLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [program, setProgram] = useState(e0.program);
  const [paths, setPaths] = useState(e0.paths);
  const [variable, setVariable] = useState('s');
  const [width, setWidth] = useState(320);
  const now = solve(program, paths);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DfResult>(() => solve(e0.program, e0.paths).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const v = r.variables.includes(variable) ? variable : r.variables[0]!;
  const s = useStepper(r.runs.length, JSON.stringify(r.input));
  const run = r.runs[s.index]!;
  const mine = r.pairs.filter((x) => x.variable === v);

  return (
    <Screen title="Data-flow testing: du-pairs" subtitle="Where each variable is defined and used in a small program, every def-use pair, and which pairs your test paths cover." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={program === e.program && paths === e.paths}
                  onPress={() => {
                    setProgram(e.program);
                    setPaths(e.paths);
                  }}
                  testID={`df-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Program</T>
            <Row wrap gap={space.xs}>
              {DATAFLOW_PROGRAMS.map((p) => (
                <Chip key={p.id} label={p.name} selected={program === p.id} onPress={() => setProgram(p.id)} testID={`df-program-${p.id}`} />
              ))}
            </Row>
            <Input label="Test paths as node numbers, separated by ; (up to 6)" value={paths} onChangeText={setPaths} autoCorrect={false} autoCapitalize="none" testID="df-paths" />
            {now.error ? (
              <T variant="small" tone="danger" testID="df-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="df-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="df-missing">
              {r.missing.length ? `Not covered yet: ${r.missing.join('; ')}.` : 'Every du-pair is covered, so all-uses coverage is complete.'}
            </T>
            <T variant="smallStrong">Variable</T>
            <Row wrap gap={space.xs}>
              {r.variables.map((x) => (
                <Chip key={x} label={x} selected={v === x} onPress={() => setVariable(x)} testID={`df-var-${x}`} />
              ))}
            </Row>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Graph r={r} variable={v} current={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label={`Defines ${v}`} />
              <LegendItem color={c.danger} mark="○" label={`Uses ${v}`} />
              <LegendItem color={c.secondary} mark="—" label="The current test path" />
            </Row>
            <StepControls s={s} note={run.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The program</T>
            <MonoTable label="Each node, what it defines and uses, and where it goes" header={['Node', 'Code', 'def', 'c-use', 'p-use', 'Goes to']} rows={r.program.nodes.map((n) => [String(n.id), n.code, n.defs.join(', ') || '—', n.cuses.join(', ') || '—', n.puses.join(', ') || '—', n.next !== undefined ? String(n.next) : n.t !== undefined ? `T ${n.t}, F ${n.f}` : 'end'])} testID="df-program" />
            <T variant="h3" testID="df-pairs-title">{`du-pairs of ${v}: ${mine.length}`}</T>
            <MonoTable label={`Every def-use pair of ${v} and the test paths that cover it`} header={['Pair', 'Kind', 'Covered by']} rows={mine.map((x) => [x.label, x.kind === 'c' ? 'c-use' : 'p-use', x.coveredBy.join(' ') || '—'])} testID="df-pairs" />
            <T variant="small" testID="df-defs">
              {`Definitions: ${r.defs.map((d) => `${d.variable} at ${d.node} ${d.covered ? '✓' : '✗'}`).join(', ')}.${r.deadDefs.length ? ` No use can reach ${r.deadDefs.join(', ')}.` : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A du-pair joins a definition of a variable (it gets a value) to a use it can reach along a definition-clear path: no node in between gives the variable a new value. A c-use is in a computation or output; a p-use is in a decision and pairs with each of its outgoing edges.'}</T>
            <T variant="small">{'All-defs: every definition reaches at least one of its uses. All-c-uses and all-p-uses: every pair of that kind. All-uses: every du-pair. All-uses implies all-defs and, here, branch coverage; loops matter, because pairs such as i: (5, 5) need the loop body to run twice.'}</T>
            <T variant="caption" tone="faint">
              {'This is static analysis of the graph: a pair may be infeasible, with no real input that takes it. All-du-paths (every def-clear path of every pair) is stronger still and not measured here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dataflow" />
      </Stack>
    </Screen>
  );
}
