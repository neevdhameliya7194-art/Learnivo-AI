import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseHungarian, solveHungarian, type HungarianResult, type HungarianStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two rounds of adjusting', costs: '11 11 8 3\n5 4 2 20\n20 20 17 1\n11 8 15 3', max: false },
  { label: 'Enough lines at once', costs: '10 12 19 11\n5 10 7 8\n12 14 13 11\n8 15 11 9', max: false },
  { label: 'Five machines', costs: '12 4 3 6 7\n10 19 5 11 15\n4 10 8 6 14\n11 14 3 10 16\n12 12 14 15 12', max: false },
  { label: 'Unbalanced: 4 workers, 5 jobs', costs: '9 11 14 11 7\n6 15 13 13 10\n12 13 6 8 8\n11 9 10 12 9', max: false },
  { label: 'Maximise profit', costs: '16 10 14 11\n14 11 15 15\n15 15 13 12\n13 12 14 15', max: true },
] as const;

const TITLES: Record<HungarianStep['kind'], string> = {
  start: 'Starting table',
  rows: 'After row reduction',
  cols: 'After column reduction',
  cover: 'Zeros covered by lines',
  adjust: 'After adjusting',
  assign: 'Assignment of zeros',
};

/** The working table of one step: lines over covered rows and columns, zeros marked, chosen cells boxed. */
function Table({ r, step, width }: { r: HungarianResult; step: HungarianStep; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  const w = Math.max(260, Math.min(width, 440));
  const head = 34;
  const cell = Math.min(56, (w - head - 4) / n);
  const h = head + cell * n + 4;
  const x = (j: number) => head + j * cell;
  const y = (i: number) => head + i * cell;
  const showLines = step.kind === 'cover';
  const dummyRow = (i: number) => i >= r.rows;
  const dummyCol = (j: number) => j >= r.cols;
  const desc = step.matrix.map((row, i) => `${r.rowNames[i]}: ${row.join(' ')}`).join('; ');
  return (
    <Svg width={head + cell * n + 4} height={h} accessibilityLabel={`${TITLES[step.kind]}. ${desc}.`}>
      <G>
        {r.colNames.map((name, j) => (
          <SvgText key={`c${name}`} x={x(j) + cell / 2} y={head - 12} fontSize={12} fontWeight="bold" fill={dummyCol(j) ? c.textMuted : c.text} textAnchor="middle">
            {dummyCol(j) ? `${name}*` : name}
          </SvgText>
        ))}
        {r.rowNames.map((name, i) => (
          <SvgText key={`r${name}`} x={head - 6} y={y(i) + cell / 2 + 4} fontSize={12} fontWeight="bold" fill={dummyRow(i) ? c.textMuted : c.text} textAnchor="end">
            {dummyRow(i) ? `${name}*` : name}
          </SvgText>
        ))}
        {step.matrix.map((row, i) =>
          row.map((v, j) => {
            const chosen = step.assigned[i] === j;
            const zero = v === 0;
            return (
              <G key={`${i}-${j}`}>
                <Rect x={x(j)} y={y(i)} width={cell} height={cell} fill={zero ? c.accent : c.card} fillOpacity={zero ? 0.18 : 1} stroke={c.border} strokeWidth={1} />
                {chosen ? <Rect x={x(j) + 4} y={y(i) + 4} width={cell - 8} height={cell - 8} rx={6} fill="none" stroke={c.accent} strokeWidth={2.5} /> : null}
                <SvgText x={x(j) + cell / 2} y={y(i) + cell / 2 + 5} fontSize={cell < 44 ? 13 : 15} fontWeight={zero ? 'bold' : 'normal'} fill={c.text} textAnchor="middle">
                  {v}
                </SvgText>
              </G>
            );
          }),
        )}
        {showLines
          ? step.coverRows.map((on, i) => (on ? <Rect key={`lr${i}`} x={head - 2} y={y(i) + cell / 2 - 3} width={cell * n + 4} height={6} rx={3} fill={c.secondary} fillOpacity={0.55} /> : null))
          : null}
        {showLines
          ? step.coverCols.map((on, j) => (on ? <Rect key={`lc${j}`} x={x(j) + cell / 2 - 3} y={head - 2} width={6} height={cell * n + 4} rx={3} fill={c.secondary} fillOpacity={0.55} /> : null))
          : null}
      </G>
    </Svg>
  );
}

const solve = (costs: string, max: boolean) => {
  const v = parseHungarian(costs, max);
  return v.values ? { r: solveHungarian(v.values) } : { error: v.error };
};

export default function HungarianLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0];
  const [costs, setCosts] = useState<string>(e0.costs);
  const [max, setMax] = useState<boolean>(e0.max);
  const [width, setWidth] = useState(320);
  const now = solve(costs, max);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HungarianResult>(() => solve(e0.costs, e0.max).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Assignment problem (Hungarian method)" subtitle="Give each worker exactly one job at the least total cost (or the most profit): reduce rows and columns, cover the zeros with the fewest lines and adjust until an assignment of zeros appears." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={costs === e.costs && max === e.max}
                  onPress={() => {
                    setCosts(e.costs);
                    setMax(e.max);
                  }}
                  testID={`hu-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Cost table: one worker per line, one column per job" value={costs} onChangeText={setCosts} multiline numberOfLines={5} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="hu-costs" />
            <T variant="smallStrong">Goal</T>
            <Row wrap gap={space.xs}>
              <Chip label="Least cost" selected={!max} onPress={() => setMax(false)} testID="hu-min" />
              <Chip label="Most profit" selected={max} onPress={() => setMax(true)} testID="hu-max" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="hu-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Whole numbers from 0 to 999 separated by spaces, 2 to 6 workers and 2 to 6 jobs. Workers are W1, W2…, jobs J1, J2…'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hu-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="hu-summary">
              {`After the row and column reductions ${r.firstLines} line${r.firstLines === 1 ? '' : 's'} cover${r.firstLines === 1 ? 's' : ''} every zero; ${r.rounds === 0 ? 'that is already n, so no adjusting is needed.' : `${r.rounds} round${r.rounds === 1 ? '' : 's'} of adjusting bring${r.rounds === 1 ? 's' : ''} it to ${r.n}.`}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hu-step-title">
              {TITLES[step.kind]}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Table r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="0" label="Zero" />
              <LegendItem color={c.secondary} mark="—" label="Covering line" />
              <LegendItem color={c.accent} mark="□" label="Assigned cell" />
              {r.n > r.rows || r.n > r.cols ? <LegendItem color={c.textMuted} mark="*" label="Dummy (cost 0)" /> : null}
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Subtracting a number from a whole row or column changes every assignment’s total by the same amount, so the best assignment does not move. That is why the reductions and the adjusting step are safe.'}</T>
            <T variant="small">{'The fewest lines that cover all zeros equals the most zeros you can pick with no two in a row or column (König’s theorem). n lines means a full assignment of zeros exists. Fewer lines: take the smallest uncovered entry k, subtract it from uncovered entries and add it where lines cross.'}</T>
            <T variant="small">{'Unbalanced tables get dummy rows or columns of zeros; a dummy worker means a job is left unfilled. To maximise, subtract every entry from the largest and minimise.'}</T>
            <T variant="caption" tone="faint">
              {'When several assignments tie, books may box different zeros; the total is the same, and the lab says how many assignments reach it. Forbidden pairs (a cost of M) are not supported here; a very large cost has the same effect.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hungarian" />
      </Stack>
    </Screen>
  );
}
