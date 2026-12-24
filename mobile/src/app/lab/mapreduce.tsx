import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { mapReduceHash, parseMapReduce, solveMapReduce, type MapReduceResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Animals', text: 'deer bear river | car car river | deer car bear', reducers: '3' },
  { label: 'Repeated words', text: 'to be or not to be | to do is to be | be to be', reducers: '2' },
  { label: 'One hot word', text: 'the cat the dog the hen | the the the owl | the ant the bee the', reducers: '3' },
];

function Flow({ r, width, at }: { r: MapReduceResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 480));
  const m = r.sent.length;
  const k = r.input.reducers;
  const row = 44;
  const h = Math.max(m, k) * row + 22;
  const bw = 78;
  const my = (i: number) => 22 + ((h - 22) * (i + 0.5)) / m;
  const ry = (i: number) => 22 + ((h - 22) * (i + 0.5)) / k;
  const most = Math.max(1, ...r.flow.flat());
  const counts = at >= 2 ? r.sent.map((x) => x.length) : r.mapped.map((x) => x.length);
  return (
    <Svg width={w} height={h}>
      <G>
        <SvgText x={2 + bw / 2} y={12} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          Mappers
        </SvgText>
        <SvgText x={w - 2 - bw / 2} y={12} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          Reducers
        </SvgText>
        {at >= 3
          ? r.flow.flatMap((f, i) =>
              f.map((n, j) => (n ? <Line key={`${i}-${j}`} x1={bw + 2} y1={my(i)} x2={w - bw - 2} y2={ry(j)} stroke={c.secondary} strokeWidth={1 + (5 * n) / most} strokeOpacity={0.6} /> : null)),
            )
          : null}
        {r.sent.map((_, i) => (
          <G key={`m${i}`}>
            <Rect x={2} y={my(i) - 16} width={bw} height={32} rx={6} fill={c.accent} fillOpacity={0.16} stroke={c.accent} />
            <SvgText x={2 + bw / 2} y={my(i) - 2} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`M${i + 1}`}
            </SvgText>
            <SvgText x={2 + bw / 2} y={my(i) + 11} fontSize={10} textAnchor="middle" fill={c.text}>
              {at === 0 ? `${r.input.splits[i]!.length} words` : `${counts[i]} pairs`}
            </SvgText>
          </G>
        ))}
        {r.load.map((n, j) => (
          <G key={`r${j}`}>
            <Rect x={w - bw - 2} y={ry(j) - 16} width={bw} height={32} rx={6} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} />
            <SvgText x={w - 2 - bw / 2} y={ry(j) - 2} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`R${j}`}
            </SvgText>
            <SvgText x={w - 2 - bw / 2} y={ry(j) + 11} fontSize={10} textAnchor="middle" fill={c.text}>
              {at >= 4 ? `${r.reduced[j]!.length} words` : at === 3 ? `${n} pairs` : 'waiting'}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function MapReduceLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [reducers, setReducers] = useState(e0.reducers);
  const [combiner, setCombiner] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseMapReduce(text, reducers, combiner);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MapReduceResult>(() => solveMapReduce(parseMapReduce(e0.text, e0.reducers, false).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMapReduce(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));

  return (
    <Screen title="MapReduce: counting words on many machines" subtitle="Split the text, let every machine count its own part, then bring equal words together to add them up." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={text === ex.text && reducers === ex.reducers}
                  onPress={() => {
                    setText(ex.text);
                    setReducers(ex.reducers);
                  }}
                  testID={`mr-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Text (put | between the input splits)" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" multiline testID="mr-text" />
            <Input label="Number of reducers" value={reducers} onChangeText={setReducers} keyboardType="number-pad" testID="mr-reducers" />
            <T variant="smallStrong">Combiner</T>
            <Row wrap gap={space.xs}>
              <Chip label="Off" selected={!combiner} onPress={() => setCombiner(false)} testID="mr-comb-off" />
              <Chip label="On: add up inside each mapper" selected={combiner} onPress={() => setCombiner(true)} testID="mr-comb-on" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.sent.length} mappers send ${r.shuffled} pairs to ${r.input.reducers} reducers, which receive ${r.load.join(', ')} pairs.`}
            >
              <Flow r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="M" label="Mapper" />
              <LegendItem color={c.secondary} mark="R" label="Reducer" />
              <LegendItem color={c.secondary} mark="━" label="Pairs sent (thicker is more)" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What each mapper sends</T>
            <View testID="mr-sent">
              <Stack gap={space.xs}>
                {r.sent.map((ps, i) => (
                  <T key={i} variant="small">{`M${i + 1}: ${ps.map((p) => `(${p.key}, ${p.value})`).join(' ')}`}</T>
                ))}
              </Stack>
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What each reducer adds up</T>
            <MonoTable
              label="Each word with its hash, reducer, values received and total"
              header={['Word', 'Hash', 'Reducer', 'Values', 'Total']}
              rows={r.reduced.flatMap((ks, j) => ks.map((k) => [k.key, String(mapReduceHash(k.key)), `R${j}`, k.values.join('+'), String(k.total)]))}
              testID="mr-table"
            />
            <T variant="small" testID="mr-load">{`Pairs received: ${r.load.map((n, j) => `R${j} ${n}`).join(', ')}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'map(line)      → (word, 1) …\ncombine        → (word, local sum)\npartition      = hash(word) mod R\nreduce(word, values) → (word, sum)'}
            </T>
            <T variant="small">
              {'The shuffle is the expensive part because it uses the network. A combiner cuts it safely only when the work can be done in pieces and in any order, as sums, counts and maxima can; an average cannot, unless you send sum and count. One very common key still lands on a single reducer: that is skew.'}
            </T>
            <T variant="caption" tone="faint">
              {'The hash here is a toy: the letters’ places in the alphabet added up, so you can check it by hand. Real systems use a better hash, sort and spill to disk, and run failed tasks again; none of that is shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mapreduce" />
      </Stack>
    </Screen>
  );
}
