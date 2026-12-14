import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseQsize, showQsize, showQsizePct, solveQsize, type QsizeResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  v: [string, string, string, string, string, string, string, string];
}

const EXAMPLES: Example[] = [
  { label: 'Orders and customers', v: ['10000', '2500', '0', '5000', '1000', '4', '5000', '5000'] },
  { label: 'c below min', v: ['1000', '10', '100', '200', '50', '5', '10', '10'] },
  { label: 'Negative range', v: ['400', '8', '−10', '10', '−5', '2', '20', '4'] },
  { label: 'Many-to-many join', v: ['20000', '100', '0', '1000', '250', '10', '3000', '60'] },
];

const FIELDS: { label: string; id: string; width: number }[] = [
  { label: 'n_r (tuples in r)', id: 'qs-nr', width: 120 },
  { label: 'V(A, r)', id: 'qs-va', width: 90 },
  { label: 'min(A)', id: 'qs-min', width: 90 },
  { label: 'max(A)', id: 'qs-max', width: 90 },
  { label: 'Constant c', id: 'qs-c', width: 90 },
  { label: 'V(B, r)', id: 'qs-vb', width: 90 },
  { label: 'n_s (tuples in s)', id: 'qs-ns', width: 120 },
  { label: 'V(A, s)', id: 'qs-vas', width: 90 },
];

/** The range of A with the part A ≤ c shaded, then one selectivity bar per estimate (0 to 100%). */
function Picture({ r, width }: { r: QsizeResult; width: number }) {
  const { c } = useTheme();
  const { min, max, c: k } = r.input;
  const w = Math.max(260, Math.min(width, 560));
  const L = 8;
  const R = 8;
  const range = (x: number) => L + ((Math.min(max, Math.max(min, x)) - min) / (max - min)) * (w - L - R);
  const rowH = 26;
  const barTop = 62;
  const h = barTop + r.estimates.length * rowH + 6;
  const X = (s: number) => L + s * (w - L - R);
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={L} y={14} width={w - L - R} height={18} rx={4} fill={c.textFaint} fillOpacity={0.15} stroke={c.textFaint} strokeWidth={1} />
        {k > min ? <Rect x={L} y={14} width={Math.max(0, range(k) - L)} height={18} rx={4} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.5} /> : null}
        {k >= min && k <= max ? <Line x1={range(k)} y1={8} x2={range(k)} y2={38} stroke={c.danger} strokeWidth={2} /> : null}
        <SvgText x={L} y={48} fontSize={11} fill={c.text}>
          {`min ${showQsize(min)}`}
        </SvgText>
        <SvgText x={w - R} y={48} fontSize={11} fill={c.text} textAnchor="end">
          {`max ${showQsize(max)}`}
        </SvgText>
        <SvgText x={w / 2} y={48} fontSize={11} fill={c.text} textAnchor="middle">
          {`c = ${showQsize(k)}`}
        </SvgText>
        {r.estimates.map((e, i) => {
          const y = barTop + i * rowH;
          const color = e.key === 'join' || e.key === 'cross' ? c.accent : c.secondary;
          return (
            <G key={e.key}>
              <Rect x={L} y={y + 3} width={w - L - R} height={rowH - 6} rx={4} fill="none" stroke={c.border} strokeWidth={1} />
              <Rect x={L} y={y + 3} width={Math.max(1, X(e.selectivity) - L)} height={rowH - 6} rx={4} fill={color} fillOpacity={0.3} />
              <SvgText x={L + 6} y={y + rowH / 2 + 4} fontSize={11} fill={c.text}>
                {`${e.label}  ≈ ${showQsize(e.size)}  (${showQsizePct(e.selectivity)})`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function QuerySizeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<string[]>([...e0.v]);
  const [width, setWidth] = useState(320);
  const args = v as Example['v'];
  const parsed = parseQsize(...args);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QsizeResult>(() => solveQsize(parseQsize(...e0.v).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveQsize(parsed.values));
  const r = last;

  return (
    <Screen title="Query size estimation" subtitle="Estimate how many tuples a selection or join returns from n_r, V(A, r), min and max, as a cost-based optimiser does." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={e.v.every((x, j) => x === v[j])} onPress={() => setV([...e.v])} testID={`qs-example-${i}`} />
              ))}
            </Row>
            <T variant="small">{'Relation r(A, B, …) and relation s(A, …), joined on A.'}</T>
            <Row wrap gap={space.sm}>
              {FIELDS.map((f, i) => (
                <View key={f.id} style={{ flex: 1, minWidth: f.width }}>
                  <Input
                    label={f.label}
                    value={v[i]!}
                    onChangeText={(t) => setV((old) => old.map((x, j) => (j === i ? t : x)))}
                    keyboardType="numbers-and-punctuation"
                    autoCorrect={false}
                    testID={f.id}
                  />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="qs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="qs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.estimates.map((e) => (
                <T key={e.key} variant="small" testID="qs-line">
                  {e.working}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Selectivity</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A runs from ${showQsize(r.input.min)} to ${showQsize(r.input.max)} with c = ${showQsize(r.input.c)}. ${r.estimates.map((e) => `${e.label} about ${showQsize(e.size)} tuples`).join('; ')}.`}
            >
              <Picture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Selections on r (share of n_r)" />
              <LegendItem color={c.accent} mark="■" label="Join (share of n_r · n_s)" />
              <LegendItem color={c.danger} mark="│" label="The constant c" />
            </Row>
            <MonoTable
              label="Estimates"
              header={['Expression', 'Tuples', 'Selectivity']}
              rows={r.estimates.map((e) => [e.label, showQsize(e.size), showQsizePct(e.selectivity)])}
              testID="qs-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Selectivity = the fraction of tuples a condition keeps. Equality keeps about 1 ÷ V(A, r); a range keeps the share of min to max it covers.'}</T>
            <T variant="small">{'Conditions joined by "and" multiply their selectivities; "or" keeps 1 − (1 − s1)(1 − s2); "not" keeps the rest.'}</T>
            <T variant="small">{'A natural join on A gives about n_r · n_s ÷ max(V(A, r), V(A, s)). When A is a key of s, each r tuple matches at most one s tuple, so the join has at most n_r tuples.'}</T>
            <T variant="caption" tone="faint">
              {'These are estimates under uniform spread and independence. Real optimisers also use histograms and most-common values, and skewed data can make the guesses far off.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="qsize" />
      </Stack>
    </Screen>
  );
}
