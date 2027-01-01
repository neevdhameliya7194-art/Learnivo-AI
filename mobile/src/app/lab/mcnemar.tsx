import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtMcNemar, MCNEMAR_EXAMPLES, mcnemarBars, mcnemarP, parseMcNemar, solveMcNemar, type McNemarResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { a: string; b: string; c: string; d: string; alpha: string };

/** The four kinds of pair; only the two that changed are filled. */
function Pairs({ r }: { r: McNemarResult }) {
  const { c } = useTheme();
  const { a, b, c: cc, d } = r.input;
  const cells = [
    { x: 80, y: 40, n: a, changed: false },
    { x: 172, y: 40, n: b, changed: true },
    { x: 80, y: 92, n: cc, changed: true },
    { x: 172, y: 92, n: d, changed: false },
  ];
  return (
    <Svg width={280} height={150}>
      <G>
        <SvgText x={172} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          second time
        </SvgText>
        {['yes', 'no'].map((t, i) => (
          <G key={t}>
            <SvgText x={126 + i * 92} y={32} fontSize={12} textAnchor="middle" fill={c.text}>
              {t}
            </SvgText>
            <SvgText x={70} y={70 + i * 52} fontSize={12} textAnchor="end" fill={c.text}>
              {`first ${t}`}
            </SvgText>
          </G>
        ))}
        {cells.map((q) => (
          <G key={`${q.x} ${q.y}`}>
            <Rect x={q.x} y={q.y} width={92} height={52} fill={c.warning} fillOpacity={q.changed ? 0.22 : 0} stroke={q.changed ? c.warning : c.textMuted} strokeWidth={q.changed ? 2 : 1} />
            <SvgText x={q.x + 46} y={q.y + 32} fontSize={17} fontWeight="700" textAnchor="middle" fill={c.text}>
              {q.n}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** How the changes would split if each one were a fair coin. */
function Coin({ r, width }: { r: McNemarResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const bars = mcnemarBars(r.changed);
  const top = Math.max(...bars.map((x) => x.p));
  const step = (w - 24) / bars.length;
  const low = Math.min(r.input.b, r.input.c);
  const X = (k: number) => 12 + (k - bars[0]!.k) * step;
  const inView = r.input.b >= bars[0]!.k && r.input.b <= bars.at(-1)!.k;
  return (
    <Svg width={w} height={166}>
      <G>
        {bars.map((x) => {
          const h = (x.p / top) * 104;
          const far = x.k <= low || x.k >= r.changed - low;
          const color = far ? c.danger : c.secondary;
          return <Rect key={x.k} x={X(x.k) + step * 0.08} y={130 - h} width={step * 0.84} height={h} fill={color} fillOpacity={far ? 0.75 : 0.35} />;
        })}
        <Line x1={8} x2={w - 8} y1={130} y2={130} stroke={c.textMuted} strokeWidth={1.4} />
        {inView ? (
          <G>
            <Line x1={X(r.input.b) + step / 2} x2={X(r.input.b) + step / 2} y1={18} y2={134} stroke={c.text} strokeWidth={1.8} strokeDasharray="4 3" />
            <SvgText x={Math.min(w - 40, Math.max(40, X(r.input.b) + step / 2))} y={12} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`you: ${r.input.b}`}
            </SvgText>
          </G>
        ) : null}
        <SvgText x={12} y={146} fontSize={11} fill={c.text}>
          {bars[0]!.k}
        </SvgText>
        <SvgText x={w - 12} y={146} fontSize={11} textAnchor="end" fill={c.text}>
          {bars.at(-1)!.k}
        </SvgText>
        <SvgText x={w / 2} y={161} fontSize={12} textAnchor="middle" fill={c.text}>
          {`“yes, then no” out of ${r.changed} changes`}
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ a: e.a, b: e.b, c: e.c, d: e.d, alpha: e.alpha });
const START = pickFields(MCNEMAR_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'a', label: 'Yes both times' },
  { key: 'b', label: 'Yes, then no' },
  { key: 'c', label: 'No, then yes' },
  { key: 'd', label: 'No both times' },
  { key: 'alpha', label: 'Significance level' },
];

export default function McNemarLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseMcNemar(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<McNemarResult>(() => solveMcNemar(parseMcNemar(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMcNemar(parsed.values));
  const r = last;
  const f = fmtMcNemar;
  const { b, c: cc } = r.input;

  return (
    <Screen title="McNemar test" subtitle="The same people answer yes or no twice. Did their answers really change, or could it be chance?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MCNEMAR_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`mn-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`mn-${x.key}`} />
                </View>
              ))}
            </Row>
            <T variant="caption" tone="muted">
              For two classifiers, read “first” and “second” as the two programs and “yes” as a right answer on the same case.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mn-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Only the pairs that changed count</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${r.n} pairs. ${b} went from yes to no and ${cc} from no to yes. The other ${r.n - r.changed} did not change.`} style={{ alignItems: 'center' }}>
              <Pairs r={r} />
            </View>
            <T variant="h3">If every change were a fair coin</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Bars for each possible split of ${r.changed} changes. Splits at least as uneven as ${b} against ${cc} are marked; together they have the chance ${mcnemarP(r.exactP)}.`} style={{ alignItems: 'center' }}>
              <Coin r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="p" label="at least as uneven as yours" />
              <LegendItem color={c.secondary} mark="□" label="more even" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Three ways to the p-value</T>
            <T variant="small" testID="mn-exact">{`Exact: 2 × P(X ≤ ${Math.min(b, cc)}) with X from Binomial(${r.changed}, ½), at most 1. p = ${mcnemarP(r.exactP)}.`}</T>
            <T variant="small" testID="mn-chi">{`χ² = (${b} − ${cc})² ÷ (${b} + ${cc}) = ${f(r.chi)}, so p = ${mcnemarP(r.chiP)}.`}</T>
            <T variant="small" testID="mn-corrected">{`With Edwards’ correction χ² = (|${b} − ${cc}| − 1)² ÷ ${r.changed} = ${f(r.corrected)}, so p = ${mcnemarP(r.correctedP)}.`}</T>
            <T variant="small">{r.changed < 25 ? 'With fewer than 25 changes, trust the exact value.' : 'With 25 changes or more, the three are usually close.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'χ² = (b − c)² ÷ (b + c), 1 degree of freedom'}
            </T>
            <T variant="small">{'Use this test when the two answers come from the same person or the same case. The ordinary χ² test of independence needs separate groups and is wrong here.'}</T>
            <T variant="small">{'A small p-value says that the change is unlikely to be chance. It does not say why it happened: without a control group, something other than the course may be the cause.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: two answers for each pair, pairs that do not influence each other, and a two-sided test. The decision above uses the exact p-value.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mcnemar" />
      </Stack>
    </Screen>
  );
}
