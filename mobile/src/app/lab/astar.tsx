import { useState } from 'react';
import { View } from 'react-native';
import { cellName, parseAStar, solveAStar, type AStarResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; grid: string }[] = [
  { label: 'Round a wall', grid: 'S....\n.###.\n...#.\n.#...\n...#G' },
  { label: 'Zig-zag corridor', grid: 'S.......\n.######.\n........\n.######.\n.......G' },
  { label: 'Open field', grid: 'S.......\n........\n........\n.......G' },
  { label: 'No way through', grid: 'S.#.\n..#G\n..#.' },
];

export default function AStarLab() {
  const { c } = useTheme();
  const [grid, setGrid] = useState(EXAMPLES[0]!.grid);
  const [heuristic, setHeuristic] = useState(true);
  const parsed = parseAStar(grid);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AStarResult>(() => solveAStar(parseAStar(EXAMPLES[0]!.grid).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAStar(parsed.values));
  const r = last;
  const run = heuristic ? r.astar : r.ucs;
  const s = useStepper(run.expanded.length, `${JSON.stringify(r.input)}${heuristic}`);
  const step = run.expanded[s.index]!;
  const done = new Map(run.expanded.slice(0, s.index + 1).map((e, i) => [cellName(e.cell), i + 1]));
  const atEnd = s.index === run.expanded.length - 1;
  const onPath = new Set(atEnd ? run.path.map(cellName) : []);
  const rows = r.input.grid;
  const size = Math.max(26, Math.min(40, Math.floor(300 / rows[0]!.length)));
  const note = `Expand ${cellName(step.cell)}: g = ${step.g}${heuristic ? `, h = ${step.h}, f = ${step.f}` : ''}. ${step.open} cell${step.open === 1 ? '' : 's'} waiting in the open list.${atEnd ? (run.cost === null ? ' The open list is empty: no path.' : ` That is the goal: the path costs ${run.cost} moves.`) : ''}`;

  return (
    <Screen title="A* search" subtitle="Shortest paths on a grid: A* with the Manhattan-distance heuristic against uniform-cost search, step by step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={grid === e.grid} onPress={() => setGrid(e.grid)} testID={`as-example-${i}`} />
              ))}
            </Row>
            <Input label="Grid: . open, # wall, S start, G goal (up to 12 rows of 16)" value={grid} onChangeText={setGrid} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 120, fontFamily: 'monospace' }} testID="as-grid" />
            <Row wrap gap={space.xs}>
              <Chip label="A* (Manhattan h)" selected={heuristic} onPress={() => setHeuristic(true)} testID="as-astar" />
              <Chip label="Uniform-cost (h = 0)" selected={!heuristic} onPress={() => setHeuristic(false)} testID="as-ucs" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="as-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="as-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Grid of ${rows.length} rows and ${rows[0]!.length} columns. ${done.size} cells expanded so far.${atEnd && run.path.length ? ` Path: ${run.path.map(cellName).join(', ')}.` : ''}`} style={{ alignSelf: 'center', gap: 2 }}>
              {rows.map((row, ri) => (
                <View key={ri} style={{ flexDirection: 'row', gap: 2 }}>
                  {[...row].map((ch, ci) => {
                    const k = `(${ri},${ci})`;
                    const order = done.get(k);
                    const wall = ch === '#';
                    const current = cellName(step.cell) === k;
                    const bg = wall ? c.textFaint : onPath.has(k) ? c.accent : order ? c.accentSoft : c.cardAlt;
                    return (
                      <View key={ci} style={{ width: size, height: size, borderRadius: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: current ? 2 : 0, borderColor: c.secondary }}>
                        <T variant="caption" style={{ fontWeight: '700', color: onPath.has(k) ? c.accentText : wall ? c.bg : c.text, fontSize: 11 }}>
                          {ch === 'S' || ch === 'G' ? ch : order ? String(order) : ''}
                        </T>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Expanded (number = order)" />
              <LegendItem color={c.secondary} mark="□" label="Expanding now" />
              <LegendItem color={c.textFaint} mark="■" label="Wall" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">With and without the heuristic</T>
            <T variant="small" testID="as-compare">
              {r.astar.cost === null
                ? `Neither search finds a path. A* expanded ${r.astar.expanded.length} cells and uniform-cost search ${r.ucs.expanded.length} before running out of cells.`
                : `Both find a path of ${r.astar.cost} move${r.astar.cost === 1 ? '' : 's'}. A* expanded ${r.astar.expanded.length} cells; uniform-cost search expanded ${r.ucs.expanded.length}, because without h it spreads out evenly in every direction.`}
            </T>
            {r.astar.path.length ? (
              <T variant="small" tone="muted" testID="as-path">
                {`Path: ${r.astar.path.map(cellName).join(' → ')}`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A* always expands the open cell with the lowest f = g + h: g is the cost so far, h an estimate of the cost still to go.'}</T>
            <T variant="small">{'If h never overestimates (it is admissible), A* finds a shortest path. The Manhattan distance is admissible when moves go only up, down, left and right at cost 1. With h = 0, A* becomes uniform-cost search (Dijkstra).'}</T>
            <T variant="caption" tone="faint">
              {'Cells are written (row, column) from (0,0) at the top left. Four-way moves at cost 1; ties go to the lower h, then the cell found first. Diagonal moves and weighted cells are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="astar" />
      </Stack>
    </Screen>
  );
}
