import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { SPRT_EXAMPLES, fmtSprt, parseSprt, solveSprt, type SprtFields, type SprtResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The count of defective items walking between the two boundary lines. */
function Walk({ r }: { r: SprtResult }) {
  const { c } = useTheme();
  const n = Math.max(10, r.rows.length + 2);
  const top = Math.ceil(Math.max(r.slope * n + r.highCut, r.rows.at(-1)!.count) + 0.5);
  const X = (v: number) => 34 + (v / n) * 254;
  const Y = (v: number) => 196 - (v / top) * 178;
  // The acceptance line starts where it reaches a count of 0.
  const start = Math.min(n, r.lowCut / r.slope);
  const low = (v: number) => r.slope * v - r.lowCut;
  const high = (v: number) => r.slope * v + r.highCut;
  const step = Math.ceil(top / 6);
  const across = Math.ceil(n / 6);
  const color = r.decision === 'refuse' ? c.danger : r.decision === 'accept' ? c.success : c.secondary;
  return (
    <Svg width={300} height={230}>
      <G>
        <Polygon points={`${X(0)},${Y(high(0))} ${X(n)},${Y(high(n))} ${X(n)},${Y(top)} ${X(0)},${Y(top)}`} fill={c.danger} fillOpacity={0.16} />
        <Polygon points={`${X(start)},${Y(0)} ${X(n)},${Y(Math.max(0, low(n)))} ${X(n)},${Y(0)}`} fill={c.success} fillOpacity={0.2} />
        <Line x1={X(0)} y1={Y(high(0))} x2={X(n)} y2={Y(high(n))} stroke={c.danger} strokeWidth={2} />
        <Line x1={X(start)} y1={Y(0)} x2={X(n)} y2={Y(Math.max(0, low(n)))} stroke={c.success} strokeWidth={2} />
        <Line x1={X(0)} x2={X(n)} y1={Y(0)} y2={Y(0)} stroke={c.text} strokeWidth={1.2} />
        <Line x1={X(0)} x2={X(0)} y1={Y(0)} y2={Y(top)} stroke={c.text} strokeWidth={1.2} />
        {Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step).map((v) => (
          <SvgText key={v} x={28} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {String(v)}
          </SvgText>
        ))}
        {Array.from({ length: Math.floor(n / across) + 1 }, (_, i) => i * across).map((v) => (
          <SvgText key={v} x={X(v)} y={211} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(v)}
          </SvgText>
        ))}
        <SvgText x={X(n / 2)} y={226} fontSize={12} textAnchor="middle" fill={c.text}>
          items tested
        </SvgText>
        <SvgText x={X(0) + 6} y={Y(top) + 12} fontSize={12} fill={c.text}>
          refuse
        </SvgText>
        <Polyline points={[`${X(0)},${Y(0)}`, ...r.rows.map((x) => `${X(x.n)},${Y(x.count)}`)].join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.4} />
        {r.rows.length <= 40 ? r.rows.map((x) => (x.defective ? <Circle key={x.n} cx={X(x.n)} cy={Y(x.count)} r={3.4} fill={c.secondary} /> : null)) : null}
        <Circle cx={X(r.rows.at(-1)!.n)} cy={Y(r.rows.at(-1)!.count)} r={6} fill={color} stroke={c.card} strokeWidth={2} />
      </G>
    </Svg>
  );
}

const INPUTS: { key: 'p0' | 'p1' | 'alpha' | 'beta'; label: string }[] = [
  { key: 'p0', label: 'Good batch: defective %' },
  { key: 'p1', label: 'Bad batch: defective %' },
  { key: 'alpha', label: 'Risk: good refused %' },
  { key: 'beta', label: 'Risk: bad accepted %' },
];
const START = SPRT_EXAMPLES[0]!.fields;

export default function SprtLab() {
  const { c } = useTheme();
  const [t, setT] = useState<SprtFields>(START);
  const parsed = parseSprt(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SprtResult>(() => solveSprt(parseSprt(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSprt(parsed.values));
  const r = last;
  const i = r.input;
  const f = fmtSprt;
  const pc = (v: number) => `${f(100 * v)}%`;
  const spare = i.items.length - r.rows.length;

  return (
    <Screen title="Test one item at a time" subtitle="Stop as soon as the evidence is strong enough." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SPRT_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`spr-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`spr-${x.key}`} />
                </View>
              ))}
            </Row>
            <Input label="Items in order: G good, D defective" value={t.items} onChangeText={(v) => setT({ ...t, items: v })} autoCapitalize="characters" autoCorrect={false} testID="spr-items" />
            <Row wrap gap={space.xs}>
              <Chip label="+ good item" onPress={() => setT({ ...t, items: `${t.items}G` })} testID="spr-add-good" />
              <Chip label="+ defective item" onPress={() => setT({ ...t, items: `${t.items}D` })} testID="spr-add-bad" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="spr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="spr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {spare ? <T variant="small" testID="spr-spare">{`The last ${spare === 1 ? 'item was' : `${spare} items were`} not needed.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Defective items so far</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`The count of defective items after ${r.rows.length} items is ${r.rows.at(-1)!.count}. ${r.decision ? `It has reached the ${r.decision} line.` : 'It is still between the two lines.'}`} style={{ alignItems: 'center' }}>
              <Walk r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label="a defective item" />
              <LegendItem color={c.danger} mark="╱" label="refuse at or above" />
              <LegendItem color={c.success} mark="╱" label="accept at or below" />
            </Row>
            <T variant="small" testID="spr-high">{`Refuse when the count reaches ${f(r.slope)}·n + ${f(r.highCut)}.`}</T>
            <T variant="small" testID="spr-low">{`Accept when the count is ${f(r.slope)}·n − ${f(r.lowCut)} or less. That needs at least ${Math.ceil(r.lowCut / r.slope - 1e-9)} items.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What it costs</T>
            <MonoTable
              label="How the test behaves for a good and a bad batch"
              header={['Batch', 'Refused', 'Mean items']}
              rows={[
                [`good (${pc(i.p0)})`, pc(r.good.refuse), f(r.good.mean)],
                [`bad (${pc(i.p1)})`, pc(r.bad.refuse), f(r.bad.mean)],
              ]}
              testID="spr-table"
            />
            <T variant="small" testID="spr-fixed">{`A test with a fixed size needs ${r.fixed.n} items every time for the same two risks, and refuses at ${r.fixed.refuseFrom} or more defective.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'After each item, compare how likely the results are for a bad batch and for a good one. Stop when one is much more likely. This ratio becomes two parallel lines for the count.'}</T>
            <T variant="small">{'Clear cases end early, so on average it tests fewer items than a plan with a fixed size. A single run can still be longer.'}</T>
            <T variant="small">{'Decide the shares and the risks before you start. Peeking at an ordinary test and stopping when it looks good is not the same thing: it breaks the promised risks.'}</T>
            <T variant="caption" tone="faint">
              {'Wald’s lines are slightly careful, because the count jumps over them, so the real risks differ a little from the ones asked for. Items are independent and the batch is large. The table is exact, not simulated.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sprt" />
      </Stack>
    </Screen>
  );
}
