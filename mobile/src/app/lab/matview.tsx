import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { MATVIEW_EXAMPLES, parseMatView, solveMatView, type MatViewCell, type MatViewFields, type MatViewResult, type MatViewStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const CELLS: MatViewCell[] = ['count', 'sum', 'min', 'max'];
const NAME = 72;
const COL = 60;
const ROW = 30;

/** The rows of the view; cells changed in this step are tinted. */
function Grid({ s }: { s: MatViewStep }) {
  const { c } = useTheme();
  return (
    <Svg width={NAME + 4 * COL + 4} height={(s.view.length + 1) * ROW + 4}>
      <G>
        {CELLS.map((k, j) => (
          <SvgText key={k} x={NAME + (j + 0.5) * COL} y={20} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {k}
          </SvgText>
        ))}
        <Line x1={0} y1={ROW} x2={NAME + 4 * COL} y2={ROW} stroke={c.textMuted} strokeWidth={1.2} />
        {s.view.map((g, i) => {
          const y = (i + 1) * ROW + 2;
          return (
            <G key={g.group}>
              <SvgText x={4} y={y + 19} fontSize={13} fontWeight="700" fill={c.text}>
                {g.group}
              </SvgText>
              {CELLS.map((k, j) => {
                const mine = s.change?.group === g.group;
                const again = mine && s.reread.includes(k);
                const changed = mine && s.touched.includes(k);
                return (
                  <G key={k}>
                    {again || changed ? <Rect x={NAME + j * COL + 3} y={y + 2} width={COL - 6} height={ROW - 5} rx={5} fill={again ? c.warning : c.accent} fillOpacity={0.2} stroke={again ? c.warning : c.accent} strokeWidth={2} strokeDasharray={again ? '4 3' : undefined} /> : null}
                    <SvgText x={NAME + (j + 0.5) * COL} y={y + 19} fontSize={13} textAnchor="middle" fill={c.text}>
                      {g[k]}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = MATVIEW_EXAMPLES[1]!.fields;

export default function MatViewLab() {
  const { c } = useTheme();
  const [t, setT] = useState<MatViewFields>(START);
  const parsed = parseMatView(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MatViewResult>(() => solveMatView(parseMatView(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMatView(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;

  return (
    <Screen title="Materialised view" subtitle="A stored answer is fast to read. Who keeps it right?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MATVIEW_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`mtv-example-${i}`} />
              ))}
            </Row>
            <Input label="Table: name and amount" value={t.rows} onChangeText={(x) => setT({ ...t, rows: x })} autoCorrect={false} testID="mtv-rows" />
            <Input label="Changes: + insert, - delete" value={t.changes} onChangeText={(x) => setT({ ...t, changes: x })} autoCorrect={false} testID="mtv-changes" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mtv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mtv-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The view after each change</T>
            <View accessible accessibilityRole="image" accessibilityLabel={now.view.length ? now.view.map((g) => `${g.group}: count ${g.count}, sum ${g.sum}, min ${g.min}, max ${g.max}`).join('. ') : 'The view is empty.'} style={{ alignItems: 'center' }}>
              <Grid s={now} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="from the change alone" />
              <LegendItem color={c.warning} mark="◌" label="table read again" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rows of the table read</T>
            <MonoTable label="Rows read in each step" header={['change', 'incremental', 'full refresh']} rows={[...r.steps.slice(1).map((q) => [`${q.change!.kind === 'insert' ? '+' : '−'}${q.change!.group} ${q.change!.amount}`, String(q.reads), String(q.fullReads)]), ['total', String(r.reads), String(r.fullEach)]]} testID="mtv-table" />
            <T variant="small" testID="mtv-once">{`One full refresh after all the changes reads only ${r.fullOnce} ${r.fullOnce === 1 ? 'row' : 'rows'}, but until then the view gives old answers.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'CREATE MATERIALIZED VIEW v AS\nSELECT name, COUNT(*), SUM(x),\n       MIN(x), MAX(x)\nFROM t GROUP BY name'}
            </T>
            <T variant="small">{'An ordinary view stores only the query and runs it each time. A materialised view stores the result.'}</T>
            <T variant="small">{'COUNT and SUM can always be updated from the change alone. AVG is SUM ÷ COUNT, so store those two. MIN and MAX are the hard ones after a delete.'}</T>
            <T variant="caption" tone="faint">
              {'Without an index: a second look at the table reads every row. An index on (name, amount) would find the next smallest or largest at once. The work of finding the row to delete is not counted. Database systems differ in which views they can update by themselves.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="matview" />
      </Stack>
    </Screen>
  );
}
