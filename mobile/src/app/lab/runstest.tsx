import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRunsTest, solveRunsTest, type RunsResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Coin throws', mode: 'symbols', text: 'HHTHTTTHHTHTHHTTHTHH', alpha: '5' },
  { label: 'Faults in clumps', mode: 'symbols', text: 'GGGGGGGDDDDGGGGGGDDDGGGG', alpha: '5' },
  { label: 'Too regular', mode: 'symbols', text: 'ABABABBABABABAABABAB', alpha: '5' },
  { label: 'Drifting machine', mode: 'numbers', text: '20.1 20.0 20.2 20.1 20.3 20.2 20.4 20.6 20.5 20.7 20.6 20.8', alpha: '5' },
];

/** The sequence as blocks, fifteen to a row, with a line wherever a new run starts. */
function Blocks({ r, width }: { r: RunsResult; width: number }) {
  const { c } = useTheme();
  const per = 15;
  const cell = Math.min(30, (width - 4) / per);
  const rows = Math.ceil(r.seq.length / per);
  return (
    <Svg width={width} height={rows * (cell + 12) + 2}>
      {r.seq.map((x, i) => {
        const [col, row] = [i % per, Math.floor(i / per)];
        const color = x === r.names[0] ? c.accent : c.secondary;
        const [px, py] = [2 + col * cell, row * (cell + 12) + 8];
        const start = i === 0 || r.seq[i - 1] !== x;
        return (
          <G key={i}>
            <Rect x={px + 1} y={py} width={cell - 2} height={cell} rx={4} fill={color} fillOpacity={0.24} stroke={color} strokeWidth={1.2} />
            {start ? <Line x1={px} y1={py - 5} x2={px} y2={py + cell + 1} stroke={c.warning} strokeWidth={2.5} /> : null}
            <SvgText x={px + cell / 2} y={py + cell / 2 + 4} textAnchor="middle" fontSize={12} fontWeight="700" fill={c.text}>
              {x}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** The exact chance of every number of runs. The tails that reject are marked with a cross. */
function Chances({ r, width }: { r: RunsResult; width: number }) {
  const { c } = useTheme();
  const top = Math.max(...r.dist);
  const shown = r.dist.map((p, k) => ({ p, k })).filter((x) => x.p > top * 0.002 || x.k === r.r);
  const [from, to] = [shown[0]!.k, shown.at(-1)!.k];
  const list = Array.from({ length: to - from + 1 }, (_, i) => ({ k: from + i, p: r.dist[from + i]! }));
  const [left, base, high] = [8, 150, 118];
  const w = (width - 2 * left) / list.length;
  const every = Math.ceil(24 / w);
  return (
    <Svg width={width} height={176}>
      {list.map(({ k, p }) => {
        const x = left + (k - from) * w;
        const h = (p / top) * high;
        const rare = (r.low !== null && k <= r.low) || (r.high !== null && k >= r.high);
        const mine = k === r.r;
        const color = rare ? c.danger : c.secondary;
        return (
          <G key={k}>
            <Rect x={x + 1} y={base - h} width={Math.max(1, w - 2)} height={h} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={1} />
            {rare && w > 9 ? (
              <SvgText x={x + w / 2} y={base - h - 4} textAnchor="middle" fontSize={11} fill={c.text}>
                ×
              </SvgText>
            ) : null}
            {mine ? <Line x1={x + w / 2} y1={14} x2={x + w / 2} y2={base} stroke={c.accent} strokeWidth={3} /> : null}
            {mine ? (
              <SvgText x={Math.min(width - 30, Math.max(30, x + w / 2))} y={11} textAnchor="middle" fontSize={12} fontWeight="700" fill={c.text}>
                {`${k} runs`}
              </SvgText>
            ) : null}
            {(k - from) % every === 0 ? (
              <SvgText x={x + w / 2} y={base + 16} textAnchor="middle" fontSize={11} fill={c.text}>
                {String(k)}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      <Line x1={left} y1={base} x2={width - left} y2={base} stroke={c.textMuted} strokeWidth={1} />
    </Svg>
  );
}

export default function RunsTestLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRunsTest(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RunsResult>(() => solveRunsTest(parseRunsTest(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRunsTest(parsed.values));
  const r = last;
  const [n1, n2] = r.median === null ? r.names : ['A, above the median', 'B, below the median'];

  return (
    <Screen title="Runs test" subtitle="Is the order random, or is there a pattern?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`wr-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Two symbols" selected={f.mode === 'symbols'} onPress={() => setF({ ...f, mode: 'symbols' })} testID="wr-mode-symbols" />
              <Chip label="Numbers" selected={f.mode === 'numbers'} onPress={() => setF({ ...f, mode: 'numbers' })} testID="wr-mode-numbers" />
            </Row>
            <Input label={f.mode === 'numbers' ? 'Numbers, in the order they came' : 'Sequence of two symbols'} value={f.text} onChangeText={(v) => setF({ ...f, text: v })} autoCapitalize="characters" autoCorrect={false} testID="wr-text" />
            <Row wrap gap={space.xs}>
              {['1', '5', '10'].map((a) => (
                <Chip key={a} label={`${a}% level`} selected={f.alpha === a} onPress={() => setF({ ...f, alpha: a })} testID={`wr-alpha-${a}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The sequence in ${r.r} runs: ${r.runs.join(', ')}.`}>
              <Blocks r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark={r.names[0]} label={n1!} />
              <LegendItem color={c.secondary} mark={r.names[1]} label={n2!} />
              <LegendItem color={c.warning} mark="|" label="a new run starts" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How likely is each number of runs?</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Chance of each number of runs in a random order. The most likely number is ${r.dist.indexOf(Math.max(...r.dist))}; this sequence has ${r.r}.`}>
              <Chances r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="|" label="this sequence" />
              <LegendItem color={c.danger} mark="×" label="too rare: not random" />
              <LegendItem color={c.secondary} mark="▮" label="fits a random order" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="wr-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'mean = 1 + 2n₁n₂/n\nvariance = 2n₁n₂(2n₁n₂ − n) ÷ n²(n − 1)'}
            </T>
            <T variant="small">The test looks only at the order, never at how many of each kind there are. Nineteen heads and one tail may be a bad coin, but that is a question for another test.</T>
            <T variant="small">Few runs mean that equal values stick together: a trend, a slow drift or a worn tool. Many runs mean a see-saw, such as two machines taking turns.</T>
            <T variant="small">For numbers the median splits the data in half, so no normal distribution is assumed.</T>
            <T variant="caption" tone="faint">
              The decision uses the exact count of all orders, with half of the level in each tail. The normal curve, without a continuity correction, is shown for comparison and is good when both kinds come more than about 10 times. No evidence against a random order is not a proof that it is random.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="runstest" />
      </Stack>
    </Screen>
  );
}
