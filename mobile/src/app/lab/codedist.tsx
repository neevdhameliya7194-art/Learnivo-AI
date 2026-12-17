import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { CODEDIST_LIMITS, parseCodeDist, solveCodeDist, type CodeDistResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; words: string; received: string }[] = [
  { label: '(5, 2) code', words: '00000 01011 10101 11110', received: '01001' },
  { label: 'Repetition 3', words: '000 111', received: '010' },
  { label: 'Even parity', words: '000 011 101 110', received: '100' },
  { label: 'Tie', words: '0000 1111', received: '0011' },
];

/** The distance matrix: one cell per pair, the closest pairs marked, and the pair being stepped through outlined. */
function Matrix({ r, width, at }: { r: CodeDistResult; width: number; at: number }) {
  const { c } = useTheme();
  const M = r.input.words.length;
  const label = Math.min((r.n + 4) * 6.4 + 8, width * 0.45);
  const cell = Math.min(40, (width - label - 4) / M);
  const p = r.pairs[at]!;
  return (
    <Svg width={width} height={18 + M * cell + 4}>
      {r.input.words.map((w, j) => (
        <SvgText key={`h${j}`} x={label + j * cell + cell / 2} y={12} fontSize={9} textAnchor="middle" fill={c.text}>
          {`#${j + 1}`}
        </SvgText>
      ))}
      {r.matrix.map((row, i) => (
        <G key={`r${i}`}>
          <SvgText x={label - 4} y={18 + i * cell + cell / 2 + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {`#${i + 1} ${r.input.words[i]}`}
          </SvgText>
          {row.map((d, j) => {
            const diag = i === j;
            const isMin = !diag && d === r.dmin;
            const on = (i === p.a && j === p.b) || (i === p.b && j === p.a);
            const col = isMin ? c.accent : c.secondary;
            return (
              <G key={`c${i}-${j}`}>
                <Rect
                  x={label + j * cell + 1}
                  y={18 + i * cell + 1}
                  width={cell - 2}
                  height={cell - 2}
                  rx={3}
                  fill={diag ? c.text : col}
                  fillOpacity={diag ? 0.05 : isMin ? 0.32 : 0.1}
                  stroke={on ? c.warning : diag ? c.text : col}
                  strokeOpacity={on ? 1 : 0.5}
                  strokeWidth={on ? 2.5 : 1}
                />
                <SvgText x={label + j * cell + cell / 2} y={18 + i * cell + cell / 2 + 4} fontSize={11} fontWeight={isMin ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
                  {diag ? '–' : String(d)}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

/** Two words bit by bit with the differing positions marked, and their XOR. */
function Compare({ a, b, width, labels }: { a: string; b: string; width: number; labels: [string, string] }) {
  const { c } = useTheme();
  const n = a.length;
  const left = 70;
  const cw = Math.min(26, (width - left - 4) / n);
  const row = (y: number, w: string, name: string, xor = false) => (
    <G>
      <SvgText x={left - 6} y={y + 16} fontSize={10} textAnchor="end" fill={c.text}>
        {name}
      </SvgText>
      {[...w].map((ch, i) => {
        const diff = a[i] !== b[i];
        const col = diff ? c.warning : c.secondary;
        return (
          <G key={i}>
            <Rect x={left + i * cw + 1} y={y} width={cw - 2} height={22} rx={3} fill={col} fillOpacity={diff ? (xor ? 0.4 : 0.22) : 0.08} stroke={col} strokeWidth={diff ? 1.5 : 1} />
            <SvgText x={left + i * cw + cw / 2} y={y + 15} fontSize={11} textAnchor="middle" fill={c.text}>
              {ch}
            </SvgText>
          </G>
        );
      })}
    </G>
  );
  const x = [...a].map((ch, i) => (ch === b[i] ? '0' : '1')).join('');
  return (
    <Svg width={width} height={84}>
      {row(2, a, labels[0])}
      {row(30, b, labels[1])}
      {row(58, x, 'XOR', true)}
    </Svg>
  );
}

export default function CodeDistLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [words, setWords] = useState(e0.words);
  const [received, setReceived] = useState(e0.received);
  const [width, setWidth] = useState(320);
  const parsed = parseCodeDist(words, received);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CodeDistResult>(() => solveCodeDist(parseCodeDist(e0.words, e0.received).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCodeDist(parsed.values));
  const r = last;
  const s = useStepper(r.pairs.length, JSON.stringify(r.input));
  const p = r.pairs[s.index]!;
  const w = r.input.words;
  const near = r.nearest;

  return (
    <Screen title="Hamming distance of a code" subtitle="Compare every pair of codewords, find the minimum distance, and see how many bit errors the code can detect and correct." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={words === e.words && received === e.received}
                  onPress={() => {
                    setWords(e.words);
                    setReceived(e.received);
                  }}
                  testID={`hd-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Codewords (binary, same length)" value={words} onChangeText={setWords} autoCapitalize="none" autoCorrect={false} testID="hd-words" />
            <Input label="Received word (optional)" value={received} onChangeText={setReceived} autoCapitalize="none" autoCorrect={false} keyboardType="number-pad" testID="hd-received" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="hd-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Distance between every pair</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Distance matrix: ${r.pairs.map((x) => `${w[x.a]} to ${w[x.b]}: ${x.distance}`).join(', ')}. Minimum distance ${r.dmin}.`}
            >
              <Matrix r={r} width={width} at={s.index} />
              <T variant="smallStrong" testID="hd-step">{`Pair ${s.index + 1} of ${r.pairs.length}: d(${w[p.a]}, ${w[p.b]}) = ${p.distance}`}</T>
              <Compare a={w[p.a]!} b={w[p.b]!} width={width} labels={[`#${p.a + 1}`, `#${p.b + 1}`]} />
            </View>
            <StepControls s={s} note={`${w[p.a]} XOR ${w[p.b]} = ${p.xor}: ${p.distance} position${p.distance === 1 ? '' : 's'} differ${p.distance === 1 ? 's' : ''}${p.distance === r.dmin ? ', the smallest distance in the code' : ''}.`} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label={`Closest pairs (d_min = ${r.dmin})`} />
              <LegendItem color={c.secondary} mark="▮" label="Other pairs" />
              <LegendItem color={c.warning} mark="▮" label="Pair shown / bits that differ" />
            </Row>
          </Stack>
        </Card>

        {r.toReceived ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Decoding the received word</T>
              {near !== null ? <Compare a={r.input.received} b={w[near]!} width={width} labels={['received', 'nearest']} /> : null}
              <T variant="small" testID="hd-verdict">
                {r.verdict}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The Hamming distance of two words is the number of bits where they differ: the 1s in their XOR. d_min is the smallest distance between any two different codewords.'}</T>
            <T variant="small">{'To detect s errors you need d_min ≥ s + 1; to correct t errors you need d_min ≥ 2t + 1. So a code detects d_min − 1 errors and corrects ⌊(d_min − 1)/2⌋ by choosing the nearest codeword.'}</T>
            <T variant="small">{'Each corrected codeword needs its own ball of 1 + C(n,1) + … + C(n,t) words, so M × that ≤ 2^n (Hamming bound). Codes that meet it exactly, like the (7, 4) Hamming code, are perfect.'}</T>
            <T variant="caption" tone="faint">
              {`${CODEDIST_LIMITS.minWords} to ${CODEDIST_LIMITS.maxWords} binary codewords of up to ${CODEDIST_LIMITS.maxLength} bits, listed in full (no generator matrix). Guarantees are for any error pattern of that many bits; a decoder can still be lucky with more. Burst errors and erasures are not modelled.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="codedist" />
      </Stack>
    </Screen>
  );
}
