import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { FISHER_EXAMPLES, FISHER_TAILS, fmtFisher, parseFisher, solveFisher, type FisherResult, type FisherTail } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { a: string; b: string; c: string; d: string; tail: FisherTail; alpha: string };

/** Chance of every possible top-left count; the bars in the p-value are filled. */
function ChanceChart({ r, width }: { r: FisherResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const H = 190;
  const [left, right, top, bottom] = [42, 8, 18, 36];
  const max = Math.max(...r.rows.map((x) => x.p));
  const step = (w - left - right) / r.rows.length;
  const y = (p: number) => H - bottom - (p / max) * (H - top - bottom);
  const every = Math.ceil(r.rows.length / 12);
  return (
    <Svg width={w} height={H}>
      <G>
        {[0, 0.5, 1].map((t) => (
          <G key={t}>
            <Line x1={left} y1={y(t * max)} x2={w - right} y2={y(t * max)} stroke={c.border} strokeWidth={1} />
            <SvgText x={left - 5} y={y(t * max) + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
              {String(Number((t * max).toPrecision(2)))}
            </SvgText>
          </G>
        ))}
        {r.rows.map((x, i) => (
          <G key={x.a}>
            <Rect x={left + i * step + step * 0.12} y={y(x.p)} width={step * 0.76} height={H - bottom - y(x.p)} fill={x.counted ? c.warning : c.textMuted} fillOpacity={x.counted ? 0.55 : 0.15} stroke={x.counted ? c.warning : c.textMuted} strokeWidth={x.a === r.input.a ? 3 : 1} />
            {i % every === 0 || x.a === r.input.a ? (
              <SvgText x={left + (i + 0.5) * step} y={H - bottom + 14} fontSize={11} fontWeight={x.a === r.input.a ? '700' : '400'} textAnchor="middle" fill={x.a === r.input.a ? c.text : c.textMuted}>
                {String(x.a)}
              </SvgText>
            ) : null}
          </G>
        ))}
        <SvgText x={(left + w - right) / 2} y={H - 5} fontSize={11} textAnchor="middle" fill={c.textMuted}>
          successes in the first group
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ a: e.a, b: e.b, c: e.c, d: e.d, tail: e.tail, alpha: e.alpha });
const START = pickFields(FISHER_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseFisher(f);
  return v.values ? { r: solveFisher(v.values) } : { error: v.error };
};
const INPUTS: { key: 'a' | 'b' | 'c' | 'd'; label: string }[] = [
  { key: 'a', label: 'Group 1: success' },
  { key: 'b', label: 'Group 1: failure' },
  { key: 'c', label: 'Group 2: success' },
  { key: 'd', label: 'Group 2: failure' },
];
const RULE: Record<FisherTail, string> = {
  two: 'every table that is no more likely than the one seen',
  greater: 'the table seen and those with more successes in group 1',
  less: 'the table seen and those with fewer successes in group 1',
};

export default function FisherExactLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FisherResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { a, b, c: c0, d, tail } = r.input;
  const fm = fmtFisher;
  const counted = r.rows.filter((x) => x.counted);

  return (
    <Screen title="Fisher’s exact test" subtitle="Compare two small groups with exact counting, where a chi-square test cannot be trusted." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FISHER_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`fe-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="number-pad" autoCorrect={false} testID={`fe-${x.key}`} />
                </View>
              ))}
            </Row>
            <T variant="smallStrong">Question asked</T>
            <Row wrap gap={space.xs}>
              {FISHER_TAILS.map((x) => (
                <Chip key={x.id} label={x.name} selected={f.tail === x.id} onPress={() => setF({ ...f, tail: x.id })} testID={`fe-tail-${x.id}`} />
              ))}
            </Row>
            <Input label="Significance level" value={f.alpha} onChangeText={(t) => setF({ ...f, alpha: t })} keyboardType="decimal-pad" autoCorrect={false} testID="fe-alpha" />
            {now.error ? (
              <T variant="small" tone="danger" testID="fe-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fe-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The table and its totals</T>
            <MonoTable
              label="Counts with row and column totals"
              header={['', 'Success', 'Failure', 'Total']}
              rows={[
                ['Group 1', String(a), String(b), String(r.row1)],
                ['Group 2', String(c0), String(d), String(r.row2)],
                ['Total', String(r.col1), String(r.col2), String(r.n)],
              ]}
              testID="fe-table"
            />
            <T variant="small" testID="fe-expected">{`If the groups were alike, group 1 would have ${fm(r.expected)} successes on average. The smallest expected count is ${fm(r.smallestExpected)}, ${r.smallestExpected < 5 ? 'below 5, so a chi-square test would be a poor choice here' : 'at least 5, so a chi-square test would be acceptable too'}.`}</T>
            <T variant="small" testID="fe-odds">{r.odds === null ? 'The odds ratio needs a division by 0, so it is not given.' : `Odds ratio = (${a} × ${d}) ÷ (${b} × ${c0}) = ${fm(r.odds)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every table with these totals</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of ${r.rows.length} possible tables. The one seen has chance ${fm(r.pObserved)}. ${counted.length} of them count towards p.`}
              style={{ alignItems: 'center' }}
            >
              <ChanceChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="■" label="counted in p" />
              <LegendItem color={c.textMuted} mark="□" label="not counted" />
              <LegendItem color={c.text} mark="▣" label="thick border: table seen" />
            </Row>
            <T variant="small" testID="fe-seen">{`1. P(${a}) = C(${r.row1}, ${a}) × C(${r.row2}, ${r.col1 - a}) ÷ C(${r.n}, ${r.col1}) = ${fm(r.pObserved)}.`}</T>
            <T variant="small" testID="fe-sum">{`2. p adds up ${RULE[tail]}: ${counted.length > 6 ? `${counted.length} tables` : counted.map((x) => fm(x.p)).join(' + ')} = ${fm(r.p)}.`}</T>
            <MonoTable label="Chance of each possible table" header={['Group 1 successes', 'Chance', 'In p']} rows={r.rows.map((x) => [`${x.a}${x.a === a ? ' (seen)' : ''}`, fm(x.p), x.counted ? 'yes' : 'no'])} testID="fe-rows" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Keep every total fixed and count how many ways each table can happen. If the groups are really alike, those ways are equally likely, so p comes from counting and no approximation is needed.'}</T>
            <T variant="small">{'Use it when an expected count is below 5. With large counts the chi-square test gives nearly the same answer.'}</T>
            <T variant="small">{'A large p does not prove the groups are the same. Small samples often cannot show a real difference.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: two groups, two outcomes, up to 60 in each cell. The two-sided p adds all tables no more likely than the one seen; some books double the one-sided value instead. Choose the question before looking at the data.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fisherexact" />
      </Stack>
    </Screen>
  );
}
