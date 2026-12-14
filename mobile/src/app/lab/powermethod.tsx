import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parsePowerMethod, powerVec, sig4, solvePowerMethod, type PowerResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '2×2: [1 2; 3 4]', matrix: '1 2\n3 4', start: '1 1', tol: '0.0001', max: '20' },
  { label: '3×3 symmetric', matrix: '25 1 2\n1 3 0\n2 0 -4', start: '1 0 0', tol: '0.001', max: '20' },
  { label: 'Negative dominant', matrix: '-5 1\n0 2', start: '1 1', tol: '0.0001', max: '30' },
  { label: 'Equal sizes: fails', matrix: '0 1\n1 0', start: '1 0', tol: '0.001', max: '10' },
];

/** λ estimate against iteration number, with the current iteration marked. */
function EstimatePlot({ r, index, width }: { r: PowerResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 520));
  const h = 170;
  const left = 52;
  const right = w - 14;
  const top = 14;
  const bottom = h - 26;
  const vals = r.rows.map((x) => x.lambda);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.15;
  const Y = (v: number) => bottom - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (bottom - top);
  const X = (i: number) => (vals.length === 1 ? (left + right) / 2 : left + (i * (right - left)) / (vals.length - 1));
  const final = r.lambda!;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={Y(final)} x2={right} y2={Y(final)} stroke={c.accent} strokeWidth={1.5} strokeDasharray="6 4" />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.border} strokeWidth={1} />
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1} />
        <Polyline points={vals.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} stroke={c.secondary} strokeWidth={2} fill="none" />
        {vals.map((v, i) => (
          <Circle key={i} cx={X(i)} cy={Y(v)} r={i === index ? 6 : 3.5} fill={i === index ? c.warning : c.secondary} stroke={i === index ? c.text : 'none'} strokeWidth={1.5} />
        ))}
        <SvgText x={left - 4} y={Y(hi) + 4} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(hi)}
        </SvgText>
        {hi !== lo ? (
          <SvgText x={left - 4} y={Y(lo) + 4} fontSize={9} fill={c.text} textAnchor="end">
            {sig4(lo)}
          </SvgText>
        ) : null}
        <SvgText x={left} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="middle">
          1
        </SvgText>
        <SvgText x={right} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="middle">
          {String(vals.length)}
        </SvgText>
        <SvgText x={(left + right) / 2} y={h - 2} fontSize={9} fill={c.text} textAnchor="middle">
          iteration
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PowerMethodLab() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const ex = EXAMPLES[0]!;
  const [matrix, setMatrix] = useState(ex.matrix);
  const [start, setStart] = useState(ex.start);
  const [tol, setTol] = useState(ex.tol);
  const [max, setMax] = useState(ex.max);
  const parsed = parsePowerMethod(matrix, start, tol, max);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PowerResult>(() => solvePowerMethod(parsePowerMethod(ex.matrix, ex.start, ex.tol, ex.max).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePowerMethod(parsed.values));
  const r = last;
  const s = useStepper(Math.max(1, r.rows.length), JSON.stringify(r.input));
  const row = r.rows[s.index];

  return (
    <Screen title="Power method" subtitle="The dominant eigenvalue of a matrix by multiplying a vector again and again: watch the estimate and the vector settle, or fail to." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={matrix === e.matrix && start === e.start && tol === e.tol && max === e.max}
                  onPress={() => {
                    setMatrix(e.matrix);
                    setStart(e.start);
                    setTol(e.tol);
                    setMax(e.max);
                  }}
                  testID={`pw-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Matrix A (2×2 or 3×3), one row per line" value={matrix} onChangeText={setMatrix} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 90, fontFamily: 'monospace' }} testID="pw-matrix" />
            <Input label="Starting vector x0 (empty = all ones)" value={start} onChangeText={setStart} autoCapitalize="none" autoCorrect={false} testID="pw-start" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Tolerance" value={tol} onChangeText={setTol} keyboardType="decimal-pad" testID="pw-tol" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Most iterations (1 to 50)" value={max} onChangeText={setMax} keyboardType="number-pad" testID="pw-max" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.rayleigh !== null ? (
              <T variant="small" testID="pw-rayleigh">
                {`Rayleigh quotient xᵀAx / xᵀx of the last vector: ${sig4(r.rayleigh)}.`}
              </T>
            ) : null}
            {row ? (
              <>
                <View accessible accessibilityRole="image" accessibilityLabel={`Estimates of lambda: ${r.rows.map((x) => sig4(x.lambda)).join(', ')}.`} style={{ alignItems: 'center' }}>
                  <EstimatePlot r={r} index={s.index} width={Math.min(width, 900) - 80} />
                </View>
                <Row wrap gap={space.sm}>
                  <LegendItem color={c.secondary} mark="●" label="λ estimate" />
                  <LegendItem color={c.warning} mark="●" label="This iteration" />
                  <LegendItem color={c.accent} mark="┅" label="Last estimate" />
                </Row>
                <StepControls
                  s={s}
                  note={`Iteration ${row.k}: y = A·x = ${powerVec(row.y)}. Largest component λ = ${sig4(row.lambda)}, so x = y / ${sig4(row.lambda)} = ${powerVec(row.x)}.${row.change === null ? '' : ` λ changed by ${sig4(row.change)}, x by at most ${sig4(row.vecChange!)}.`}`}
                />
              </>
            ) : null}
          </Stack>
        </Card>

        {r.rows.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Every iteration</T>
              <MonoTable
                label="Power method iterations"
                header={['k', 'y = A·x', 'λ', 'x', 'Δλ']}
                rows={r.rows.map((x) => [String(x.k), powerVec(x.y), sig4(x.lambda), powerVec(x.x), x.change === null ? '—' : sig4(x.change)])}
                testID="pw-table"
              />
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Writing x0 = c1·v1 + c2·v2 + … shows why it works: Aᵏx0 = c1·λ1ᵏ·v1 + c2·λ2ᵏ·v2 + …, and the λ1 term wins when |λ1| > |λ2|. The error shrinks like |λ2/λ1|ᵏ.'}</T>
            <T variant="small">{'It fails or misleads when the two largest eigenvalues have the same size (such as 1 and −1), or when x0 has no part along v1 (it then finds a smaller eigenvalue).'}</T>
            <T variant="small">{'For the smallest eigenvalue, apply the same method to A⁻¹ (inverse power method): its dominant eigenvalue is 1/λmin.'}</T>
            <T variant="caption" tone="faint">
              {'Stops when λ and every component of x change by less than the tolerance. Complex dominant eigenvalues are not handled; rounding to 4 significant figures is for display only.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="power" />
      </Stack>
    </Screen>
  );
}
