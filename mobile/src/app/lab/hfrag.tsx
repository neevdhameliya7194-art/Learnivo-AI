import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseHf, solveHf, type HfResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const STAFF = 'id, name, city, salary\n1, Asha, Pune, 30000\n2, Ravi, Delhi, 52000\n3, Meera, Pune, 61000\n4, Kabir, Surat, 28000\n5, Tara, Delhi, 47000\n6, Dev, Pune, 45000';
const EXAMPLES = [
  { label: 'City and salary', table: STAFF, preds: 'city = Pune\nsalary > 50000', query: 'city = Pune' },
  { label: 'One city per site', table: STAFF, preds: 'city = Pune\ncity = Delhi', query: 'city = Delhi and salary > 50000' },
  { label: 'Salary bands', table: STAFF, preds: 'salary < 30000\nsalary < 50000\nsalary < 90000', query: 'salary >= 50000' },
];

/** Every row and the fragment it goes to; fragments that the query needs have a thick frame. */
function Split({ r, width }: { r: HfResult; width: number }) {
  const { c } = useTheme();
  const { rows, query } = r.input;
  const h = Math.max(rows.length * 30, r.fragments.length * 46) + 16;
  const boxW = Math.min(118, width * 0.36);
  const rowY = (i: number) => 8 + ((i + 0.5) * (h - 16)) / rows.length;
  const boxY = (i: number) => 8 + ((i + 0.5) * (h - 16)) / r.fragments.length;
  const colours = [c.accent, c.secondary, c.warning, c.danger];
  const max = Math.max(4, Math.floor((boxW - 12) / 7));
  return (
    <Svg width={width} height={h}>
      {rows.map((row, i) => {
        const f = r.home[i]!;
        const text = row.slice(0, 2).join(' ');
        return (
          <G key={i}>
            <Line x1={boxW + 2} y1={rowY(i)} x2={width - boxW - 2} y2={boxY(f)} stroke={colours[f % 4]} strokeWidth={2.5} strokeDasharray={f > 3 ? '5,4' : undefined} />
            <Rect x={1} y={rowY(i) - 12} width={boxW} height={24} rx={6} fill={colours[f % 4]} fillOpacity={0.16} stroke={colours[f % 4]} strokeWidth={1} />
            <SvgText x={9} y={rowY(i) + 4.5} fontSize={12} fill={c.text}>
              {text.length > max ? `${text.slice(0, max - 1)}…` : text}
            </SvgText>
          </G>
        );
      })}
      {r.fragments.map((f, i) => {
        const on = query.length > 0 && f.needed;
        return (
          <G key={f.name}>
            <Rect x={width - boxW - 2} y={boxY(i) - 18} width={boxW} height={36} rx={8} fill={colours[i % 4]} fillOpacity={0.16} stroke={on ? c.text : colours[i % 4]} strokeWidth={on ? 3 : 1} />
            <SvgText x={width - boxW / 2 - 2} y={boxY(i) + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`${f.name}: ${f.rows.length} row${f.rows.length === 1 ? '' : 's'}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function HorizontalFragmentationLab() {
  const { c } = useTheme();
  const [t, setT] = useState<{ table: string; preds: string; query: string }>(EXAMPLES[0]!);
  const [pickF, setF] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseHf(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<HfResult>(() => solveHf(parseHf(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveHf(parsed.values));
  const shown = Math.min(pickF, r.fragments.length - 1);
  const f = r.fragments[shown]!;
  const { columns, rows, query } = r.input;
  const needed = r.fragments.filter((x) => x.needed).map((x) => x.name);

  return (
    <Screen title="Horizontal fragmentation" subtitle="Split the rows of a table over several sites, by rules." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={t.table === e.table && t.preds === e.preds && t.query === e.query} onPress={() => setT(e)} testID={`hf-example-${i}`} />
              ))}
            </Row>
            <Input label="Table: names first, then one row per line" value={t.table} onChangeText={(v) => setT({ ...t, table: v })} multiline autoCorrect={false} autoCapitalize="none" testID="hf-data" />
            <Input label="Simple predicates, one per line" value={t.preds} onChangeText={(v) => setT({ ...t, preds: v })} multiline autoCorrect={false} autoCapitalize="none" testID="hf-preds" />
            <Input label="A query asks for (may stay empty)" value={t.query} onChangeText={(v) => setT({ ...t, query: v })} autoCorrect={false} autoCapitalize="none" testID="hf-query" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={r.fragments.map((x) => `${x.name}, ${x.condition}: ${x.rows.length} rows`).join('. ')}>
              <Split r={r} width={width} />
            </View>
            {query.length ? (
              <>
                <Row wrap gap={space.sm}>
                  <LegendItem color={c.text} mark="□" label="the query must look here" />
                </Row>
                <T variant="small" testID="hf-needed">
                  {`The query (${query.map((q) => q.text).join(' and ')}) needs ${needed.join(', ')}: ${needed.length} of ${r.fragments.length} fragments.`}
                </T>
              </>
            ) : null}
            <View testID="hf-list">
              {r.fragments.map((x) => (
                <T key={x.name} variant="small">
                  {`${x.name}: ${x.condition}`}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rows of one fragment</T>
            <Row wrap gap={space.xs}>
              {r.fragments.map((x, i) => (
                <Chip key={x.name} label={x.name} selected={shown === i} onPress={() => setF(i)} testID={`hf-show-${i}`} />
              ))}
            </Row>
            {f.rows.length ? (
              <MonoTable label={`Rows of ${f.name}`} header={columns} rows={f.rows.map((i) => rows[i]!)} testID="hf-table" />
            ) : (
              <T variant="small" testID="hf-empty">
                No row at the moment. The fragment is still needed: a new row may belong to it.
              </T>
            )}
            {r.impossible.length ? (
              <View testID="hf-impossible">
                <T variant="smallStrong">Minterms that contradict themselves</T>
                {r.impossible.map((m) => (
                  <T key={m.full} variant="small">
                    {m.full}
                  </T>
                ))}
              </View>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'n predicates → 2ⁿ minterms\nFᵢ = σ(minterm i)(R)\nR = F₁ ∪ F₂ ∪ …'}
            </T>
            <T variant="small">A minterm takes every predicate or its opposite. So each row fits exactly one of them: nothing is lost (complete) and nothing is stored twice (disjoint).</T>
            <T variant="small">Choose the predicates from the conditions that programs really use. Then most queries need one site only.</T>
            <T variant="caption" tone="faint">
              Only comparisons of one column with a constant. Numbers may have decimals, so a range such as “above 5 and below 6” counts as possible. Capital letters in text make no difference. Missing values, vertical fragments and fragments that follow another table are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hfrag" />
      </Stack>
    </Screen>
  );
}
