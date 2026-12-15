import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { GROUPBY_FUNCS, fmtGroupBy, parseGroupBy, solveGroupBy, type GroupByResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EMP = 'dept, name, salary\nCSE, Asha, 50\nCSE, Ravi, 40\nECE, Meena, 45\nIT, John, 60\nIT, Sara, 25\nECE, Kiran, 30';
const MARKS = 'student, course, marks\nS1, DBMS, 80\nS2, DBMS, NULL\nS3, OS, 70\nS4, OS, 90\nS5, CN, NULL';
const CITY = 'name, city, age\nAnu, Pune, 21\nBen, NULL, 23\nCal, Pune, 19\nDev, Delhi, 22\nEva, NULL, 20';

const EXAMPLES: { label: string; table: string; group: string; fn: string; agg: string; having: string }[] = [
  { label: 'SUM per dept, HAVING > 80', table: EMP, group: 'dept', fn: 'SUM', agg: 'salary', having: '> 80' },
  { label: 'COUNT(marks) skips NULL', table: MARKS, group: 'course', fn: 'COUNT', agg: 'marks', having: '' },
  { label: 'AVG with a NULL group', table: MARKS, group: 'course', fn: 'AVG', agg: 'marks', having: '>= 75' },
  { label: 'NULL keys group together', table: CITY, group: 'city', fn: 'COUNT', agg: '*', having: '' },
];

/** One bar per group: the aggregate's value, the HAVING threshold as a line, dropped groups dashed. */
function Bars({ r, width }: { r: GroupByResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 210;
  const top = 24;
  const bottom = h - 34;
  const vals = r.groups.map((g) => g.value ?? 0);
  const t = r.input.having?.value;
  const hi = Math.max(...vals, t ?? 0, 1);
  const lo = Math.min(...vals, t ?? 0, 0);
  const y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const n = r.groups.length;
  const slot = (w - 16) / n;
  const bw = Math.min(46, slot * 0.6);
  return (
    <Svg width={w} height={h}>
      <Line x1={8} y1={y(0)} x2={w - 8} y2={y(0)} stroke={c.text} strokeOpacity={0.5} />
      {r.groups.map((g, i) => {
        const x = 8 + slot * i + (slot - bw) / 2;
        const colour = g.kept ? c.accent : c.danger;
        const v = g.value;
        return (
          <G key={i}>
            {v !== null ? (
              <Rect x={x} y={Math.min(y(v), y(0))} width={bw} height={Math.max(1, Math.abs(y(v) - y(0)))} fill={colour} fillOpacity={0.25} stroke={colour} strokeWidth={2} strokeDasharray={g.kept ? undefined : '5 3'} />
            ) : null}
            <SvgText x={x + bw / 2} y={v === null ? y(0) - 6 : Math.min(y(v), y(0)) - 5} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {fmtGroupBy(v)}
            </SvgText>
            <SvgText x={x + bw / 2} y={h - 16} fontSize={11} textAnchor="middle" fill={c.text}>
              {fmtGroupBy(g.key).slice(0, 8)}
            </SvgText>
            <SvgText x={x + bw / 2} y={h - 3} fontSize={9} textAnchor="middle" fill={c.text}>
              {g.kept ? 'kept' : 'dropped'}
            </SvgText>
          </G>
        );
      })}
      {t !== undefined ? (
        <G>
          <Line x1={8} y1={y(t)} x2={w - 8} y2={y(t)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
          <SvgText x={w - 10} y={y(t) - 5} fontSize={10} textAnchor="end" fill={c.text}>
            {`HAVING ${r.input.having!.op} ${fmtGroupBy(t)}`}
          </SvgText>
        </G>
      ) : null}
    </Svg>
  );
}

export default function GroupByLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [table, setTable] = useState(e0.table);
  const [group, setGroup] = useState(e0.group);
  const [fn, setFn] = useState(e0.fn);
  const [agg, setAgg] = useState(e0.agg);
  const [having, setHaving] = useState(e0.having);
  const [width, setWidth] = useState(320);
  const parsed = parseGroupBy(table, group, fn, agg, having);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GroupByResult>(() => solveGroupBy(parseGroupBy(e0.table, e0.group, e0.fn, e0.agg, e0.having).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGroupBy(parsed.values));
  const r = last;
  const cols = r.input.columns;
  const groupOf = new Map<number, number>();
  r.groups.forEach((g, gi) => g.rows.forEach((ri) => groupOf.set(ri, gi)));

  return (
    <Screen title="GROUP BY and HAVING" subtitle="SQL aggregation on a small table: rows sorted into groups, COUNT, SUM, AVG, MIN or MAX for each, how NULL is treated, and which groups HAVING keeps." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={table === e.table && group === e.group && fn === e.fn && agg === e.agg && having === e.having}
                  onPress={() => {
                    setTable(e.table);
                    setGroup(e.group);
                    setFn(e.fn);
                    setAgg(e.agg);
                    setHaving(e.having);
                  }}
                  testID={`gb-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Table t: column names, then one row per line (NULL or empty for missing)" value={table} onChangeText={setTable} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 140, fontFamily: 'monospace' }} testID="gb-table" />
            <Input label="GROUP BY column" value={group} onChangeText={setGroup} autoCapitalize="none" testID="gb-group" />
            <Row wrap gap={space.xs}>
              {GROUPBY_FUNCS.map((f) => (
                <Chip key={f} label={f} selected={fn === f} onPress={() => setFn(f)} testID={`gb-fn-${f.toLowerCase()}`} />
              ))}
            </Row>
            <Input label="Aggregated column (* for COUNT(*))" value={agg} onChangeText={setAgg} autoCapitalize="none" testID="gb-agg" />
            <Input label="HAVING the aggregate (such as > 80; empty for none)" value={having} onChangeText={setHaving} autoCapitalize="none" testID="gb-having" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="gb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Aggregate per group</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of ${r.sql}: ${r.groups.map((g) => `${fmtGroupBy(g.key)} ${fmtGroupBy(g.value)} ${g.kept ? 'kept' : 'dropped'}`).join(', ')}.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="group kept" />
              <LegendItem color={c.danger} mark="┅" label="dropped by HAVING" />
              {r.input.having ? <LegendItem color={c.secondary} mark="┅" label="HAVING threshold" /> : null}
            </Row>
            <MonoTable
              label="Groups"
              header={[cols[r.input.group]!, 'Rows', 'Values used', `${r.input.fn}(${r.input.agg < 0 ? '*' : cols[r.input.agg]})`, 'HAVING']}
              rows={r.groups.map((g) => [fmtGroupBy(g.key), String(g.rows.length), String(g.used), fmtGroupBy(g.value), g.kept ? 'kept' : 'dropped'])}
              testID="gb-groups"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rows sorted into groups</T>
            <MonoTable
              label="Table rows with their group"
              header={['#', ...cols, 'Group']}
              rows={r.input.rows.map((row, i) => [String(i + 1), ...row.map(fmtGroupBy), fmtGroupBy(r.groups[groupOf.get(i)!]!.key)])}
              testID="gb-rows"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'GROUP BY makes one output row per distinct value of the column. WHERE filters rows before grouping; HAVING filters whole groups after the aggregates are worked out, so only HAVING can test SUM, AVG or COUNT.'}</T>
            <T variant="small">{'Every aggregate except COUNT(*) skips NULL values. COUNT of only NULLs is 0, but SUM, AVG, MIN and MAX of only NULLs are NULL, and a comparison with NULL is unknown, so HAVING drops that group.'}</T>
            <T variant="small">{'All NULL keys go into a single group, even though NULL = NULL is not true in a WHERE clause.'}</T>
            <T variant="caption" tone="faint">{'One GROUP BY column, one aggregate and one HAVING comparison; groups are listed in sorted order with NULL last (SQL itself promises no order without ORDER BY). Up to 20 rows.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="groupby" />
      </Stack>
    </Screen>
  );
}
