import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { newtSysCurve, newtSysShow, parseNewtSys, solveNewtSys, type NewtSysResult, type NewtSysWindow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Circle and hyperbola', f: 'x^2 + y^2 - 4', g: 'x*y - 1', x: '2', y: '1' },
  { label: 'Circle and exponential', f: 'x^2 + y^2 - 4', g: 'exp(x) + y - 1', x: '1', y: '-1.7' },
  { label: 'Far start', f: 'x^2 + y^2 - 4', g: 'x*y - 1', x: '6', y: '-1' },
  { label: 'Singular start', f: 'x^2 + y^2 - 4', g: 'x*y - 1', x: '1', y: '1' },
];

const show = newtSysShow;

/** A square window round the points visited (outliers far from the end are cut off). */
function windowOf(r: NewtSysResult): NewtSysWindow {
  const end = r.root ?? { x: r.rows[0]!.x, y: r.rows[0]!.y };
  const pts = [...r.rows, end];
  const reach = Math.max(...pts.map((p) => Math.max(Math.abs(p.x - end.x), Math.abs(p.y - end.y))));
  const half = Math.min(Math.max(reach * 1.2, 1.5), 12);
  return { x0: end.x - half, x1: end.x + half, y0: end.y - half, y1: end.y + half };
}

function Plot({ r, width, at }: { r: NewtSysResult; width: number; at: number }) {
  const { c } = useTheme();
  const size = Math.max(260, Math.min(width, 380));
  const w = useMemo(() => windowOf(r), [r]);
  const curves = useMemo(() => [newtSysCurve(r.input.f, w), newtSysCurve(r.input.g, w)], [r, w]);
  const sx = (x: number) => ((x - w.x0) / (w.x1 - w.x0)) * size;
  const sy = (y: number) => size - ((y - w.y0) / (w.y1 - w.y0)) * size;
  const inside = (p: { x: number; y: number }) => p.x >= w.x0 && p.x <= w.x1 && p.y >= w.y0 && p.y <= w.y1;
  const path = (segs: [number, number, number, number][]) => segs.map(([a, b, d, e]) => `M${sx(a).toFixed(1)} ${sy(b).toFixed(1)}L${sx(d).toFixed(1)} ${sy(e).toFixed(1)}`).join('');
  const row = r.rows[at]!;
  const next = row.dx === undefined ? undefined : { x: row.x + row.dx, y: row.y + row.dy! };
  return (
    <Svg width={size} height={size}>
      <G>
        <Rect x={0.5} y={0.5} width={size - 1} height={size - 1} fill="none" stroke={c.border} />
        {w.y0 < 0 && w.y1 > 0 ? <Line x1={0} x2={size} y1={sy(0)} y2={sy(0)} stroke={c.textFaint} strokeWidth={0.8} /> : null}
        {w.x0 < 0 && w.x1 > 0 ? <Line x1={sx(0)} x2={sx(0)} y1={0} y2={size} stroke={c.textFaint} strokeWidth={0.8} /> : null}
        <Path d={path(curves[0]!)} stroke={c.accent} strokeWidth={2} fill="none" />
        <Path d={path(curves[1]!)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6,3" fill="none" />
        {r.rows.slice(0, at).map((p, i) => {
          const q = r.rows[i + 1]!;
          return inside(p) && inside(q) ? <Line key={`s${i}`} x1={sx(p.x)} y1={sy(p.y)} x2={sx(q.x)} y2={sy(q.y)} stroke={c.textMuted} strokeWidth={1.2} strokeDasharray="2,3" /> : null;
        })}
        {next && inside(row) && inside(next) ? <Line x1={sx(row.x)} y1={sy(row.y)} x2={sx(next.x)} y2={sy(next.y)} stroke={c.warning} strokeWidth={2} /> : null}
        {next && inside(next) ? <Circle cx={sx(next.x)} cy={sy(next.y)} r={4} fill={c.card} stroke={c.warning} strokeWidth={2} /> : null}
        {r.rows.slice(0, at + 1).map((p, i) => (inside(p) ? <Circle key={`p${i}`} cx={sx(p.x)} cy={sy(p.y)} r={i === at ? 5 : 3} fill={i === at ? c.warning : c.textMuted} /> : null))}
        <SvgText x={4} y={size - 5} fontSize={10} fill={c.text}>
          {`x ${show(w.x0, 3)} to ${show(w.x1, 3)}, y ${show(w.y0, 3)} to ${show(w.y1, 3)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function NewtSysLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0.f);
  const [g, setG] = useState(e0.g);
  const [x, setX] = useState(e0.x);
  const [y, setY] = useState(e0.y);
  const [width, setWidth] = useState(320);
  const parsed = parseNewtSys(f, g, x, y);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NewtSysResult>(() => solveNewtSys(parseNewtSys(e0.f, e0.g, e0.x, e0.y).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNewtSys(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));

  return (
    <Screen title="Nonlinear systems: Newton with the Jacobian" subtitle="Two curved equations in x and y: replace each by its tangent plane, solve the easy linear pair, and repeat." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={f === ex.f && g === ex.g && x === ex.x && y === ex.y}
                  onPress={() => {
                    setF(ex.f);
                    setG(ex.g);
                    setX(ex.x);
                    setY(ex.y);
                  }}
                  testID={`ns-example-${i}`}
                />
              ))}
            </Row>
            <Input label="f(x, y) = 0" value={f} onChangeText={setF} autoCorrect={false} autoCapitalize="none" testID="ns-f" />
            <Input label="g(x, y) = 0" value={g} onChangeText={setG} autoCorrect={false} autoCapitalize="none" testID="ns-g" />
            <Input label="Starting x" value={x} onChangeText={setX} autoCorrect={false} testID="ns-x" />
            <Input label="Starting y" value={y} onChangeText={setY} autoCorrect={false} testID="ns-y" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ns-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ns-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ns-partials">
              {`J = [f_x, f_y; g_x, g_y] = [${r.partials[0]}, ${r.partials[1]}; ${r.partials[2]}, ${r.partials[3]}]`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The curves f = 0 and g = 0 with the points Newton’s method visits. ${r.answer}`}
            >
              <Plot r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="f = 0" />
              <LegendItem color={c.secondary} mark="- -" label="g = 0" />
              <LegendItem color={c.warning} mark="●" label="Now, and its next step" />
            </Row>
            <StepControls s={s} note={r.rows[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Each step with the point, both function values, the determinant and the step"
              header={['n', 'x', 'y', 'f', 'g', 'det J', 'Δx', 'Δy']}
              rows={r.rows.map((p) => [String(p.n), show(p.x, 6), show(p.y, 6), show(p.f), show(p.g), show(p.det), p.dx === undefined ? '–' : show(p.dx), p.dy === undefined ? '–' : show(p.dy)])}
              testID="ns-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'f_x·Δx + f_y·Δy = −f\ng_x·Δx + g_y·Δy = −g\nD = f_x·g_y − f_y·g_x\nΔx = (g·f_y − f·g_y) / D\nΔy = (f·g_x − g·f_x) / D'}
            </T>
            <T variant="small">
              {'Near a solution with det J ≠ 0 the number of correct digits roughly doubles at every step. Far away it can jump about, reach a different solution, or fail when det J = 0, so sketch the curves first and start near a crossing.'}
            </T>
            <T variant="caption" tone="faint">
              {'Stops when a step is smaller than 10⁻⁸ of the size of the answer, or after 30 steps. It finds one solution at a time; other crossings need other starting points. Angles are in radians.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="newtsys" />
      </Stack>
    </Screen>
  );
}
