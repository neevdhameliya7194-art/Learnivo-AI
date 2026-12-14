import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { COVERAGE_PROGRAMS, parseCoverage, solveCoverage, type CovResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One test, all statements', program: 'twoifs', tests: '1, 1' },
  { label: 'All branches, half the paths', program: 'twoifs', tests: '1, 1; -1, -1' },
  { label: 'Nested decisions', program: 'nested', tests: '5, 2; 1, 3; -2, -5' },
  { label: 'Short-circuit conditions', program: 'compound', tests: '1, 1; -1, 5' },
];

/** The control-flow graph: covered nodes and edges tinted, the current test's path outlined. */
function Graph({ r, current, width }: { r: CovResult; current: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 420));
  const rows = Math.max(...r.program.nodes.map((n) => n.row)) + 1;
  const gap = 58;
  const h = rows * gap + 10;
  const rad = 14;
  const pos = (id: number) => {
    const n = r.program.nodes.find((x) => x.id === id)!;
    return { x: w / 2 + (n.col - 1) * Math.min(110, w / 3), y: 22 + n.row * gap };
  };
  const run = r.runs[current]!;
  const onPath = new Set(run.path.slice(1).map((id, i) => `${run.path[i]}-${id}`));
  const hit = new Set(r.coveredEdges);
  const nodes = new Set(r.coveredNodes);
  return (
    <Svg width={w} height={h} accessibilityLabel={`Control-flow graph of ${r.program.name}. Covered nodes: ${r.coveredNodes.join(', ')}. Test ${current + 1} runs ${run.path.join(', ')}.`}>
      <G>
        {r.edges.map(([a, b, label]) => {
          const p = pos(a);
          const q = pos(b);
          const len = Math.hypot(q.x - p.x, q.y - p.y);
          const ux = (q.x - p.x) / len;
          const uy = (q.y - p.y) / len;
          const x1 = p.x + ux * rad;
          const y1 = p.y + uy * rad;
          const x2 = q.x - ux * (rad + 2);
          const y2 = q.y - uy * (rad + 2);
          const k = `${a}-${b}`;
          const covered = hit.has(k);
          const now = onPath.has(k);
          const col = now ? c.secondary : covered ? c.accent : c.danger;
          const head = `${x2},${y2} ${x2 - ux * 8 - uy * 4},${y2 - uy * 8 + ux * 4} ${x2 - ux * 8 + uy * 4},${y2 - uy * 8 - ux * 4}`;
          return (
            <G key={k}>
              <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={now ? 3 : 2} strokeDasharray={covered ? undefined : '5 4'} />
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
          const now = run.path.includes(n.id);
          return (
            <G key={n.id}>
              <Circle cx={p.x} cy={p.y} r={rad} fill={c.card} />
              <Circle cx={p.x} cy={p.y} r={rad} fill={nodes.has(n.id) ? c.accent : c.danger} fillOpacity={nodes.has(n.id) ? 0.25 : 0.12} stroke={now ? c.secondary : nodes.has(n.id) ? c.accent : c.danger} strokeWidth={now ? 3 : 1.5} strokeDasharray={nodes.has(n.id) ? undefined : '3 3'} />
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

const solve = (program: string, tests: string) => {
  const p = parseCoverage(program, tests);
  return p.values ? { r: solveCoverage(p.values) } : { error: p.error };
};

export default function CoverageLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [program, setProgram] = useState(e0.program);
  const [tests, setTests] = useState(e0.tests);
  const [width, setWidth] = useState(320);
  const now = solve(program, tests);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CovResult>(() => solve(e0.program, e0.tests).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.runs.length, JSON.stringify(r.input));
  const run = r.runs[s.index]!;
  const reach = (id: number) => r.runs.map((x, i) => (x.path.includes(id) ? String(i + 1) : '')).filter(Boolean).join(' ') || '—';

  return (
    <Screen title="Coverage: statement, branch and path" subtitle="Run test inputs through a small program's control-flow graph and see which statements, branch outcomes, conditions and paths they reach." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={program === e.program && tests === e.tests}
                  onPress={() => {
                    setProgram(e.program);
                    setTests(e.tests);
                  }}
                  testID={`cv-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Program</T>
            <Row wrap gap={space.xs}>
              {COVERAGE_PROGRAMS.map((p) => (
                <Chip key={p.id} label={p.name} selected={program === p.id} onPress={() => setProgram(p.id)} testID={`cv-program-${p.id}`} />
              ))}
            </Row>
            <Input label="Tests as x, y, separated by ; (up to 8)" value={tests} onChangeText={setTests} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="cv-tests" />
            {now.error ? (
              <T variant="small" tone="danger" testID="cv-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="cv-missing">
              {r.branches.missing.length || r.conditions.missing.length
                ? `Not yet tested: ${[...r.branches.missing.map((m) => `branch ${m}`), ...r.conditions.missing.map((m) => `condition ${m}`)].join(', ')}.`
                : 'Every branch outcome and every condition outcome is tested.'}
            </T>
            <T variant="small" testID="cv-cyclomatic">
              {`Cyclomatic complexity V = E − N + 2 = ${r.edges.length} − ${r.program.nodes.length} + 2 = ${r.cyclomatic}, so a basis set needs ${r.cyclomatic} paths; the graph has ${r.paths.length} paths in all.`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Graph r={r} current={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Reached by some test" />
              <LegendItem color={c.danger} mark="- -" label="Not reached yet" />
              <LegendItem color={c.secondary} mark="○" label="The current test's path" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${run.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The program</T>
            <MonoTable label="Each node of the program, where it goes and which tests reach it" header={['Node', 'Code', 'Goes to', 'Tests']} rows={r.program.nodes.map((n) => [String(n.id), n.code, n.kind === 'stmt' ? String(n.next) : n.kind === 'if' ? `T ${n.t}, F ${n.f}` : 'end', reach(n.id)])} testID="cv-program" />
            <T variant="h3">Every path</T>
            <MonoTable label="Every entry-to-exit path and the tests that take it" header={['Path', 'Tests']} rows={r.paths.map((p) => [p.join(' → '), r.runs.map((x, i) => (x.path.join('-') === p.join('-') ? String(i + 1) : '')).filter(Boolean).join(' ') || '—'])} testID="cv-paths" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Statement coverage: every node runs at least once. Branch (decision) coverage: every decision goes both true and false. Condition coverage: every simple condition inside a decision is seen true and false. Path coverage: every route from entry to exit.'}</T>
            <T variant="small">{'Path coverage implies branch coverage, which implies statement coverage, but not the other way round: an if with no else can be fully covered by statements while its false branch is never tried.'}</T>
            <T variant="small">{'Branch coverage does not imply condition coverage: with && and ||, short-circuit evaluation can skip a condition entirely. V = E − N + 2 tells you how many independent paths a basis-path test set needs.'}</T>
            <T variant="caption" tone="faint">
              {'The programs here have no loops, so the number of paths is finite. Real tools also measure MC/DC and line coverage of source files; coverage shows what was run, not that the results were right.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="coverage" />
      </Stack>
    </Screen>
  );
}
