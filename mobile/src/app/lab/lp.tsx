import { useState } from 'react';
import { parseLp, showLp, solveLp, type LpProblem, type LpResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Maximise profit', objective: 'max 3x + 5y', constraints: 'x <= 4\n2y <= 12\n3x + 2y <= 18' },
  { label: 'Minimise cost', objective: 'min 2x + 3y', constraints: 'x + y >= 4\nx + 3y >= 6' },
  { label: 'Many optimal points', objective: 'max 2x + 2y', constraints: 'x + y <= 4\nx <= 3' },
  { label: 'Unbounded', objective: 'max x + y', constraints: 'x - y <= 2' },
  { label: 'No feasible point', objective: 'max x + y', constraints: 'x + y <= 2\nx + y >= 5' },
] as const;

interface Shown {
  key: string;
  problem: LpProblem;
  r: LpResult;
}
const solve = (objective: string, constraints: string): { shown?: Shown; error?: string } => {
  const p = parseLp(objective, constraints);
  if (!p.problem) return { error: p.error };
  return { shown: { key: `${objective}|${constraints}`, problem: p.problem, r: solveLp(p.problem) } };
};
const minus = (s: string) => s.replace(/-/g, '−');

export default function LinearProgrammingLab() {
  const [objective, setObjective] = useState<string>(EXAMPLES[0].objective);
  const [constraints, setConstraints] = useState<string>(EXAMPLES[0].constraints);
  const now = solve(objective, constraints);
  // The last valid problem stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].objective, EXAMPLES[0].constraints).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { problem, r } = last;
  const point = (p: { x: number; y: number }) => `(${showLp(p.x)}, ${showLp(p.y)})`;
  const rejected = r.points.filter((p) => !p.feasible);

  return (
    <Screen title="Linear programming" subtitle="The graphical method for two variables: corner points of the feasible region and the best one." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={objective === e.objective && constraints === e.constraints}
                  onPress={() => {
                    setObjective(e.objective);
                    setConstraints(e.constraints);
                  }}
                  testID={`lp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Objective (start with max or min)" value={objective} onChangeText={setObjective} autoCorrect={false} autoCapitalize="none" testID="lp-objective" />
            <Input label="Constraints, one per line" value={constraints} onChangeText={setConstraints} multiline numberOfLines={4} autoCorrect={false} autoCapitalize="none" testID="lp-constraints" />
            {now.error ? (
              <T variant="small" tone="danger" testID="lp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last problem that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Two variables, x and y. Up to 6 constraints with {'<='}, {'>='} or =. The conditions x ≥ 0 and y ≥ 0 are always included.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="lp-problem">
              {problem.objectiveText}, subject to {problem.constraints.map((c, i) => `(${i + 1}) ${c.text}`).join(', ')}, x ≥ 0, y ≥ 0.
            </T>
            {r.notes.map((n) => (
              <T key={n} variant="small" testID="lp-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        {r.corners.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Corner points of the feasible region</T>
              <MonoTable
                header={['Corner', 'Where', 'z']}
                rows={r.corners.map((p) => [point(p), p.from, minus(showLp(p.z)) + (r.best.includes(p) ? ' ←' : '')])}
                label="Each corner of the feasible region, the two boundary lines that meet there, and the value of z; the arrow marks the best"
                testID="lp-corners"
              />
              <T variant="caption" tone="faint">
                {r.status === 'unbounded' ? 'The region has corners, but z has no best value because the region is open in a direction that improves z.' : 'If a best value exists, it is always reached at a corner, so only the corners need to be compared.'}
              </T>
            </Stack>
          </Card>
        ) : null}

        {rejected.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Intersections outside the region</T>
              {rejected.map((p) => (
                <T key={`${p.x},${p.y}`} variant="small" tone="muted" testID="lp-rejected">
                  {minus(point(p))}, where {p.from} meet, breaks {p.breaks}.
                </T>
              ))}
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">How the method works</T>
            <T variant="small">Draw each constraint as a line and shade the side that satisfies it. The feasible region is where every shading overlaps. Find its corners by solving two boundary equations at a time, then put each corner into z.</T>
            <T variant="small">Slide the line z = constant across the region: the last corner it touches is the optimum. If it leaves along a whole edge, every point on that edge is optimal.</T>
            <T variant="caption" tone="faint">Values are shown to 4 decimal places. This is the graphical method only: problems with three or more variables need the simplex method, which this lab does not do.</T>
          </Stack>
        </Card>
        <PractiseLink topics="lp" />
      </Stack>
    </Screen>
  );
}
