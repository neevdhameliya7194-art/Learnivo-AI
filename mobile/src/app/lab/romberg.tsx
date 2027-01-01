import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { evalExpr, parseExpr, parseRomberg, romFix, solveRomberg, type RombergResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '1/(1 + x), 0 to 1 (ln 2)', f: '1/(1+x)', a: '0', b: '1', levels: '3' },
  { label: 'sin x, 0 to π', f: 'sin(x)', a: '0', b: 'pi', levels: '4' },
  { label: 'e^(−x²), 0 to 1', f: 'exp(-x^2)', a: '0', b: '1', levels: '3' },
  { label: '√x, 0 to 1 (slow)', f: 'sqrt(x)', a: '0', b: '1', levels: '5' },
];

/** The curve with the trapezoids of one row of the table. */
function Plot({ r, row, width }: { r: RombergResult; row: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const h = 200;
  const pad = 22;
  const f = parseExpr(r.input.f).expr!;
  const { a, b } = r.input;
  const xs = Array.from({ length: 121 }, (_, k) => a + ((b - a) * k) / 120);
  const ys = xs.map((x) => evalExpr(f, x)).map((y) => (Number.isFinite(y) ? y : 0));
  const ylo = Math.min(0, ...ys);
  const yhi = Math.max(0, ...ys) || 1;
  const px = (x: number) => pad + ((x - a) / (b - a)) * (w - 2 * pad);
  const py = (y: number) => h - pad - ((y - ylo) / (yhi - ylo || 1)) * (h - 2 * pad);
  const n = 2 ** row;
  const nodes = Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
  const fy = nodes.map((x) => evalExpr(f, x));
  const curve = xs.map((x, k) => `${k ? 'L' : 'M'}${px(x).toFixed(1)},${py(ys[k]!).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        {nodes.slice(0, -1).map((x, k) => (
          <Polygon
            key={k}
            points={`${px(x)},${py(0)} ${px(x)},${py(fy[k]!)} ${px(nodes[k + 1]!)},${py(fy[k + 1]!)} ${px(nodes[k + 1]!)},${py(0)}`}
            fill={c.accent}
            fillOpacity={0.22}
            stroke={c.accent}
            strokeWidth={1.2}
          />
        ))}
        <Line x1={pad} y1={py(0)} x2={w - pad} y2={py(0)} stroke={c.textMuted} strokeWidth={1} />
        <Path d={curve} stroke={c.secondary} strokeWidth={2.5} fill="none" />
        <SvgText x={px(a)} y={h - 6} fontSize={11} fill={c.text} textAnchor="start">
          {`a = ${romFix(a).replace(/\.?0+$/, '')}`}
        </SvgText>
        <SvgText x={px(b)} y={h - 6} fontSize={11} fill={c.text} textAnchor="end">
          {`b = ${romFix(b).replace(/\.?0+$/, '')}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RombergLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0.f);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [levels, setLevels] = useState(e0.levels);
  const [width, setWidth] = useState(320);
  const parsed = parseRomberg(f, a, b, levels);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RombergResult>(() => solveRomberg(parseRomberg(e0.f, e0.a, e0.b, e0.levels).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRomberg(parsed.values));
  const r = last;
  const s = useStepper(r.table.length, JSON.stringify(r.input));
  const i = s.index;
  const k = r.input.levels;
  const header = ['i', 'h', ...Array.from({ length: k + 1 }, (_, j) => `R(i,${j})`)];

  return (
    <Screen title="Romberg integration" subtitle="Halve the trapezoidal rule's strips again and again, then extrapolate the errors away: a triangle of ever better estimates of a definite integral." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={f === e.f && a === e.a && b === e.b && levels === e.levels}
                  onPress={() => {
                    setF(e.f);
                    setA(e.a);
                    setB(e.b);
                    setLevels(e.levels);
                  }}
                  testID={`rom-example-${n}`}
                />
              ))}
            </Row>
            <Input label="f(x), such as 1/(1+x), sin(x), exp(-x^2)" value={f} onChangeText={setF} autoCapitalize="none" autoCorrect={false} testID="rom-f" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Lower limit a" value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} testID="rom-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Upper limit b" value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} testID="rom-b" />
              </View>
            </Row>
            <Input label="Levels of halving k (1 to 6): 2^k strips at the end" value={levels} onChangeText={setLevels} keyboardType="number-pad" testID="rom-levels" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rom-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rom-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rom-estimate">
              {`Error estimate |R(${k},${k}) − R(${k},${k - 1})| = ${r.estimate === 0 ? '0' : r.estimate.toExponential(2).replace('-', '−')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The trapezoids of one row</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`f(x) from a to b with ${2 ** i} trapezoids; their area is ${romFix(r.table[i]![0]!)}.`}
            >
              <Plot r={r} row={i} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label="f(x)" />
              <LegendItem color={c.accent} mark="■" label={`${2 ** i} trapezoid${i ? 's' : ''}`} />
            </Row>
            <StepControls s={s} note={`Row ${i}: ${2 ** i} strip${i ? 's' : ''} of width ${romFix(r.h[i]!).replace(/\.?0+$/, '')}; trapezoidal rule R(${i},0) = ${romFix(r.table[i]![0]!)}, best in this row R(${i},${i}) = ${romFix(r.table[i]![i]!)}.`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The Romberg triangle</T>
            <MonoTable label="Romberg table" header={header} rows={r.table.map((row, n) => [String(n), romFix(r.h[n]!).replace(/\.?0+$/, ''), ...Array.from({ length: k + 1 }, (_, j) => (j < row.length ? romFix(row[j]!) : ''))])} testID="rom-table" />
            <T variant="smallStrong">Working</T>
            {r.lines.map((l, n) => (
              <T key={n} variant="small" testID={`rom-line-${n}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The trapezoidal rule\'s error is about C·h² + D·h⁴ + …. Halving h cuts the h² part by 4, so (4·T(h/2) − T(h))/3 cancels it: that is R(i,1), which is exactly Simpson\'s rule. The next column cancels h⁴ with 16 (dividing by 15) and gives Boole\'s rule, and so on.'}</T>
            <T variant="small">{'Each new row only needs f at the new midpoints, so k levels cost 2^k + 1 function values in all. Read the answer from the bottom of the diagonal and watch how much it still changes.'}</T>
            <T variant="small">{'It works best for smooth functions. A kink or a square root at an end (try √x from 0) spoils the error series, and the extrapolated columns improve only slowly.'}</T>
            <T variant="caption" tone="faint">
              {'Values are shown to 6 decimal places. The error estimate is the change between the last two diagonal entries, a guide rather than a guaranteed bound. Angles are in radians; ln is the natural log.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="romberg" />
      </Stack>
    </Screen>
  );
}
