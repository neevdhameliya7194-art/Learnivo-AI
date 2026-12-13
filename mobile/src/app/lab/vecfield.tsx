import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseVecField, sig4, solveVecField, VEC_FIELD_LIMITS, type VecFieldResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  p: string;
  q: string;
  x: string;
  y: string;
}

const EXAMPLES: Example[] = [
  { label: 'Rotation −y i + x j', p: '-y', q: 'x', x: '1', y: '0' },
  { label: 'x²y i + xy² j', p: 'x^2*y', q: 'x*y^2', x: '1', y: '2' },
  { label: 'Gradient of x²y', p: '2x*y', q: 'x^2', x: '1', y: '1' },
  { label: 'Spiral sink', p: '-x + y', q: '-x - y', x: '0', y: '0' },
];

/** Arrows of F on a 9 × 9 grid round the point, scaled to fit their cells; the small square is drawn enlarged. */
function Quiver({ r, width }: { r: VecFieldResult; width: number }) {
  const { c } = useTheme();
  const size = Math.max(200, Math.min(width, 360));
  const pad = 22;
  const span = 2 * VEC_FIELD_LIMITS.half;
  const { x0, y0 } = r.input;
  const sx = (x: number) => pad + ((x - (x0 - VEC_FIELD_LIMITS.half)) / span) * (size - 2 * pad);
  const sy = (y: number) => size - pad - ((y - (y0 - VEC_FIELD_LIMITS.half)) / span) * (size - 2 * pad);
  const cell = (size - 2 * pad) / (VEC_FIELD_LIMITS.grid - 1);
  const maxLen = Math.max(1e-12, ...r.arrows.map((a) => Math.hypot(a.u, a.v)));
  const boxHalf = cell * 0.45;
  return (
    <Svg width={size} height={size}>
      <G>
        <Rect x={pad} y={pad} width={size - 2 * pad} height={size - 2 * pad} fill="none" stroke={c.text} strokeOpacity={0.35} />
        {r.arrows.map((a) => {
          const len = Math.hypot(a.u, a.v);
          if (len < 1e-12) return <Circle key={`${a.x},${a.y}`} cx={sx(a.x)} cy={sy(a.y)} r={1.8} fill={c.text} />;
          const L = (0.85 * cell * len) / maxLen;
          const ux = a.u / len;
          const uy = -a.v / len;
          const x1 = sx(a.x) - (ux * L) / 2;
          const y1 = sy(a.y) - (uy * L) / 2;
          const x2 = x1 + ux * L;
          const y2 = y1 + uy * L;
          const hx = -uy;
          const hy = ux;
          const head = Math.min(5, L * 0.45);
          return (
            <G key={`${a.x},${a.y}`}>
              <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.accent} strokeWidth={1.6} />
              <Polygon points={`${x2},${y2} ${x2 - ux * head + hx * head * 0.5},${y2 - uy * head + hy * head * 0.5} ${x2 - ux * head - hx * head * 0.5},${y2 - uy * head - hy * head * 0.5}`} fill={c.accent} />
            </G>
          );
        })}
        <Rect x={sx(x0) - boxHalf} y={sy(y0) - boxHalf} width={2 * boxHalf} height={2 * boxHalf} fill={c.secondary} fillOpacity={0.15} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4 3" />
        <Circle cx={sx(x0)} cy={sy(y0)} r={4.5} fill={c.secondary} stroke={c.text} strokeWidth={1} />
        <SvgText x={pad} y={size - 6} fontSize={10} fill={c.text}>
          {`x ${sig4(x0 - VEC_FIELD_LIMITS.half)} to ${sig4(x0 + VEC_FIELD_LIMITS.half)}`}
        </SvgText>
        <SvgText x={size - pad} y={14} fontSize={10} fill={c.text} textAnchor="end">
          {`y ${sig4(y0 - VEC_FIELD_LIMITS.half)} to ${sig4(y0 + VEC_FIELD_LIMITS.half)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function VecFieldLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[1]!;
  const [p, setP] = useState(e0.p);
  const [q, setQ] = useState(e0.q);
  const [x, setX] = useState(e0.x);
  const [y, setY] = useState(e0.y);
  const [width, setWidth] = useState(320);
  const parsed = parseVecField(p, q, x, y);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VecFieldResult>(() => solveVecField(parseVecField(e0.p, e0.q, e0.x, e0.y).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVecField(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setP(e.p);
    setQ(e.q);
    setX(e.x);
    setY(e.y);
  };

  return (
    <Screen title="Divergence and curl" subtitle="For a plane vector field F = P i + Q j: how much it spreads out (divergence) and how much it spins (curl) at a point, with Green's theorem as a check." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={p === e.p && q === e.q && x === e.x && y === e.y} onPress={() => apply(e)} testID={`vf-example-${i}`} />
              ))}
            </Row>
            <Input label="P(x, y), the i component" value={p} onChangeText={setP} autoCapitalize="none" autoCorrect={false} testID="vf-p" />
            <Input label="Q(x, y), the j component" value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} testID="vf-q" />
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Point x" value={x} onChangeText={setX} keyboardType="numbers-and-punctuation" testID="vf-x" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Point y" value={y} onChangeText={setY} keyboardType="numbers-and-punctuation" testID="vf-y" />
              </View>
            </Row>
            <T variant="caption" tone="muted">
              {'Use x, y, numbers, + − * / ^, brackets, pi, e and sin, cos, tan, exp, ln, sqrt. 2x means 2·x; angles are in radians.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="vf-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The field around the point</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Arrows of F on a grid from x ${sig4(r.input.x0 - 2)} to ${sig4(r.input.x0 + 2)} and y ${sig4(r.input.y0 - 2)} to ${sig4(r.input.y0 + 2)}. At the point, divergence ${sig4(r.div)} and curl ${sig4(r.curl)}.`}
            >
              <Quiver r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="Direction of F (length shows strength)" />
              <LegendItem color={c.secondary} mark="●" label="The point" />
              <LegendItem color={c.secondary} mark="□" label="Small square for Green's theorem (enlarged)" />
            </Row>
            <T variant="small" testID="vf-green">
              {`div F = ${r.divText} and curl F = (${r.curlText}) k. Around the point: circulation ÷ area ${sig4(r.circulation)}, outward flux ÷ area ${sig4(r.flux)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Divergence = ∂P/∂x + ∂Q/∂y is the net outflow per unit area: positive at a source, negative at a sink, zero for an incompressible flow.'}</T>
            <T variant="small">{'Curl (k component) = ∂Q/∂x − ∂P/∂y is the circulation per unit area: positive means anticlockwise spin. A field with zero curl everywhere in a simply connected region is a gradient (conservative).'}</T>
            <T variant="small">{'Green’s theorem links them to the boundary: ∮ F·dr = ∬ curl F dA and ∮ F·n ds = ∬ div F dA, which is why the small-square ratios match the values at the point.'}</T>
            <T variant="caption" tone="faint">
              {'Plane fields only (no z). The curl-free check samples 81 grid points of the plotted square, so it suggests but does not prove a field is conservative; the square ratios are numerical estimates.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vecfield" />
      </Stack>
    </Screen>
  );
}
