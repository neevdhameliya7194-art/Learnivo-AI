import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { nullShow, parseNulls, solveNulls, type NullsResult, type Tv } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const TABLE = 'name, dept, salary, bonus\nAsha, CS, 60000, 5000\nRavi, EE, 45000, NULL\nMeera, NULL, 52000, 2000\nKiran, CS, NULL, NULL\nSara, ME, 38000, 0\nDev, EE, 70000, 1000';
const EXAMPLES = [
  { label: 'OR with a NULL', where: "salary > 50000 OR dept = 'CS'" },
  { label: 'NOT and NULL', where: "NOT (dept = 'CS')" },
  { label: 'The NOT IN trap', where: "dept NOT IN ('CS', NULL)" },
  { label: 'AND with a NULL', where: 'salary > 40000 AND bonus <> 0' },
];
const WORD: Record<Tv, string> = { T: 'TRUE', F: 'FALSE', U: 'UNKNOWN' };

/** One row per table row, one column per comparison and the whole condition: T, F or U in each cell. */
function Grid({ r, width }: { r: NullsResult; width: number }) {
  const { c } = useTheme();
  const color: Record<Tv, string> = { T: c.success, F: c.danger, U: c.warning };
  const k = r.input.atoms.length;
  const label = 70;
  const cellW = Math.min(56, (width - label - 4) / (k + 1));
  const rowH = 28;
  const top = 22;
  const height = top + r.rows.length * rowH + 4;
  return (
    <Svg width={width} height={height}>
      <G>
        {[...r.input.atoms.map((a) => `c${a.id + 1}`), 'WHERE'].map((h, j) => (
          <SvgText key={h} x={label + (j + 0.5) * cellW} y={top - 8} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
            {h}
          </SvgText>
        ))}
        {r.rows.map((row, i) => (
          <G key={i}>
            <SvgText x={label - 6} y={top + i * rowH + 18} fontSize={11} fill={c.text} textAnchor="end">
              {nullShow(row.cells[0]!).slice(0, 10)}
            </SvgText>
            {[...row.atoms, row.result].map((v, j) => (
              <G key={j}>
                <Rect x={label + j * cellW + 2} y={top + i * rowH + 2} width={cellW - 4} height={rowH - 4} rx={5} fill={color[v]} fillOpacity={j === k ? 0.3 : 0.16} stroke={j === k ? color[v] : 'none'} strokeWidth={1.5} />
                <SvgText x={label + (j + 0.5) * cellW} y={top + i * rowH + 18} fontSize={12} fill={c.text} textAnchor="middle" fontWeight="bold">
                  {v}
                </SvgText>
              </G>
            ))}
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function NullsLab() {
  const { c } = useTheme();
  const [table, setTable] = useState(TABLE);
  const [where, setWhere] = useState(EXAMPLES[0]!.where);
  const [width, setWidth] = useState(320);
  const parsed = parseNulls(table, where);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NullsResult>(() => solveNulls(parseNulls(TABLE, EXAMPLES[0]!.where).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNulls(parsed.values));
  const r = last;

  return (
    <Screen title="NULLs and three-valued logic" subtitle="Run a WHERE clause on a table with missing values: TRUE, FALSE or UNKNOWN for every comparison and row, and why UNKNOWN rows vanish." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={table === TABLE && where === e.where}
                  onPress={() => {
                    setTable(TABLE);
                    setWhere(e.where);
                  }}
                  testID={`nl-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Table: column names, then one row per line (commas between values, NULL for missing)" value={table} onChangeText={setTable} multiline autoCapitalize="none" autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 140 }} testID="nl-table" />
            <Input label="WHERE condition: =, <>, <, <=, >, >=, IS NULL, IN (…), AND, OR, NOT, brackets" value={where} onChangeText={setWhere} autoCapitalize="none" autoCorrect={false} style={{ fontFamily: 'monospace' }} testID="nl-where" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="nl-kept">{`Kept: ${r.rows.filter((x) => x.result === 'T').map((x) => nullShow(x.cells[0]!)).join(', ') || 'none'}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Row by row</T>
            {r.input.atoms.map((a) => (
              <T key={a.id} variant="small" style={{ fontFamily: 'monospace' }} testID={`nl-atom-${a.id}`}>
                {`c${a.id + 1}: ${a.text}`}
              </T>
            ))}
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Truth values per row: ${r.rows.map((x) => `${nullShow(x.cells[0]!)} ${WORD[x.result]}`).join(', ')}.`}
            >
              <Grid r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.success} mark="T" label="TRUE: WHERE keeps the row" />
              <LegendItem color={c.danger} mark="F" label="FALSE" />
              <LegendItem color={c.warning} mark="U" label="UNKNOWN: dropped too" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The table with its result</T>
            <MonoTable label="Table rows and the WHERE result" header={[...r.input.cols, 'WHERE']} rows={r.rows.map((x) => [...x.cells.map(nullShow), WORD[x.result]])} testID="nl-table-out" />
            <MonoTable
              label="Three-valued truth tables"
              header={['p', 'q', 'p AND q', 'p OR q', 'NOT p']}
              rows={(['T', 'U', 'F'] as Tv[]).flatMap((p) =>
                (['T', 'U', 'F'] as Tv[]).map((q) => [p, q, p === 'F' || q === 'F' ? 'F' : p === 'U' || q === 'U' ? 'U' : 'T', p === 'T' || q === 'T' ? 'T' : p === 'U' || q === 'U' ? 'U' : 'F', p === 'T' ? 'F' : p === 'F' ? 'T' : 'U']),
              )}
              testID="nl-truth"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Any comparison with NULL, even NULL = NULL, is UNKNOWN. Test for missing values with IS NULL or IS NOT NULL, which are always TRUE or FALSE.'}</T>
            <T variant="small">{'FALSE AND anything is FALSE, TRUE OR anything is TRUE; otherwise an UNKNOWN side makes the result UNKNOWN. NOT UNKNOWN is still UNKNOWN.'}</T>
            <T variant="small">{'WHERE keeps only TRUE rows, so a row can be missing from both WHERE c and WHERE NOT c. x NOT IN (list with a NULL) is never TRUE: a classic bug in subqueries.'}</T>
            <T variant="caption" tone="faint">
              {'Numbers compare as numbers and everything else as text, case-sensitively. Aggregates such as COUNT(column), which skip NULLs, are in the GROUP BY lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nulls" />
      </Stack>
    </Screen>
  );
}
