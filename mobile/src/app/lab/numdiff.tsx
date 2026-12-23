import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { NUMDIFF_FUNCTIONS, numDiffShow, parseNumDiff, solveNumDiff, type NumDiffResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'sin x at 1', fn: 'sin', x: '1', h: '0.1' },
  { label: 'eˣ at 0', fn: 'exp', x: '0', h: '0.01' },
  { label: 'ln x, big step', fn: 'ln', x: '2', h: '0.5' },
  { label: 'Tiny step', fn: 'sqrt', x: '4', h: '1e-11' },
];

const lg = (v: number) => Math.log10(Math.max(v, 1e-17));

function Plot({ r, width }: { r: NumDiffResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 460));
  const h = 230;
  const left = 44;
  const right = 10;
  const top = 10;
  const bottom = 34;
  const lo = -16;
  const hi = 0;
  const x = (hh: number) => left + ((-lg(hh) - 1) / 11) * (w - left - right);
  const y = (e: number) => top + ((hi - Math.min(hi, Math.max(lo, lg(e)))) / (hi - lo)) * (h - top - bottom);
  const line = (key: 'forward' | 'central') => r.sweep.map((p) => `${x(p.h)},${y(p[key])}`).join(' ');
  const mine = r.input.h;
  const showMine = mine <= 0.1 && mine >= 1e-12;
  return (
    <Svg width={w} height={h}>
      <G>
        {[0, -4, -8, -12, -16].map((k) => (
          <G key={k}>
            <Line x1={left} x2={w - right} y1={y(10 ** k)} y2={y(10 ** k)} stroke={c.border} strokeWidth={1} />
            <SvgText x={left - 5} y={y(10 ** k) + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
              {k === 0 ? '1' : `1e${k}`.replace('-', '−')}
            </SvgText>
          </G>
        ))}
        {[1, 4, 8, 12].map((k) => (
          <SvgText key={k} x={x(10 ** -k)} y={h - bottom + 16} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`1e−${k}`}
          </SvgText>
        ))}
        <SvgText x={(left + w) / 2} y={h - 4} fontSize={11} textAnchor="middle" fill={c.textMuted}>
          step h (smaller to the right) · error on a log scale
        </SvgText>
        <Polyline points={line('forward')} fill="none" stroke={c.secondary} strokeWidth={2.5} strokeDasharray="6 4" />
        <Polyline points={line('central')} fill="none" stroke={c.accent} strokeWidth={3} />
        {r.sweep.map((p) => (
          <G key={p.h}>
            <Circle cx={x(p.h)} cy={y(p.forward)} r={3} fill={c.secondary} />
            <Circle cx={x(p.h)} cy={y(p.central)} r={3.5} fill={c.accent} />
          </G>
        ))}
        {showMine ? <Line x1={x(mine)} x2={x(mine)} y1={top} y2={h - bottom} stroke={c.danger} strokeWidth={1.5} strokeDasharray="3 3" /> : null}
      </G>
    </Svg>
  );
}

export default function NumDiffLab() {
  const { c } = useTheme();
  const [fn, setFn] = useState(EXAMPLES[0]!.fn);
  const [x, setX] = useState(EXAMPLES[0]!.x);
  const [h, setH] = useState(EXAMPLES[0]!.h);
  const [width, setWidth] = useState(320);
  const parsed = parseNumDiff(fn, x, h);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NumDiffResult>(() => solveNumDiff(parseNumDiff(EXAMPLES[0]!.fn, EXAMPLES[0]!.x, EXAMPLES[0]!.h).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNumDiff(parsed.values));
  const r = last;

  return (
    <Screen title="Derivatives by finite differences" subtitle="Forward, backward and central differences: how the error shrinks as the step gets smaller, until round-off takes over." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={fn === e.fn && x === e.x && h === e.h}
                  onPress={() => {
                    setFn(e.fn);
                    setX(e.x);
                    setH(e.h);
                  }}
                  testID={`nd-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Function f(x)</T>
            <Row wrap gap={space.xs}>
              {NUMDIFF_FUNCTIONS.map((g) => (
                <Chip key={g.id} label={g.label} selected={fn === g.id} onPress={() => setFn(g.id)} testID={`nd-fn-${g.id}`} />
              ))}
            </Row>
            <Input label="Point x (radians for sin x)" value={x} onChangeText={setX} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="nd-x" />
            <Input label="Step h (10^−12 to 1, such as 0.1 or 1e-4)" value={h} onChangeText={setH} keyboardType="numbers-and-punctuation" autoCorrect={false} autoCapitalize="none" testID="nd-h" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="The three estimates"
              header={['Formula', 'Estimate', 'Error', 'Error ÷ error at h/2']}
              rows={r.estimates.map((e) => [e.name, numDiffShow(e.value, 8), numDiffShow(e.error), Number.isFinite(e.ratio) ? numDiffShow(e.ratio, 3) : '—'])}
              testID="nd-table"
            />
            <T variant="small" testID="nd-second">
              {`Second derivative by (f(x + h) − 2f(x) + f(x − h)) / h²: ${numDiffShow(r.second, 8)}, exact ${numDiffShow(r.exact2, 8)} (error ${numDiffShow(r.secondError)}).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Error against step size</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Log-log plot of the error against h for ${r.label} at x = ${r.input.x}. ${r.sweepNote}`}>
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="━" label="Central difference (slope 2)" />
              <LegendItem color={c.secondary} mark="┅" label="Forward difference (slope 1), dashed" />
              <LegendItem color={c.danger} mark="┆" label="Your step h" />
            </Row>
            <T variant="small" testID="nd-sweep">
              {r.sweepNote}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"forward  (f(x+h) − f(x)) / h          error ≈ (h/2)·f″\ncentral  (f(x+h) − f(x−h)) / (2h)      error ≈ (h²/6)·f‴"}
            </T>
            <T variant="small">{'From Taylor series: the one-sided formulas are first order (halve h, halve the error) and the central formula is second order (halve h, quarter the error).'}</T>
            <T variant="small">{'Very small steps go wrong because f(x + h) and f(x) agree in almost every digit, so their difference keeps only a few correct ones: round-off error grows like ε/h. The best forward step is near √ε ≈ 10^−8, the best central step near ∛ε ≈ 10^−5.'}</T>
            <T variant="caption" tone="faint">
              {'Six built-in functions; the exact derivative is known for each. Round-off in the last digits can differ a little between devices.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="numdiff" />
      </Stack>
    </Screen>
  );
}
