import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { parseNQueens, solveNQueens, type NQueensEvent, type NQueensResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; n: string; k: string }[] = [
  { label: '4 queens', n: '4', k: '1' },
  { label: '8 queens, first solution', n: '8', k: '1' },
  { label: '6 queens', n: '6', k: '1' },
  { label: '3 queens (no solution)', n: '3', k: '1' },
  { label: '5 queens, solution 3', n: '5', k: '3' },
];

const attacks = (board: number[], row: number, col: number) => board.some((q, r) => q === col || r - q === row - col || r + q === row + col);

/** The board at one step: queens, the squares they attack, and the queen just placed or lifted. */
function BoardView({ e, n, width }: { e: NQueensEvent; n: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const pad = 22;
  const cell = (w - pad - 6) / n;
  const done = e.kind === 'solution';
  return (
    <Svg width={w} height={w}>
      {Array.from({ length: n }, (_, i) => (
        <G key={`lab-${i}`}>
          <SvgText x={pad + cell * (i + 0.5)} y={14} fontSize={10} textAnchor="middle" fill={c.text}>
            {String(i + 1)}
          </SvgText>
          <SvgText x={pad / 2} y={pad + cell * (i + 0.5) + 4} fontSize={10} textAnchor="middle" fill={c.text}>
            {String(i + 1)}
          </SvgText>
        </G>
      ))}
      {Array.from({ length: n * n }, (_, idx) => {
        const r = Math.floor(idx / n);
        const col = idx % n;
        const queen = e.board[r] === col;
        const hit = !queen && attacks(e.board, r, col);
        return (
          <G key={`sq-${idx}`}>
            <Rect x={pad + col * cell} y={pad + r * cell} width={cell} height={cell} fill={(r + col) % 2 ? c.secondary : c.cardAlt} fillOpacity={(r + col) % 2 ? 0.18 : 1} stroke={c.border} strokeWidth={0.5} />
            {hit ? <Rect x={pad + col * cell + 2} y={pad + r * cell + 2} width={cell - 4} height={cell - 4} fill={c.danger} fillOpacity={0.16} /> : null}
            {hit && cell > 22 ? (
              <SvgText x={pad + cell * (col + 0.5)} y={pad + cell * (r + 0.5) + 4} fontSize={11} textAnchor="middle" fill={c.text}>
                ×
              </SvgText>
            ) : null}
          </G>
        );
      })}
      {e.board.map((q, r) => {
        const isNew = e.kind === 'place' && r === e.row;
        const col = done ? c.success : isNew ? c.accent : c.secondary;
        return (
          <G key={`q-${r}`}>
            <Circle cx={pad + cell * (q + 0.5)} cy={pad + cell * (r + 0.5)} r={cell * 0.36} fill={col} fillOpacity={0.3} stroke={col} strokeWidth={isNew || done ? 3 : 1.5} />
            <SvgText x={pad + cell * (q + 0.5)} y={pad + cell * (r + 0.5) + Math.min(5, cell * 0.15)} fontSize={Math.min(15, cell * 0.45)} fontWeight="bold" textAnchor="middle" fill={c.text}>
              Q
            </SvgText>
          </G>
        );
      })}
      {e.kind === 'lift' ? (
        <Circle cx={pad + cell * (e.col + 0.5)} cy={pad + cell * (e.row + 0.5)} r={cell * 0.36} fill="none" stroke={c.danger} strokeWidth={2.5} strokeDasharray="4 3" />
      ) : null}
    </Svg>
  );
}

export default function NQueensLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [k, setK] = useState(e0.k);
  const [width, setWidth] = useState(320);
  const parsed = parseNQueens(n, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NQueensResult>(() => solveNQueens(parseNQueens(e0.n, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNQueens(parsed.values));
  const r = last;
  const st = useStepper(r.events.length, JSON.stringify(r.input));
  const e = r.events[st.index]!;
  const where = e.board.length ? e.board.map((q, i) => `row ${i + 1} column ${q + 1}`).join(', ') : 'no queens';

  return (
    <Screen title="N-Queens backtracking" subtitle="Place n queens on an n × n board so that none attacks another. Watch backtracking fill rows, hit dead ends and lift queens, one step at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={n === x.n && k === x.k}
                  onPress={() => {
                    setN(x.n);
                    setK(x.k);
                  }}
                  testID={`nq-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Board size n (1 to 10)" value={n} onChangeText={setN} keyboardType="number-pad" testID="nq-n" />
            <Input label="Stop at solution number" value={k} onChangeText={setK} keyboardType="number-pad" testID="nq-k" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="nq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="nq-counts">
              {`Squares tried and found attacked: ${r.rejected}. Steps in this trace: ${r.events.length}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The board</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.input.n} by ${r.input.n} board: ${where}.`} style={{ alignItems: 'center' }}>
              <BoardView e={e} n={r.input.n} width={width} />
            </View>
            <StepControls s={st} note={e.note} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="Q" label="queen just placed" />
              <LegendItem color={c.secondary} mark="Q" label="queen" />
              <LegendItem color={c.danger} mark="×" label="attacked square" />
              <LegendItem color={c.danger} mark="○" label="queen just lifted" />
              <LegendItem color={c.success} mark="Q" label="solution" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Solutions found in this trace</T>
            <T variant="small" testID="nq-found">
              {r.found.length ? r.found.map((s, i) => `${i + 1}: ${s.join(' ')}`).join('\n') : 'None: every placement ends in a dead end.'}
            </T>
            <T variant="caption" tone="muted">
              {'Each line lists the column of the queen in rows 1, 2, 3… Solution counts for n = 1 to 10: 1, 0, 0, 2, 10, 4, 40, 92, 352, 724.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'One queen per row means the search only chooses a column for each row. A square (r, c) is attacked when an earlier queen has the same column, the same r − c (one diagonal) or the same r + c (the other).'}</T>
            <T variant="small">{'Backtracking abandons a partial board as soon as a row has no safe column, so it explores far fewer boards than all n^n (or n!) placements, but the worst case is still exponential.'}</T>
            <T variant="small">{'Keeping three sets (columns, r − c and r + c in use) makes each safety check O(1); bit masks are the fast version used in contests.'}</T>
            <T variant="caption" tone="faint">{'Solutions are listed in the order this search finds them (leftmost column first). "Distinct" counts solutions that are not rotations or mirror images of each other. n is at most 10 and a trace at most 3000 steps here.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="nqueens" />
      </Stack>
    </Screen>
  );
}
