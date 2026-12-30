import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { CURVATURE_EXAMPLES, CURVE_INFO, curveAt, curveParam, fmtCurv, parseCurvature, solveCurvature, type CurvatureResult, type CurveKind } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { kind: CurveKind; p: string; at: string };
type Pt = { x: number; y: number };

/** The curve, its tangent and the circle of curvature, with the same scale on both axes. */
function Picture({ r, width }: { r: CurvatureResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const H = 280;
  const { kind, p, at } = r.input;
  const size = kind === 'poly' ? Math.abs(at) + 2 : kind === 'ellipse' ? p[0]! + p[1]! : kind === 'cycloid' ? 4 * p[0]! : 2 * p[0]! + Math.abs(at);
  const near = r.rho !== null && r.rho <= 2 * size;
  // Small circles are shown whole. A huge one is shown only near the point.
  const mid = near ? r.centre! : r.point;
  const half = near ? 1.55 * r.rho! : 1.2 * size;
  const scale = H / 2 / half;
  const spanX = w / 2 / scale;
  const X = (x: number) => w / 2 + (x - mid.x) * scale;
  const Y = (y: number) => H / 2 - (y - mid.y) * scale;
  const inside = (q: Pt) => Math.abs(q.x - mid.x) <= spanX * 1.02 && Math.abs(q.y - mid.y) <= half * 1.02;
  // Cuts a dense list of points into the pieces that lie in the window.
  const cut = (pts: Pt[]) => {
    const out: Pt[][] = [[]];
    for (const q of pts) {
      if (inside(q)) out[out.length - 1]!.push(q);
      else if (out[out.length - 1]!.length) out.push([]);
    }
    return out.filter((s) => s.length > 1).map((s) => s.map((q) => `${X(q.x).toFixed(1)},${Y(q.y).toFixed(1)}`).join(' '));
  };
  const t0 = curveParam(r.input);
  const angle = kind === 'ellipse' || kind === 'cycloid';
  const [from, to] = angle ? [t0 - Math.PI * (kind === 'ellipse' ? 1 : 2), t0 + Math.PI * (kind === 'ellipse' ? 1 : 2)] : [mid.x - spanX, mid.x + spanX];
  const N = 1600;
  const curve = cut(Array.from({ length: N + 1 }, (_, i) => curveAt(kind, p, from + ((to - from) * i) / N)));
  const ring = r.centre ? cut(Array.from({ length: N + 1 }, (_, i) => ({ x: r.centre!.x + r.rho! * Math.cos((2 * Math.PI * i) / N), y: r.centre!.y + r.rho! * Math.sin((2 * Math.PI * i) / N) }))) : [];
  const len = Math.sqrt(r.speed2);
  const [ux, uy] = [(r.d.x1 / len) * half * 0.8, (r.d.y1 / len) * half * 0.8];
  const axisX = Y(0) >= 0 && Y(0) <= H;
  const axisY = X(0) >= 0 && X(0) <= w;
  return (
    <Svg width={w} height={H}>
      <G>
        {axisX ? <Line x1={0} x2={w} y1={Y(0)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} strokeOpacity={0.6} /> : null}
        {axisY ? <Line x1={X(0)} x2={X(0)} y1={0} y2={H} stroke={c.textMuted} strokeWidth={1} strokeOpacity={0.6} /> : null}
        <Line x1={X(r.point.x - ux)} y1={Y(r.point.y - uy)} x2={X(r.point.x + ux)} y2={Y(r.point.y + uy)} stroke={c.warning} strokeWidth={1.6} strokeDasharray="5 4" />
        {ring.map((s, i) => (
          <Polyline key={`r${i}`} points={s} fill="none" stroke={c.secondary} strokeWidth={2.2} />
        ))}
        {curve.map((s, i) => (
          <Polyline key={`c${i}`} points={s} fill="none" stroke={c.accent} strokeWidth={3} />
        ))}
        {near ? (
          <G>
            <Line x1={X(r.point.x)} y1={Y(r.point.y)} x2={X(r.centre!.x)} y2={Y(r.centre!.y)} stroke={c.text} strokeWidth={1.4} />
            <Circle cx={X(r.centre!.x)} cy={Y(r.centre!.y)} r={4} fill={c.secondary} />
            <SvgText x={X(r.centre!.x) + 8} y={Y(r.centre!.y) + 16} fontSize={12} fontWeight="700" fill={c.text}>
              C
            </SvgText>
          </G>
        ) : null}
        <Circle cx={X(r.point.x)} cy={Y(r.point.y)} r={5} fill={c.text} />
        <SvgText x={X(r.point.x) + 8} y={Y(r.point.y) - 8} fontSize={12} fontWeight="700" fill={c.text}>
          P
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ kind: e.kind, p: e.p, at: e.at });
const START = pickFields(CURVATURE_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseCurvature(f.kind, f.p, f.at);
  return v.values ? { r: solveCurvature(v.values) } : { error: v.error };
};
const KINDS = Object.keys(CURVE_INFO) as CurveKind[];
/** Something sensible to start from when the kind of curve is changed. */
const FIRST: Record<CurveKind, Fields> = { poly: START, ellipse: { kind: 'ellipse', p: '5 3', at: '45' }, catenary: { kind: 'catenary', p: '2', at: '2' }, cycloid: { kind: 'cycloid', p: '1', at: '120' } };

export default function CurvatureLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CurvatureResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtCurv;
  const par = (v: number) => (v < 0 ? `(${fm(v)})` : fm(v));
  const info = CURVE_INFO[f.kind];
  const explicit = r.input.kind === 'poly' || r.input.kind === 'catenary';

  return (
    <Screen title="Circle of curvature" subtitle="The circle that fits a curve best at one point, and how sharply the curve bends there." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CURVATURE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`cv-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Your own curve</T>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k} label={CURVE_INFO[k].label} selected={f.kind === k} onPress={() => (f.kind === k ? undefined : setF(FIRST[k]))} testID={`cv-kind-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 200, flexGrow: 2 }}>
                <Input label={info.p} value={f.p} onChangeText={(t) => setF({ ...f, p: t })} autoCorrect={false} testID="cv-p" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label={info.at} value={f.at} onChangeText={(t) => setF({ ...f, at: t })} autoCorrect={false} testID="cv-at" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="cv-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="small" tone="muted" testID="cv-name">
              {r.name}
            </T>
            <T variant="h3" testID="cv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={r.centre ? `The curve with a circle of radius ${fm(r.rho!)} touching it at P.` : 'The curve crossing its own tangent at P. There is no circle.'} style={{ alignItems: 'center' }}>
              <Picture r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="curve" />
              {r.centre ? <LegendItem color={c.secondary} mark="○" label="circle, centre C" /> : null}
              <LegendItem color={c.warning} mark="- -" label="tangent at P" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="cv-step-1">
              {explicit ? `1. At x = ${fm(r.point.x)}: y′ = ${fm(r.d.y1)} and y″ = ${fm(r.d.y2)}.` : `1. At t = ${fm(r.input.at)}°: x′ = ${fm(r.d.x1)}, y′ = ${fm(r.d.y1)}, x″ = ${fm(r.d.x2)}, y″ = ${fm(r.d.y2)}.`}
            </T>
            <T variant="small" testID="cv-step-2">
              {explicit
                ? `2. Curvature κ = y″ ÷ (1 + y′²)^1.5 = ${fm(r.d.y2)} ÷ ${fm(r.speed2)}^1.5 = ${fm(r.kappa)}.`
                : `2. x′y″ − y′x″ = ${fm(r.cross)} and x′² + y′² = ${fm(r.speed2)}, so κ = ${fm(r.cross)} ÷ ${fm(r.speed2)}^1.5 = ${fm(r.kappa)}.`}
            </T>
            {r.centre ? (
              <>
                <T variant="small" testID="cv-step-3">{`3. Radius ρ = 1 ÷ |κ| = ${fm(r.rho!)}. The curve bends to the ${r.bends} as ${explicit ? 'x' : 't'} grows.`}</T>
                <T variant="small" testID="cv-step-4">
                  {explicit
                    ? `4. X = x − y′(1 + y′²)/y″ = ${fm(r.point.x)} − ${par(r.d.y1)} × ${par(r.speed2 / r.cross)} = ${fm(r.centre.x)}, and Y = y + (1 + y′²)/y″ = ${fm(r.point.y)} + ${par(r.speed2 / r.cross)} = ${fm(r.centre.y)}.`
                    : `4. With S = ${fm(r.speed2)} ÷ ${par(r.cross)} = ${fm(r.speed2 / r.cross)}: X = x − y′S = ${fm(r.centre.x)} and Y = y + x′S = ${fm(r.centre.y)}.`}
                </T>
              </>
            ) : (
              <T variant="small" testID="cv-step-3">
                3. With κ = 0 the radius 1 ÷ κ is infinite. Here the tangent is the best fit.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'ρ = (1 + y′²)^(3/2) ÷ |y″|'}
            </T>
            <T variant="small">{'The circle of curvature touches the curve and also has the same second derivative there. A sharp bend means a small radius. The curvature of a circle of radius R is 1/R everywhere.'}</T>
            <T variant="small">{'As P moves along the curve, the centre C traces another curve, called the evolute.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: polynomials up to degree 5, and three standard curves. When the circle is very large, only the part near P is drawn.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="curvature" />
      </Stack>
    </Screen>
  );
}
