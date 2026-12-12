import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { ITER_METHODS, parseIter, showIter, solveIter, type IterMethod, type IterResult, type IterRun } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const VARS = ['x', 'y', 'z'];
type Ex = { label: string; rows: string[]; tol: string };
const EXAMPLES: Ex[] = [
  { label: '10x + y + z = 12', rows: ['10 1 1 12', '1 10 1 12', '1 1 10 12'], tol: '0.001' },
  { label: '20x + y − 2z = 17', rows: ['20 1 -2 17', '3 20 -1 -18', '2 -3 20 25'], tol: '0.0001' },
  { label: 'Not diagonally dominant', rows: ['1 3 7', '4 1 6', ''], tol: '0.001' },
  { label: 'Same, reordered', rows: ['4 1 6', '1 3 7', ''], tol: '0.001' },
  { label: 'Only just dominant', rows: ['5 -2 3 -1', '-3 9 1 2', '2 -1 -7 3'], tol: '0.001' },
];

/** The largest change in each iteration on a log scale, for both methods, against the tolerance. */
function Convergence({ r, width }: { r: IterResult; width: number }) {
  const { c } = useTheme();
  const height = 200;
  const left = 44;
  const rightPad = 12;
  const top = 12;
  const bottom = 30;
  const runs: { run: IterRun; color: string; key: string }[] = [
    { run: r.jacobi, color: c.secondary, key: 'j' },
    { run: r.seidel, color: c.accent, key: 's' },
  ];
  const logs = runs.flatMap((x) => x.run.change.slice(1).map((d) => Math.log10(Math.max(d, 1e-12))));
  const tolLog = Math.log10(r.input.tol);
  const hiLog = Math.ceil(Math.max(...logs, tolLog + 1));
  const loLog = Math.floor(Math.min(...logs, tolLog - 1));
  const maxIt = Math.max(r.jacobi.iterations, r.seidel.iterations, 2);
  const x = (i: number) => left + ((i - 1) / (maxIt - 1)) * (width - left - rightPad);
  const y = (lg: number) => top + ((hiLog - lg) / (hiLog - loLog)) * (height - top - bottom);
  const step = Math.max(1, Math.ceil((hiLog - loLog) / 5));
  const ticks: number[] = [];
  for (let t = loLog; t <= hiLog; t += step) ticks.push(t);
  return (
    <Svg width={width} height={height}>
      <G>
        {ticks.map((t) => (
          <G key={t}>
            <Line x1={left} y1={y(t)} x2={width - rightPad} y2={y(t)} stroke={c.text} strokeOpacity={0.12} />
            <SvgText x={left - 6} y={y(t) + 4} fontSize={10} fill={c.text} textAnchor="end">
              {`1e${t}`.replace('-', '−')}
            </SvgText>
          </G>
        ))}
        <Line x1={left} y1={y(tolLog)} x2={width - rightPad} y2={y(tolLog)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
        {runs.map(({ run, color, key }) => {
          const pts = run.change.slice(1).map((d, i) => ({ px: x(i + 1), py: y(Math.log10(Math.max(d, 1e-12))) }));
          return (
            <G key={key}>
              <Polyline points={pts.map((p) => `${p.px},${p.py}`).join(' ')} fill="none" stroke={color} strokeWidth={2.5} />
              {pts.map((p, i) => (
                <Circle key={i} cx={p.px} cy={p.py} r={3.5} fill={color} />
              ))}
            </G>
          );
        })}
        <Line x1={left} y1={height - bottom} x2={width - rightPad} y2={height - bottom} stroke={c.text} strokeOpacity={0.5} />
        {[1, Math.ceil(maxIt / 2), maxIt].map((i) => (
          <SvgText key={i} x={x(i)} y={height - bottom + 16} fontSize={10} fill={c.text} textAnchor="middle">
            {String(i)}
          </SvgText>
        ))}
        <SvgText x={(left + width) / 2} y={height - 2} fontSize={10} fill={c.text} textAnchor="middle">
          iteration
        </SvgText>
      </G>
    </Svg>
  );
}

export default function IterativeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [rows, setRows] = useState<string[]>(e0.rows);
  const [tol, setTol] = useState(e0.tol);
  const [method, setMethod] = useState<IterMethod>('seidel');
  const [width, setWidth] = useState(320);
  const parsed = parseIter(rows, tol);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IterResult>(() => solveIter(parseIter(e0.rows, e0.tol).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveIter(parsed.values));
  const r = last;
  const run = method === 'jacobi' ? r.jacobi : r.seidel;
  const name = method === 'jacobi' ? 'Jacobi' : 'Gauss–Seidel';

  return (
    <Screen title="Jacobi and Gauss–Seidel" subtitle="Solve 2 or 3 linear equations by iteration: the update formulas, every iteration until the change is below the tolerance, and when the methods converge." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={JSON.stringify(rows) === JSON.stringify(e.rows) && tol === e.tol}
                  onPress={() => {
                    setRows(e.rows);
                    setTol(e.tol);
                  }}
                  testID={`iter-example-${i}`}
                />
              ))}
            </Row>
            {[0, 1, 2].map((i) => (
              <Input
                key={i}
                label={`Equation ${i + 1}: coefficients, then the right-hand side${i === 2 ? ' (empty for 2 unknowns)' : ''}`}
                value={rows[i] ?? ''}
                onChangeText={(t) =>
                  setRows((v) => {
                    const nv = [...v];
                    nv[i] = t;
                    return nv;
                  })
                }
                autoCorrect={false}
                keyboardType="numbers-and-punctuation"
                testID={`iter-row-${i}`}
              />
            ))}
            <Input label="Stop when every value changes by less than" value={tol} onChangeText={setTol} autoCorrect={false} keyboardType="decimal-pad" testID="iter-tol" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="iter-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="iter-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.formulas.map((f, i) => (
              <T key={i} variant="small" testID={`iter-formula-${i}`}>
                {f}
              </T>
            ))}
            <T variant="small" tone={r.dominant ? 'default' : 'warning'} testID="iter-dominance">
              {r.dominant
                ? 'Strictly diagonally dominant: in every equation the diagonal coefficient is larger than the others added up (without signs), so both methods are sure to converge.'
                : `Not strictly diagonally dominant in equation ${r.weakRows.map((i) => i + 1).join(' and ')}: convergence is not guaranteed. Reordering the equations often helps.`}
            </T>
            <T variant="small" testID="iter-exact">
              {r.exact ? `Exact solution by elimination: ${r.exact.map((v, i) => `${VARS[i]} = ${showIter(v)}`).join(', ')}` : 'The equations have no single solution (the coefficient matrix is singular).'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ITER_METHODS.map((m) => (
                <Chip key={m.id} label={m.name} selected={method === m.id} onPress={() => setMethod(m.id)} testID={`iter-method-${m.id}`} />
              ))}
            </Row>
            <T variant="h3" testID="iter-table-title">{`${name}: ${run.converged ? `settled after ${run.iterations} iteration${run.iterations === 1 ? '' : 's'}` : run.diverged ? `diverges, stopped after ${run.iterations} iterations` : `not settled after ${run.iterations} iterations`}`}</T>
            <Row gap={space.xs}>
              {['k', ...VARS.slice(0, r.n), 'change'].map((h) => (
                <View key={h} style={{ flex: h === 'k' ? 0.5 : 1 }}>
                  <T variant="smallStrong">{h}</T>
                </View>
              ))}
            </Row>
            {run.rows.slice(0, 16).map((row, k) => (
              <Row key={k} gap={space.xs} testID={`iter-k-${k}`}>
                {[String(k), ...row.map(showIter), k === 0 ? '' : showIter(run.change[k]!)].map((cell, j) => (
                  <View key={j} style={{ flex: j === 0 ? 0.5 : 1 }}>
                    <T variant="small">{cell}</T>
                  </View>
                ))}
              </Row>
            ))}
            {run.rows.length > 16 ? <T variant="caption" tone="faint">{`… ${run.rows.length - 16} more iterations not shown.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How fast the change shrinks</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Largest change per iteration on a log scale. Jacobi: ${r.jacobi.iterations} iterations; Gauss–Seidel: ${r.seidel.iterations} iterations. Tolerance ${showIter(r.input.tol)}.`}
            >
              <Convergence r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="●" label="Jacobi" />
              <LegendItem color={c.accent} mark="●" label="Gauss–Seidel" />
              <LegendItem color={c.warning} mark="┅" label="Tolerance" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Rewrite each equation to give its own unknown: x from equation 1, y from equation 2, and so on. Start from 0 and keep substituting.'}</T>
            <T variant="small">{'Jacobi uses only the values from the previous iteration. Gauss–Seidel uses each new value straight away, so it usually needs about half as many iterations.'}</T>
            <T variant="small">{'Strict diagonal dominance guarantees convergence. Without it the methods may still converge, or may blow up; swapping equations to put the large coefficients on the diagonal often fixes it.'}</T>
            <T variant="caption" tone="faint">
              {'Two or three unknowns, starting from zero, at most 50 iterations. Stops when the largest change between two iterations is below the tolerance, which is not the same as the true error. Relaxation (SOR) is not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="iterative" />
      </Stack>
    </Screen>
  );
}
