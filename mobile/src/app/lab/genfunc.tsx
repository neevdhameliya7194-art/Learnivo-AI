import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { genPow, parseGenFunc, solveGenFunc, type GenFuncResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'x₁ + x₂ + x₃ = 6, each 0–3', factors: '0..3\n0..3\n0..3', n: '6' },
  { label: 'Coins ₹1, ₹2, ₹5 make ₹10', factors: '0..\n0.. step 2\n0.. step 5', n: '10' },
  { label: 'At least 1 each, total 10', factors: '1..\n1..\n1..\n1..', n: '10' },
  { label: 'Three dice total 10', factors: '1..6\n1..6\n1..6', n: '10' },
  { label: 'Even, odd and 0–2 make 7', factors: '0,2,4,6\n1,3,5\n0..2', n: '7' },
];

/** Coefficients c₀ … cₙ as bars; the bar for xⁿ is the answer. */
function Bars({ r, width }: { r: GenFuncResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const left = 8;
  const top = 22;
  const plotH = 130;
  const height = top + plotH + 24;
  const slot = (width - left * 2) / (n + 1);
  const max = Math.max(1, ...r.coeffs);
  const labelEvery = Math.max(1, Math.ceil(24 / slot));
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={left} y1={top + plotH} x2={width - left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        {r.coeffs.map((v, e) => {
          const h = (v / max) * plotH;
          const x = left + e * slot;
          const target = e === n;
          return (
            <G key={e}>
              <Rect x={x + slot * 0.12} y={top + plotH - h} width={Math.max(1, slot * 0.76)} height={h} fill={target ? c.accent : c.secondary} fillOpacity={target ? 0.85 : 0.35} stroke={target ? c.accent : 'none'} strokeWidth={target ? 1.5 : 0} />
              {target || (slot >= 18 && n <= 24) ? (
                <SvgText x={x + slot / 2} y={top + plotH - h - 5} fontSize={target ? 12 : 10} fontWeight={target ? 'bold' : 'normal'} fill={c.text} textAnchor="middle">
                  {String(v)}
                </SvgText>
              ) : null}
              {e % labelEvery === 0 || target ? (
                <SvgText x={x + slot / 2} y={top + plotH + 15} fontSize={10} fill={c.text} textAnchor="middle">
                  {String(e)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

function partialRows(r: GenFuncResult): { header: string[]; rows: string[][] } {
  const n = r.input.n;
  const cols = n <= 12 ? Array.from({ length: n + 1 }, (_, e) => e) : [...Array.from({ length: 11 }, (_, e) => e), -1, n];
  const header = ['Factors', ...cols.map((e) => (e < 0 ? '…' : genPow(e)))];
  const rows = r.partial.map((p, j) => [j === 0 ? '1' : `1–${j + 1}`, ...cols.map((e) => (e < 0 ? '…' : String(p[e])))]);
  return { header, rows };
}

export default function GenFuncLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [factors, setFactors] = useState(e0.factors);
  const [n, setN] = useState(e0.n);
  const [width, setWidth] = useState(320);
  const parsed = parseGenFunc(factors, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GenFuncResult>(() => solveGenFunc(parseGenFunc(e0.factors, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGenFunc(parsed.values));
  const r = last;
  const table = partialRows(r);

  return (
    <Screen title="Generating functions" subtitle="Count the solutions of x₁ + x₂ + … = n with limits on each variable: one factor per variable, multiply, and read off the coefficient of xⁿ." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={factors === e.factors && n === e.n}
                  onPress={() => {
                    setFactors(e.factors);
                    setN(e.n);
                  }}
                  testID={`gf-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Allowed values, one line per variable: 0..3, 2.. (no upper limit), 0.. step 5, or a list 0,2,4"
              value={factors}
              onChangeText={setFactors}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: 100, fontFamily: 'monospace' }}
              testID="gf-factors"
            />
            <Input label="Total n (0 to 200)" value={n} onChangeText={setN} keyboardType="number-pad" testID="gf-n" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="gf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="gf-product">
              {r.factors.map((f) => `(${f.series})`).join(' × ')}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One factor per variable</T>
            <MonoTable label="Factors" header={['Var', 'Allowed', 'Closed form']} rows={r.factors.map((f, i) => [`x${'₁₂₃₄₅₆₇₈'[i]}`, f.meaning, f.closed])} testID="gf-table" />
            {r.factors.map((f, i) => (
              <T key={i} variant="small" testID={`gf-series-${i}`}>{`x${'₁₂₃₄₅₆₇₈'[i]}: ${f.series}`}</T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Coefficients of the product</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of the coefficients of x to the 0 up to x to the ${r.input.n}: ${r.coeffs.join(', ')}. The last bar, ${r.count}, is the answer.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▮" label="Coefficient of xᵉ (ways to make e)" />
              <LegendItem color={c.accent} mark="▮" label={`Coefficient of ${genPow(r.input.n)}: the answer`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Multiplying one factor at a time</T>
            <T variant="small">Each row is the product of the first factors, cut off after xⁿ: entry e counts the ways those variables alone can add up to e.</T>
            <MonoTable label="Partial products" header={table.header} rows={table.rows} testID="gf-partial" />
          </Stack>
        </Card>

        {r.ie ? (
          <Card>
            <Stack gap={space.xs}>
              <T variant="h3">Check by counting directly</T>
              <T variant="small" testID="gf-ie">
                {r.ie.text}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A variable allowed the values a, b, c, … gives the factor xᵃ + xᵇ + xᶜ + …. Multiplying factors adds exponents, so the coefficient of xⁿ counts the ways to choose one value per variable that add up to n.'}</T>
            <T variant="small">{'Useful closed forms: 1 + x + … + xᵐ = (1 − xᵐ⁺¹)/(1 − x), 1/(1 − x) = 1 + x + x² + …, and 1/(1 − x)ᵏ has coefficient C(n + k − 1, k − 1) (stars and bars).'}</T>
            <T variant="small">{'A coin of value c used any number of times gives 1/(1 − xᶜ). The order of the factors does not matter, so coin problems count combinations, not sequences.'}</T>
            <T variant="caption" tone="faint">
              {'Ordinary generating functions only (no exponential ones for arrangements). Up to 8 variables, values and n up to 200; the product is cut off after xⁿ.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="genfunc" />
      </Stack>
    </Screen>
  );
}
