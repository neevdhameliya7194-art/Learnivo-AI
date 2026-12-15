import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { PAIRWISE_EXAMPLES, parsePairwise, solvePairwise, type PairwiseResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Values of one parameter down the side, of another across the top; each cell names the first test that covers the pair. */
function CoverGrid({ r, i, j, width }: { r: PairwiseResult; i: number; j: number; width: number }) {
  const { c } = useTheme();
  const A = r.input.params[i]!;
  const B = r.input.params[j]!;
  const grid = r.coverBy(i, j);
  const w = Math.min(Math.max(width, 260), 420);
  const labelW = 84;
  const cw = Math.min(64, (w - labelW - 6) / B.values.length);
  const ch = 32;
  const top = 40;
  const h = top + A.values.length * ch + 6;
  return (
    <Svg width={labelW + cw * B.values.length + 6} height={h}>
      <SvgText x={labelW + (cw * B.values.length) / 2} y={13} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {short(B.name, 24)}
      </SvgText>
      <SvgText x={labelW - 6} y={31} fontSize={11} fontWeight="bold" textAnchor="end" fill={c.text}>
        {`${short(A.name, 10)} ↓`}
      </SvgText>
      {B.values.map((v, b) => (
        <SvgText key={`h${b}`} x={labelW + cw * b + cw / 2} y={31} fontSize={10} textAnchor="middle" fill={c.text}>
          {short(v, Math.max(3, Math.floor(cw / 6.5)))}
        </SvgText>
      ))}
      {A.values.map((v, a) => (
        <G key={`r${a}`}>
          <SvgText x={labelW - 6} y={top + a * ch + ch / 2 + 2} fontSize={10} textAnchor="end" fill={c.text}>
            {short(v, 12)}
          </SvgText>
          {B.values.map((_, b) => {
            const k = grid[a]![b]!;
            return (
              <G key={`c${a}-${b}`}>
                <Rect x={labelW + cw * b + 2} y={top + a * ch + 2} width={cw - 4} height={ch - 4} rx={5} fill={k ? c.accent : c.danger} fillOpacity={0.2} stroke={k ? c.accent : c.danger} strokeWidth={1.5} />
                <SvgText x={labelW + cw * b + cw / 2} y={top + a * ch + ch / 2 + 3} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
                  {k ? `T${k}` : '✗'}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

const solve = (text: string) => {
  const p = parsePairwise(text);
  return p.values ? { r: solvePairwise(p.values) } : { error: p.error };
};

export default function PairwiseLab() {
  const { c } = useTheme();
  const [text, setText] = useState<string>(PAIRWISE_EXAMPLES[0].text);
  const [pair, setPair] = useState<[number, number]>([0, 1]);
  const [width, setWidth] = useState(320);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PairwiseResult>(() => solve(PAIRWISE_EXAMPLES[0].text).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const P = r.input.params;
  const [pi, pj] = pair[1] < P.length ? pair : [0, 1];
  const pairs: [number, number][] = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) pairs.push([i, j]);
  const anyFilled = r.filled.some((t) => t.some(Boolean));

  return (
    <Screen title="Pairwise (all-pairs) testing" subtitle="Combinatorial test design: a few test cases in which every value of every parameter meets every value of every other parameter, instead of every combination." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PAIRWISE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`pw-example-${i}`} />
              ))}
            </Row>
            <Input label="Parameters, one per line: Name: value, value, value" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 130, fontFamily: 'monospace' }} testID="pw-text" />
            {now.error ? (
              <T variant="small" tone="danger" testID="pw-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              2 to 6 parameters with 2 to 5 values each.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pw-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Test cases</T>
            <MonoTable
              label="Pairwise test cases"
              header={['#', ...P.map((p) => short(p.name, 10))]}
              rows={r.tests.map((t, k) => [`T${k + 1}`, ...t.map((v, i) => `${P[i]!.values[v]}${r.filled[k]![i] ? '*' : ''}`)])}
              testID="pw-tests"
            />
            {anyFilled ? (
              <T variant="caption" tone="faint" testID="pw-free">
                * A free slot: no pair needed it, so it was filled with the first value. Any value would do.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every pair of two parameters</T>
            <Row wrap gap={space.xs}>
              {pairs.map(([i, j]) => (
                <Chip key={`${i}-${j}`} label={`${short(P[i]!.name, 10)} × ${short(P[j]!.name, 10)}`} selected={pi === i && pj === j} onPress={() => setPair([i, j])} testID={`pw-pair-${i}-${j}`} />
              ))}
            </Row>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Every value of ${P[pi]!.name} with every value of ${P[pj]!.name}, each covered by a test.`}
            >
              <CoverGrid r={r} i={pi} j={pj} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="T" label="first test that covers the pair" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How the set was built (IPOG)</T>
            {r.steps.map((s, i) => (
              <T key={s.note} variant="small" testID={`pw-step-${i}`}>
                {s.note}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Most faults are triggered by one parameter or by two interacting, so covering every pair of values catches many of them with far fewer tests than every combination.'}</T>
            <T variant="small">{'Pairs to cover: for every two parameters multiply their numbers of values, and add. No pairwise set can be smaller than the product of the two largest value counts.'}</T>
            <T variant="small">{'IPOG starts with every combination of two parameters, then adds one parameter at a time: first it extends the existing tests (horizontal growth), then adds tests for the pairs still missing (vertical growth).'}</T>
            <T variant="caption" tone="faint">{'IPOG is greedy, so it can use a few more tests than the best possible set: four 3-value parameters need only 9 with an orthogonal array, while IPOG finds 10 here. Faults that need three or more parameters at once can still be missed.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="pairwise" />
      </Stack>
    </Screen>
  );
}
