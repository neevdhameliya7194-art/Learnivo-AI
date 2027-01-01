import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ANOVA_ALPHAS, latinLetter, parseLatin, showLatin, solveLatin, type AnovaAlpha, type LatinResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Fertilisers on a field', text: 'A20 B26 C24 D31\nB29 C27 D34 A25\nC22 D30 A19 B24\nD36 A28 B32 C29' },
  { label: 'Tyres on four cars', text: 'A17 B14 C12 D13\nB14 C12 D11 A15\nC13 D11 A14 B11\nD14 A15 B10 C9' },
  { label: 'No real effect', text: 'A12 B15 C11\nB14 C13 A13\nC12 A14 B12' },
];

/** The square with one letter marked, and the treatment means beside each other. */
function Square({ r, chosen, width }: { r: LatinResult; chosen: number; width: number }) {
  const { c } = useTheme();
  const { n } = r;
  const { letters, values } = r.input;
  const cell = Math.min(54, (width - 4) / n);
  const top = n * cell + 26;
  const lo = Math.min(...r.means);
  const span = Math.max(...r.means) - lo || 1;
  const w = width / n;
  const H = 72;
  return (
    <Svg width={width} height={top + H + 44}>
      {letters.map((row, i) =>
        row.map((x, j) => (
          <G key={`${i}${j}`}>
            <Rect x={2 + j * cell} y={2 + i * cell} width={cell - 3} height={cell - 3} rx={5} fill={x === chosen ? c.accent : c.secondary} fillOpacity={x === chosen ? 0.28 : 0.07} stroke={x === chosen ? c.accent : c.border} strokeWidth={x === chosen ? 2.5 : 1} />
            <SvgText x={2 + j * cell + (cell - 3) / 2} y={i * cell + cell * 0.42} fontSize={14} fontWeight="700" fill={c.text} textAnchor="middle">
              {latinLetter(x)}
            </SvgText>
            <SvgText x={2 + j * cell + (cell - 3) / 2} y={i * cell + cell * 0.78} fontSize={12} fill={c.text} textAnchor="middle">
              {showLatin(values[i]![j]!)}
            </SvgText>
          </G>
        )),
      )}
      <SvgText x={2} y={top - 6} fontSize={12} fontWeight="700" fill={c.text}>
        treatment means
      </SvgText>
      {r.means.map((m, i) => {
        const h = 14 + ((m - lo) / span) * (H - 34);
        return (
          <G key={i}>
            <Rect x={i * w + 6} y={top + H - h} width={w - 12} height={h} rx={3} fill={i === chosen ? c.accent : c.secondary} fillOpacity={i === chosen ? 0.6 : 0.25} stroke={i === chosen ? c.accent : c.secondary} strokeWidth={1.5} />
            <SvgText x={i * w + w / 2} y={top + H - h - 5} fontSize={12} fill={c.text} textAnchor="middle">
              {showLatin(m)}
            </SvgText>
            <SvgText x={i * w + w / 2} y={top + H + 16} fontSize={13} fontWeight="700" fill={c.text} textAnchor="middle">
              {latinLetter(i)}
            </SvgText>
          </G>
        );
      })}
      <Line x1={0} y1={top + H} x2={width} y2={top + H} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={2} y={top + H + 36} fontSize={11} fill={c.text}>
        Bars start near the lowest mean, not at 0.
      </SvgText>
    </Svg>
  );
}

export default function LatinSquareLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [alpha, setAlpha] = useState<AnovaAlpha>(0.05);
  const [width, setWidth] = useState(320);
  const parsed = parseLatin(text, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LatinResult>(() => solveLatin(parseLatin(EXAMPLES[0]!.text, 0.05).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLatin(parsed.values));
  const r = last;
  const s = useStepper(r.n, JSON.stringify(r.input));
  const t = s.index;
  const cells = r.input.letters.map((row, i) => r.input.values[i]![row.indexOf(t)]!);
  const factors = [r.treatments, r.rows, r.columns];

  return (
    <Screen title="Latin square design" subtitle="Test several treatments fairly when rows and columns also matter." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`ls-example-${i}`} />
              ))}
            </Row>
            <Input label="One row on each line: letter and result, such as A20" value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="characters" testID="ls-text" />
            <T variant="smallStrong">Significance level</T>
            <Row wrap gap={space.xs}>
              {ANOVA_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`ls-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ls-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ls-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Latin square: ${r.input.letters.map((row, i) => row.map((x, j) => `${latinLetter(x)} ${showLatin(r.input.values[i]![j]!)}`).join(', ')).join('; ')}. Means: ${r.means.map((m, i) => `${latinLetter(i)} ${showLatin(m)}`).join(', ')}.`}
            >
              <Square r={r} chosen={t} width={width} />
            </View>
            <StepControls s={s} note={`${latinLetter(t)} stands once in every row and every column: ${cells.map(showLatin).join(' + ')} = ${showLatin(r.treatments.totals[t]!)}, mean ${showLatin(r.means[t]!)}.`} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark={latinLetter(t)} label="the treatment being added up" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">ANOVA table</T>
            <MonoTable
              label="Analysis of variance"
              header={['Source', 'SS', 'df', 'MS', 'F']}
              rows={[...factors.map((x) => [x.name, showLatin(x.ss), String(r.n - 1), showLatin(x.ms), showLatin(x.f)]), ['Error', showLatin(r.sse), String(r.dfe), showLatin(r.mse), ''], ['Total', showLatin(r.sst), String(r.n * r.n - 1), '', '']]}
              testID="ls-table"
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ls-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A full experiment with n rows, n columns and n treatments needs n³ runs. The square needs only n², because it is balanced: every treatment meets every row and every column once.</T>
            <T variant="small">Row and column differences, such as wet and dry ends of a field, then cancel out of the treatment means and leave the error.</T>
            <T variant="small">The price is few degrees of freedom for the error: 2 for a 3 × 3 square, 6 for 4 × 4, 12 for 5 × 5. A small square finds only large effects.</T>
            <T variant="caption" tone="faint">
              The method assumes that rows, columns and treatments only add up and do not influence each other, and that errors are independent and normal with one spread. A square cannot check for such influences. The layout should be drawn at random. The examples are made up.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="latinsq" />
      </Stack>
    </Screen>
  );
}
