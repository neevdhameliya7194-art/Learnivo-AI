import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { dirDerivPlot, parseDirDeriv, sig4, solveDirDeriv, type DirDerivResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; coef: string; point: string; dir: string }[] = [
  { label: 'Up a bowl', coef: '1, 0, 1, 0, 0, 0', point: '1, 2', dir: '3, 4' },
  { label: 'Along the contour', coef: '1, 0, 1, 0, 0, 0', point: '3, 4', dir: '−4, 3' },
  { label: 'Down a saddle', coef: '1, 0, −1, 0, 0, 0', point: '1, 2', dir: '0, 1' },
  { label: 'Tilted hill', coef: '−1, 1, −2, 3, 0, 5', point: '1, −1', dir: '1, 1' },
  { label: 'Stationary point', coef: '1, 0, 1, −4, −6, 13', point: '2, 3', dir: '1, 1' },
];

const PAD = 30;
const TOP = 10;
const BOTTOM = 26;

const KIND_WORD = { rises: 'f rises along the chosen direction', falls: 'f falls along the chosen direction', level: 'the chosen direction runs along the level curve', stationary: 'the point is stationary, so there is no gradient arrow' } as const;

/** An arrow from (x, y) of the given pixel length along a unit vector (dx, dy) in maths axes. The label sits beside the tip, on the side given, so two close arrows keep their names apart. */
function Arrow({ x, y, dx, dy, len, color, label, text, side }: { x: number; y: number; dx: number; dy: number; len: number; color: string; label: string; text: string; side: number }) {
  const ex = x + dx * len;
  const ey = y - dy * len;
  // Screen-space unit vector and its normal, for the head.
  const ux = dx;
  const uy = -dy;
  const head = 9;
  const bx = ex - ux * head;
  const by = ey - uy * head;
  const pts = `${ex},${ey} ${bx - uy * 4.5},${by + ux * 4.5} ${bx + uy * 4.5},${by - ux * 4.5}`;
  return (
    <G>
      <Line x1={x} y1={y} x2={bx} y2={by} stroke={color} strokeWidth={3} />
      <Polygon points={pts} fill={color} />
      <SvgText x={ex + ux * 8 - uy * 12 * side} y={ey + uy * 8 + ux * 12 * side + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={text}>
        {label}
      </SvgText>
    </G>
  );
}

/** Contours of f round the point, the level curve through it, ∇f and the chosen direction. */
function GradientPlot({ r, width }: { r: DirDerivResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 360);
  const inner = size - PAD - 10;
  const pl = dirDerivPlot(r);
  const sx = (x: number) => PAD + ((x - pl.x0) / (pl.x1 - pl.x0)) * inner;
  const sy = (y: number) => TOP + inner - ((y - pl.y0) / (pl.y1 - pl.y0)) * inner;
  const cell = inner / pl.n;
  const px = sx(r.input.point[0]);
  const py = sy(r.input.point[1]);
  const len = inner * 0.36;
  // The foot of the perpendicular from the tip of ∇f onto the direction: its distance from the point is |∇f| cos θ on the arrow's scale.
  const cos = r.steepest ? r.dd / r.mag : 0;
  // Which side of û the gradient lies on (screen axes), so each label moves away from the other arrow.
  const turn = r.steepest && r.steepest[0] * r.unit[1] - r.steepest[1] * r.unit[0] > 0 ? 1 : -1;
  return (
    <Svg width={size} height={TOP + inner + BOTTOM}>
      <G>
        {pl.shade.map((t, k) => (
          <Rect key={k} x={PAD + (k % pl.n) * cell} y={TOP + inner - (Math.floor(k / pl.n) + 1) * cell} width={cell + 0.5} height={cell + 0.5} fill={c.secondary} fillOpacity={0.04 + 0.4 * t} />
        ))}
      </G>
      <G>
        {pl.segments.map((s, k) => (
          <Line key={k} x1={sx(s.x1)} y1={sy(s.y1)} x2={sx(s.x2)} y2={sy(s.y2)} stroke={c.text} strokeOpacity={0.4} strokeWidth={1} />
        ))}
      </G>
      <G>
        {pl.through.map((s, k) => (
          <Line key={k} x1={sx(s.x1)} y1={sy(s.y1)} x2={sx(s.x2)} y2={sy(s.y2)} stroke={c.warning} strokeWidth={2.5} />
        ))}
      </G>
      <Rect x={PAD} y={TOP} width={inner} height={inner} fill="none" stroke={c.text} strokeOpacity={0.3} />
      {r.steepest ? (
        <G>
          <Line x1={px + r.steepest[0] * len} y1={py - r.steepest[1] * len} x2={px + r.unit[0] * len * cos} y2={py - r.unit[1] * len * cos} stroke={c.text} strokeOpacity={0.7} strokeWidth={1.2} strokeDasharray="4 3" />
          {cos < 0 ? <Line x1={px} y1={py} x2={px + r.unit[0] * len * cos} y2={py - r.unit[1] * len * cos} stroke={c.accent} strokeWidth={1.5} strokeDasharray="4 3" /> : null}
          <Arrow x={px} y={py} dx={r.steepest[0]} dy={r.steepest[1]} len={len} color={c.danger} label="∇f" text={c.text} side={turn} />
        </G>
      ) : null}
      <Arrow x={px} y={py} dx={r.unit[0]} dy={r.unit[1]} len={len} color={c.accent} label="û" text={c.text} side={-turn} />
      {r.steepest ? <Circle cx={px + r.unit[0] * len * cos} cy={py - r.unit[1] * len * cos} r={4} fill={c.text} /> : null}
      <Circle cx={px} cy={py} r={5} fill={c.text} />
      <SvgText x={PAD} y={TOP + inner + 14} fontSize={10} textAnchor="start" fill={c.text}>
        {sig4(pl.x0)}
      </SvgText>
      <SvgText x={PAD + inner} y={TOP + inner + 14} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(pl.x1)}
      </SvgText>
      <SvgText x={PAD + inner / 2} y={TOP + inner + 22} fontSize={10} textAnchor="middle" fill={c.text}>
        x
      </SvgText>
      <SvgText x={PAD - 4} y={TOP + inner} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(pl.y0)}
      </SvgText>
      <SvgText x={PAD - 4} y={TOP + 9} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(pl.y1)}
      </SvgText>
      <SvgText x={10} y={TOP + inner / 2} fontSize={10} textAnchor="middle" fill={c.text}>
        y
      </SvgText>
    </Svg>
  );
}

export default function DirDerivLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState({ coef: e0.coef, point: e0.point, dir: e0.dir });
  const [width, setWidth] = useState(320);
  const parsed = parseDirDeriv(f.coef, f.point, f.dir);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DirDerivResult>(() => solveDirDeriv(parseDirDeriv(e0.coef, e0.point, e0.dir).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDirDeriv(parsed.values));
  const r = last;

  return (
    <Screen title="Directional derivative" subtitle="How fast f(x, y) changes when you walk from a point in a direction you choose." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={f.coef === e.coef && f.point === e.point && f.dir === e.dir} onPress={() => setF({ coef: e.coef, point: e.point, dir: e.dir })} testID={`dd-example-${i}`} />
              ))}
            </Row>
            <Input label="a, b, c, d, e, g in f = ax² + bxy + cy² + dx + ey + g" value={f.coef} onChangeText={(coef) => setF({ ...f, coef })} testID="dd-coef" />
            <Input label="Point x, y" value={f.point} onChangeText={(point) => setF({ ...f, point })} testID="dd-point" />
            <Input label="Direction as a vector (any length)" value={f.dir} onChangeText={(dir) => setF({ ...f, dir })} testID="dd-dir" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="small" testID="dd-f">{`f(x, y) = ${r.fText}`}</T>
            <T variant="h3" testID="dd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Map round the point</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Contour map of f round the point (${sig4(r.input.point[0])}, ${sig4(r.input.point[1])}). The gradient is (${sig4(r.fx)}, ${sig4(r.fy)}) and ${KIND_WORD[r.kind]}.`}
            >
              <GradientPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="→" label="∇f: steepest way up" />
              <LegendItem color={c.accent} mark="→" label="û: your direction" />
              <LegendItem color={c.warning} mark="─" label="Level curve through the point" />
              <LegendItem color={c.text} mark="●" label="Shadow of ∇f on û" />
              <LegendItem color={c.secondary} mark="■" label="Darker = larger f" />
            </Row>
            <T variant="caption" tone="muted" testID="dd-compare">
              {r.angle === undefined
                ? 'At a stationary point the surface is level to first order, so no direction goes up or down.'
                : `Both arrows are drawn the same length to show direction only. The dot is where ∇f drops onto û: it sits at cos θ = ${sig4(r.dd / r.mag)} of the way along, so you get ${sig4(Math.abs((r.dd / r.mag) * 100))}% of the steepest rate${r.dd < 0 ? ', downhill' : ''}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`dd-step-${i}`}>
                {s}
              </T>
            ))}
            {r.steepest && r.along ? (
              <T variant="small" testID="dd-dirs">
                {`Steepest rise: along (${sig4(r.steepest[0])}, ${sig4(r.steepest[1])}) at ${sig4(r.mag)}. Steepest fall: along (${sig4(-r.steepest[0])}, ${sig4(-r.steepest[1])}) at −${sig4(r.mag)}. No change: along ±(${sig4(r.along[0])}, ${sig4(r.along[1])}), the tangent to the level curve.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'∇f = (f_x, f_y)\nD_û f = ∇f · û = |∇f| cos θ'}
            </T>
            <T variant="small">{'Always divide the direction by its length first: the formula needs a unit vector û. The answer is largest (|∇f|) along ∇f, zero at right angles to it, and most negative (−|∇f|) opposite to it.'}</T>
            <T variant="small">{'∇f is at right angles to the level curve f = constant through the point, so it is the normal to that curve. In three variables the same rule gives the normal to a level surface.'}</T>
            <T variant="caption" tone="faint">
              {'This lab handles quadratic f(x, y) only, where the partial derivatives are exact. The rule D_û f = ∇f · û needs f to be differentiable at the point; for other functions work out f_x and f_y by hand and use the same steps. The map is drawn on a grid, so contours are approximate, and the arrows show direction, not size.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dirderiv" />
      </Stack>
    </Screen>
  );
}
