import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { hornerShow, parseHorner, solveHorner, type HornerResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Value and remainder', coefficients: '2 -6 2 -1', x: '3' },
  { label: 'A root: factor found', coefficients: '1 -6 11 -6', x: '2' },
  { label: 'Missing powers: x⁴ − 1', coefficients: '1 0 0 0 -1', x: '-1' },
  { label: 'Decimal x', coefficients: '4 0 -3 2 0 5', x: '0.5' },
];

/** The synthetic division table: coefficients, products and the bottom row. */
function Tableau({ r, width }: { r: HornerResult; width: number }) {
  const { c } = useTheme();
  const a = r.input.coefficients;
  const n = a.length;
  const cWidth = 46;
  const colW = (width - cWidth - 4) / n;
  const rowH = 34;
  const top = 8;
  const height = top + rowH * 3 + 10;
  const cells = [...a, ...r.products, ...r.bottom].map(hornerShow);
  const longest = Math.max(...cells.map((s) => s.length));
  const font = Math.max(9, Math.min(14, Math.floor(colW / (longest * 0.62))));
  const cx = (i: number) => cWidth + 4 + i * colW + colW / 2;
  const y = (row: number) => top + row * rowH + rowH / 2 + font / 3;
  return (
    <Svg width={width} height={height}>
      <SvgText x={cWidth / 2 - 4} y={y(0)} fontSize={Math.min(font + 1, 14)} fontWeight="700" textAnchor="middle" fill={c.secondary}>
        {hornerShow(r.input.c)}
      </SvgText>
      <Line x1={cWidth - 2} y1={top} x2={cWidth - 2} y2={top + rowH * 2} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={cWidth - 2} y1={top + rowH * 2} x2={width - 2} y2={top + rowH * 2} stroke={c.textMuted} strokeWidth={1.5} />
      <Rect x={cWidth + 4 + (n - 1) * colW + 2} y={top + rowH * 2 + 5} width={colW - 4} height={rowH - 6} rx={5} fill={c.accent} fillOpacity={0.2} stroke={c.accent} strokeWidth={2} />
      {a.map((v, i) => (
        <G key={i}>
          <SvgText x={cx(i)} y={y(0)} fontSize={font} textAnchor="middle" fill={c.text}>
            {hornerShow(v)}
          </SvgText>
          {i > 0 ? (
            <SvgText x={cx(i)} y={y(1)} fontSize={font} textAnchor="middle" fill={c.secondary}>
              {hornerShow(r.products[i - 1]!)}
            </SvgText>
          ) : null}
          <SvgText x={cx(i)} y={y(2) + 2} fontSize={font} fontWeight="700" textAnchor="middle" fill={c.text}>
            {hornerShow(r.bottom[i]!)}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function HornerLab() {
  const { c } = useTheme();
  const [coefficients, setCoefficients] = useState(EXAMPLES[0]!.coefficients);
  const [x, setX] = useState(EXAMPLES[0]!.x);
  const [width, setWidth] = useState(320);
  const parsed = parseHorner(coefficients, x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HornerResult>(() => solveHorner(parseHorner(EXAMPLES[0]!.coefficients, EXAMPLES[0]!.x).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHorner(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setCoefficients(e.coefficients);
    setX(e.x);
  };

  return (
    <Screen title="Synthetic division: Horner’s rule" subtitle="Evaluate a polynomial and divide by (x − c) in one short table" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={coefficients === e.coefficients && x === e.x} onPress={() => load(e)} testID={`hr-example-${i}`} />
              ))}
            </Row>
            <Input label="Coefficients, highest power first (0 for a missing power)" value={coefficients} onChangeText={setCoefficients} testID="hr-coefficients" />
            <Input label="Value of x (c)" value={x} onChangeText={setX} testID="hr-x" />
            <T variant="small" tone="muted" testID="hr-poly">
              {`p(x) = ${r.polynomial}`}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hr-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Synthetic division table</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Synthetic division table for c = ${hornerShow(r.input.c)}. Top row, the coefficients: ${r.input.coefficients.map(hornerShow).join(', ')}. Middle row, c times the number below-left: ${r.products.map(hornerShow).join(', ')}. Bottom row, the sums: ${r.bottom.map(hornerShow).join(', ')}. The last number, ${hornerShow(r.value)}, is the remainder.`}
            >
              <Tableau r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="1" label="Top row: coefficients of p(x)" />
              <LegendItem color={c.secondary} mark="×" label={`Middle row: ${hornerShow(r.input.c)} × bottom-left number`} />
              <LegendItem color={c.text} mark="+" label="Bottom row: top + middle" />
              <LegendItem color={c.accent} mark="■" label={`Boxed: remainder = ${hornerShow(r.value)}`} />
            </Row>
            <T variant="caption" tone="muted">
              Each middle number is c times the bottom number one column to its left. The bottom row before the box holds the quotient’s coefficients.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`hr-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'p(x) = (…((a₀x + a₁)x + a₂)x + …)x + aₙ\nb₀ = a₀,  bᵢ = aᵢ + c × bᵢ₋₁\np(x) = (x − c) × q(x) + p(c)'}
            </T>
            <T variant="small">{'Horner’s rule rewrites the polynomial as nested brackets, so a polynomial of degree n needs only n multiplications and n additions. Written as a table it is synthetic division: the bottom row gives the quotient on division by (x − c), and its last number is the remainder.'}</T>
            <T variant="small">{'Remainder theorem: the remainder equals p(c). Factor theorem: if it is 0, c is a root and (x − c) is a factor. To divide by (x + 2), use c = −2. Always write a 0 for a power that is missing, or every later column shifts.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 2 to 6 coefficients (degree 1 to 5) between −99 and 99 and x between −10 and 10. Only divisors of the form (x − c) with a real c are handled; dividing by ax − b or by a quadratic needs long division or an extended table. Decimals are shown to 4 significant figures, and a remainder smaller than a billionth is treated as 0.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="horner" />
      </Stack>
    </Screen>
  );
}
