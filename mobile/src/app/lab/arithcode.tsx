import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseArithCode, solveArithCode, type ArithCodeResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'BACA', message: 'BACA', probs: 'A 0.5, B 0.25, C 0.25' },
  { label: 'Three uneven symbols', message: '1321', probs: '1 0.8, 2 0.02, 3 0.18' },
  { label: 'Mostly one symbol', message: 'AAAAAAAAAB', probs: 'A 0.9, B 0.1' },
  { label: 'A surprise', message: 'BBBB', probs: 'A 0.9, B 0.1' },
];

const ROW = 34;
const GAP = 30;

/** The interval before this symbol split into slices, and the kept slice stretched out to the next line. */
function IntervalPicture({ r, index, width }: { r: ArithCodeResult; index: number; width: number }) {
  const { c } = useTheme();
  const fills = [c.accent, c.secondary, c.warning, c.danger, c.success, c.textMuted];
  const row = r.rows[index]!;
  const chosen = r.slices.findIndex((s) => s.symbol === row.symbol);
  const x0 = 6;
  const w = width - 12;
  const X = (v: number) => x0 + v * w;
  const top = 20;
  const next = top + ROW + GAP;
  const slice = r.slices[chosen]!;
  const bar = (y: number, mark: boolean) =>
    r.slices.map((s, i) => {
      const wide = (s.to - s.from) * w;
      const on = mark && i === chosen;
      return (
        <G key={`${y}-${s.symbol}`}>
          <Rect x={X(s.from)} y={y} width={wide} height={ROW} fill={fills[i]} fillOpacity={on ? 0.45 : 0.14} stroke={on ? c.text : c.border} strokeWidth={on ? 2 : 1} />
          {wide > 12 ? (
            <SvgText x={X((s.from + s.to) / 2)} y={y + ROW / 2 + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {s.symbol}
            </SvgText>
          ) : null}
        </G>
      );
    });
  return (
    <Svg width={width} height={next + ROW + 20}>
      <G>
        <SvgText x={x0} y={13} fontSize={11} fill={c.text}>
          {row.before[0]}
        </SvgText>
        <SvgText x={x0 + w} y={13} fontSize={11} textAnchor="end" fill={c.text}>
          {row.before[1]}
        </SvgText>
        {bar(top, true)}
        <Polygon points={`${X(slice.from)},${top + ROW} ${X(slice.to)},${top + ROW} ${x0 + w},${next} ${x0},${next}`} fill={fills[chosen]} fillOpacity={0.12} />
        <Line x1={X(slice.from)} y1={top + ROW} x2={x0} y2={next} stroke={c.text} strokeWidth={1} strokeDasharray="4 3" />
        <Line x1={X(slice.to)} y1={top + ROW} x2={x0 + w} y2={next} stroke={c.text} strokeWidth={1} strokeDasharray="4 3" />
        {bar(next, false)}
        <SvgText x={x0} y={next + ROW + 14} fontSize={11} fill={c.text}>
          {row.low}
        </SvgText>
        <SvgText x={x0 + w} y={next + ROW + 14} fontSize={11} textAnchor="end" fill={c.text}>
          {row.high}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ArithCodeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [message, setMessage] = useState(e0.message);
  const [probs, setProbs] = useState(e0.probs);
  const [width, setWidth] = useState(320);
  const parsed = parseArithCode(message, probs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ArithCodeResult>(() => solveArithCode(parseArithCode(e0.message, e0.probs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveArithCode(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Arithmetic coding" subtitle="Squeeze a whole message into one number; likely symbols cost almost nothing." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={message === x.message && probs === x.probs}
                  onPress={() => {
                    setMessage(x.message);
                    setProbs(x.probs);
                  }}
                  testID={`arc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Message (up to 12 letters or digits)" value={message} onChangeText={setMessage} autoCapitalize="none" autoCorrect={false} testID="arc-message" />
            <Input label="Symbols and probabilities (or counts)" value={probs} onChangeText={setProbs} autoCapitalize="none" autoCorrect={false} testID="arc-probs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="arc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="arc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="arc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Narrowing the interval</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The interval from ${row.before[0]} to ${row.before[1]} split between ${r.slices.map((x) => x.symbol).join(', ')}. The slice of ${row.symbol} is kept and stretched into the next interval, ${row.low} to ${row.high}.`}
            >
              <IntervalPicture r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {r.slices.map((x, i) => (
                <LegendItem key={x.symbol} color={[c.accent, c.secondary, c.warning, c.danger, c.success, c.textMuted][i]!} mark={x.symbol} label={`p = ${Number((x.to - x.from).toPrecision(4))}`} />
              ))}
            </Row>
            <StepControls s={s} note={`Symbol ${s.index + 1}: ${row.note}`} />
            <MonoTable label="The interval after each symbol" header={['Symbol', 'Low', 'High', 'Width']} rows={r.rows.map((x) => [x.symbol, x.low, x.high, x.width])} testID="arc-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Decoding ${r.bits}`}</T>
            <T variant="small">{`Start at ${r.bitsValue}. See whose slice it falls in, write that symbol, then stretch the slice back to [0, 1) with (value − start)/probability and repeat.`}</T>
            <MonoTable label="Decoding the code back to the message" header={['Value', 'Symbol']} rows={r.decode.map((x) => [x.position, x.symbol])} testID="arc-decode" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'new low  = low + width × start of the slice\nnew width = width × probability'}
            </T>
            <T variant="small">{'Huffman must spend at least one whole bit on every symbol. Arithmetic coding does not: a symbol of probability 0.9 costs only 0.152 bits, so it wins when one symbol dominates.'}</T>
            <T variant="small">{'The order of the symbols changes the interval but not its width, so it never changes the information in the message.'}</T>
            <T variant="caption" tone="faint">
              {'The decoder must know the message length (or an end symbol) and the same probabilities. This page codes with exact fractions and rounds only the long decimals it shows; real coders use fixed-size integers and send bits as soon as they are settled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="arithcode" />
      </Stack>
    </Screen>
  );
}
