import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { eigen, parseCayley, showCayley, showCharPoly, solveCayley, type CayleyResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Symmetric 3×3', matrix: '2 -1 1\n-1 2 -1\n1 -1 2', n: '4' },
  { label: '2×2: [1 2; 3 4]', matrix: '1 2\n3 4', n: '5' },
  { label: 'Negative determinant', matrix: '1 0 3\n2 1 -1\n1 -1 1', n: '3' },
  { label: 'Singular matrix', matrix: '1 2\n2 4', n: '3' },
];

const evalPoly = (p: number[], x: number) => p.reduce((acc, c) => acc * x + c, 0);

/** p(λ) plotted over a window around its real roots, the eigenvalues, which are marked. */
function CharPlot({ r, width }: { r: CayleyResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 560));
  const h = 190;
  const pad = 26;
  const roots = eigen(r.input.m)
    .values.filter((v) => Math.abs(v.im) < 1e-9)
    .map((v) => v.re);
  const lo0 = roots.length ? Math.min(...roots) : -2;
  const hi0 = roots.length ? Math.max(...roots) : 2;
  const span = Math.max(2, hi0 - lo0);
  const lo = lo0 - span * 0.35;
  const hi = hi0 + span * 0.35;
  const xs = Array.from({ length: 121 }, (_, i) => lo + ((hi - lo) * i) / 120);
  const ys = xs.map((x) => evalPoly(r.poly, x));
  // Scale to the middle of the window; the curve is cut where it leaves the frame, never flattened.
  const yMax = Math.max(1, ...ys.slice(18, 103).map(Math.abs));
  const X = (x: number) => pad + ((x - lo) / (hi - lo)) * (w - 2 * pad);
  const Y = (y: number) => h / 2 - (y / yMax) * (h / 2 - 10);
  const segments: string[][] = [];
  let cur: string[] = [];
  xs.forEach((x, i) => {
    if (Math.abs(ys[i]!) <= yMax * 1.05) cur.push(`${X(x)},${Y(ys[i]!)}`);
    else if (cur.length) {
      segments.push(cur);
      cur = [];
    }
  });
  if (cur.length) segments.push(cur);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={pad} y1={h / 2} x2={w - pad} y2={h / 2} stroke={c.textFaint} strokeWidth={1} />
        {lo < 0 && hi > 0 ? <Line x1={X(0)} y1={8} x2={X(0)} y2={h - 8} stroke={c.textFaint} strokeWidth={1} strokeDasharray="4 3" /> : null}
        {segments.map((seg, i) => (seg.length > 1 ? <Polyline key={`p${i}`} points={seg.join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} /> : null))}
        {roots.map((x, i) => (
          <G key={`r${i}`}>
            <Circle cx={X(x)} cy={h / 2} r={5} fill={c.secondary} />
            <SvgText x={X(x)} y={h / 2 + (i % 2 ? -10 : 18)} fontSize={11} fill={c.text} textAnchor="middle">
              {showCayley(Number(x.toPrecision(4)))}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function CayleyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [matrix, setMatrix] = useState(e0.matrix);
  const [n, setN] = useState(e0.n);
  const [width, setWidth] = useState(320);
  const parsed = parseCayley(matrix, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CayleyResult>(() => solveCayley(parseCayley(e0.matrix, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCayley(parsed.values));
  const r = last;
  const k = r.input.m.length;
  const matRows = (m: number[][]) => m.map((row) => row.map(showCayley));

  return (
    <Screen title="Cayley–Hamilton theorem" subtitle="A square matrix satisfies its own characteristic equation: check it, then use it to find the inverse and high powers without long multiplication." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={matrix === e.matrix && n === e.n}
                  onPress={() => {
                    setMatrix(e.matrix);
                    setN(e.n);
                  }}
                  testID={`ch-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 200, flexGrow: 2 }}>
                <Input label="Matrix A (2×2 or 3×3), one row per line" value={matrix} onChangeText={setMatrix} multiline autoCorrect={false} keyboardType="numbers-and-punctuation" style={{ minHeight: 84 }} testID="ch-matrix" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Power n for Aⁿ" value={n} onChangeText={setN} keyboardType="number-pad" testID="ch-power" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ch-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ch-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ch-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The characteristic polynomial</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of p(λ) = ${showCharPoly(r.poly)}; its real roots are the eigenvalues of A.`}
            >
              <CharPlot r={r} width={width} />
            </View>
            <T variant="small" testID="ch-poly">{`p(λ) = ${showCharPoly(r.poly)}`}</T>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="p(λ) = |λI − A|" />
              <LegendItem color={c.secondary} mark="●" label="Real eigenvalues (roots)" />
            </Row>
            {r.inverse ? <MonoTable label="Inverse of A" header={Array.from({ length: k }, (_, j) => `A⁻¹ c${j + 1}`)} rows={matRows(r.inverse)} testID="ch-inverse" /> : null}
            <MonoTable label={`A to the power ${r.input.n}`} header={Array.from({ length: k }, (_, j) => `A^${r.input.n} c${j + 1}`)} rows={matRows(r.power)} testID="ch-powertable" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Cayley–Hamilton: replace λ by A (and the constant c by c·I) in |A − λI| = 0 and the result is the zero matrix.'}</T>
            <T variant="small">{'Inverse: move the constant term to one side and factor out A. For a 3×3, A³ − c₁A² + c₂A − c₃I = 0 gives A⁻¹ = (A² − c₁A + c₂I) ÷ c₃, possible only when c₃ = det A ≠ 0.'}</T>
            <T variant="small">{'Powers: divide λⁿ by the characteristic polynomial; the remainder r(λ) has degree below the size of A, and Aⁿ = r(A). So A¹⁰⁰ of a 2×2 needs only two numbers p and q in pA + qI.'}</T>
            <T variant="caption" tone="faint">
              {'Real matrices up to 3×3 with entries up to 1000 and powers up to 12. Whole-number results are exact; others are rounded to 4 significant figures. The graph marks only real eigenvalues; complex ones have no crossing.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cayley" />
      </Stack>
    </Screen>
  );
}
