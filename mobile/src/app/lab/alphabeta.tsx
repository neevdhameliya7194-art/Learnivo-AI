import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseAlphaBeta, showAbNode, solveAlphaBeta, type AlphaBetaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; branching: string; depth: string; leaves: string }[] = [
  { label: 'Textbook tree', branching: '2', depth: '3', leaves: '3 5 6 9 1 2 0 -1' },
  { label: 'Three moves each', branching: '3', depth: '2', leaves: '3 12 8 2 4 6 14 5 2' },
  { label: 'Worst ordering', branching: '2', depth: '2', leaves: '1 2 3 4' },
  { label: 'Depth 4', branching: '2', depth: '4', leaves: '10 5 7 11 12 8 9 8 5 12 11 12 9 8 7 10' },
];

/** The tree drawn level by level; drawn only while the leaves fit (up to 27). */
function Tree({ r, width }: { r: AlphaBetaResult; width: number }) {
  const { c } = useTheme();
  const levels = r.levels;
  const rowH = 58;
  const h = levels.length * rowH + 8;
  const leafCount = levels[levels.length - 1]!.length;
  const slot = (width - 16) / leafCount;
  const span = (depth: number) => r.input.branching ** (levels.length - 1 - depth);
  const cx = (depth: number, i: number) => 8 + slot * (i * span(depth) + span(depth) / 2);
  const cy = (depth: number) => 20 + depth * rowH;
  const rad = Math.max(9, Math.min(16, slot / 2 - 2));
  const font = rad < 13 ? 9 : 11;
  return (
    <Svg width={width} height={h}>
      {levels.slice(1).map((level, d) =>
        level.map((n, i) => (
          <Line key={`e${n.id}`} x1={cx(d, Math.floor(i / r.input.branching))} y1={cy(d) + rad} x2={cx(d + 1, i)} y2={cy(d + 1) - rad} stroke={n.pruned ? c.border : c.textFaint} strokeWidth={n.pruned ? 1 : 1.5} strokeDasharray={n.pruned ? '3 3' : undefined} />
        )),
      )}
      {levels.map((level, d) =>
        level.map((n, i) => {
          const fill = n.pruned ? c.cardAlt : n.bound === '=' ? (n.max ? c.accentSoft : c.secondarySoft) : c.card;
          const stroke = n.pruned ? c.border : n.max ? c.accent : c.secondary;
          const label = n.pruned ? '✂' : showAbNode(n).replace(' ', '');
          return (
            <G key={n.id}>
              {n.max ? (
                <Rect x={cx(d, i) - rad} y={cy(d) - rad} width={rad * 2} height={rad * 2} rx={4} fill={fill} stroke={stroke} strokeWidth={1.5} />
              ) : (
                <Circle cx={cx(d, i)} cy={cy(d)} r={rad} fill={fill} stroke={stroke} strokeWidth={1.5} />
              )}
              <SvgText x={cx(d, i)} y={cy(d) + font / 2 - 1} fontSize={font} fontWeight="600" fill={n.pruned ? c.textFaint : c.text} textAnchor="middle">
                {label}
              </SvgText>
            </G>
          );
        }),
      )}
    </Svg>
  );
}

export default function AlphaBetaLab() {
  const { c } = useTheme();
  const [branching, setBranching] = useState(EXAMPLES[0]!.branching);
  const [depth, setDepth] = useState(EXAMPLES[0]!.depth);
  const [leaves, setLeaves] = useState(EXAMPLES[0]!.leaves);
  const [width, setWidth] = useState(320);
  const parsed = parseAlphaBeta(branching, depth, leaves);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AlphaBetaResult>(() => solveAlphaBeta(parseAlphaBeta('2', '3', EXAMPLES[0]!.leaves).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAlphaBeta(parsed.values));
  const r = last;
  const leafCount = r.input.leaves.length;

  return (
    <Screen title="Minimax and alpha-beta pruning" subtitle="The best move in a two-player game tree, and which branches alpha-beta never needs to look at." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={branching === e.branching && depth === e.depth && leaves === e.leaves}
                  onPress={() => {
                    setBranching(e.branching);
                    setDepth(e.depth);
                    setLeaves(e.leaves);
                  }}
                  testID={`ab-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Moves per position (2 to 4)" value={branching} onChangeText={setBranching} keyboardType="number-pad" testID="ab-branching" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Depth (1 to 4)" value={depth} onChangeText={setDepth} keyboardType="number-pad" testID="ab-depth" />
              </View>
            </Row>
            <Input label="Leaf scores for MAX, left to right" value={leaves} onChangeText={setLeaves} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ab-leaves" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ab-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ab-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {leafCount <= 27 ? (
              <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Game tree, ${r.levels.length} levels. ${r.prunedLeaves.length} of ${leafCount} leaves pruned. Each level is listed below in text.`}>
                <Tree r={r} width={width} />
              </View>
            ) : (
              <T variant="small" tone="muted">
                {`The tree has ${leafCount} leaves, too many to draw clearly; each level is listed below.`}
              </T>
            )}
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="MAX node" />
              <LegendItem color={c.secondary} mark="●" label="MIN node" />
              <LegendItem color={c.textFaint} mark="✂" label="Pruned, never looked at" />
            </Row>
            {r.levels.map((level, d) => (
              <T key={d} variant="mono" testID="ab-level">
                {`${d === 0 ? 'Root (MAX)' : d === r.levels.length - 1 ? 'Leaves' : `Level ${d} (${level[0]!.max ? 'MAX' : 'MIN'})`}: ${level.map(showAbNode).join(', ')}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the search stopped early</T>
            {r.cuts.length ? (
              r.cuts.map((line, i) => (
                <T key={i} variant="small" testID="ab-cut">
                  {line}
                </T>
              ))
            ) : (
              <T variant="small" testID="ab-cut">
                {'No cut-offs: with this order of moves alpha-beta has to look at every leaf. Putting better moves first makes pruning work.'}
              </T>
            )}
            <T variant="small" tone="muted" testID="ab-saved">
              {`Leaves evaluated: ${r.evaluated} of ${leafCount}${r.prunedLeaves.length ? ` (never looked at: leaf ${r.prunedLeaves.map((i) => i + 1).join(', ')})` : ''}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Minimax: MAX picks the child with the highest value and MIN the lowest, working up from the leaves.'}</T>
            <T variant="small">{'Alpha-beta carries α, the best MAX can already guarantee, and β, the best MIN can. Once α ≥ β at a node, its remaining children cannot change the result, so they are skipped. The answer is always the same as plain minimax.'}</T>
            <T variant="caption" tone="faint">
              {'Complete trees with 2 to 4 moves per position and depth up to 4 (at most 81 leaves), searched left to right. "≥ 6" or "≤ 2" means the search stopped once it knew only a bound. Move ordering heuristics and iterative deepening are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="alphabeta" />
      </Stack>
    </Screen>
  );
}
