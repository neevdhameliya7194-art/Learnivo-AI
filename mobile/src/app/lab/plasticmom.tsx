import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { fmtPlastic, parsePlastic, PLASTIC_EXAMPLES, PLASTIC_INFO, solvePlastic, type PlasticResult, type PlasticShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { shape: PlasticShape; dims: string; fy: string };

/** The section to scale, then the stress over its depth at first yield and at the plastic moment. */
function Picture({ r, width }: { r: PlasticResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 270), 420);
  const [top, H] = [26, 190];
  const { shape, dims } = r.input;
  const wide = dims[0]!;
  const scale = Math.min(H / r.depth, (w * 0.42) / wide);
  const h = r.depth * scale;
  const y0 = top + (H - h) / 2;
  const Y = (v: number) => y0 + h - v * scale;
  const mid = w * 0.23;
  const [e0, p0, half] = [w * 0.6, w * 0.86, w * 0.1];
  // Stress at first yield is fy at the farther face only.
  const share = (y: number) => (y - r.elasticAxis) / r.yMax;
  return (
    <Svg width={w} height={top + H + 22}>
      <G>
        {shape === 'round' ? (
          <G>
            <Circle cx={mid} cy={Y(r.depth / 2)} r={(wide * scale) / 2} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={2} />
            {dims[1]! > 0 ? <Circle cx={mid} cy={Y(r.depth / 2)} r={(dims[1]! * scale) / 2} fill={c.card} stroke={c.secondary} strokeWidth={2} /> : null}
          </G>
        ) : (
          r.strips.map((s, i) => <Rect key={i} x={mid - (s.b * scale) / 2} y={Y(s.hi)} width={s.b * scale} height={(s.hi - s.lo) * scale} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={1.6} />)
        )}
        <Line x1={4} x2={e0 + half + 6} y1={Y(r.elasticAxis)} y2={Y(r.elasticAxis)} stroke={c.accent} strokeWidth={1.8} strokeDasharray="6 4" />
        <Line x1={4} x2={w - 4} y1={Y(r.plasticAxis)} y2={Y(r.plasticAxis)} stroke={c.warning} strokeWidth={1.8} strokeDasharray="2 4" />
        <Line x1={e0} x2={e0} y1={y0} y2={y0 + h} stroke={c.textMuted} strokeWidth={1.4} />
        <Polygon points={`${e0},${Y(r.elasticAxis)} ${e0 - half * share(r.depth)},${y0} ${e0},${y0}`} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={1.8} />
        <Polygon points={`${e0},${Y(r.elasticAxis)} ${e0 - half * share(0)},${y0 + h} ${e0},${y0 + h}`} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={1.8} />
        <Line x1={p0} x2={p0} y1={y0} y2={y0 + h} stroke={c.textMuted} strokeWidth={1.4} />
        <Rect x={p0 - half} y={y0} width={half} height={Math.max(0, Y(r.plasticAxis) - y0)} fill={c.warning} fillOpacity={0.25} stroke={c.warning} strokeWidth={1.8} />
        <Rect x={p0} y={Y(r.plasticAxis)} width={half} height={Math.max(0, y0 + h - Y(r.plasticAxis))} fill={c.warning} fillOpacity={0.25} stroke={c.warning} strokeWidth={1.8} />
        <SvgText x={mid} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          Section
        </SvgText>
        <SvgText x={e0} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          First yield
        </SvgText>
        <SvgText x={p0} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          Fully plastic
        </SvgText>
        <SvgText x={w - 6} y={top + H + 16} fontSize={11} textAnchor="end" fill={c.textMuted}>
          squeezed on the left, stretched on the right
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ shape: e.shape, dims: e.dims, fy: e.fy });
const START = pickFields(PLASTIC_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parsePlastic(f.shape, f.dims, f.fy);
  return v.values ? { r: solvePlastic(v.values) } : { error: v.error };
};
const SHAPES = Object.keys(PLASTIC_INFO) as PlasticShape[];

export default function PlasticLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PlasticResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtPlastic;
  const same = Math.abs(r.elasticAxis - r.plasticAxis) < 1e-9;
  const [d0, d1] = [r.input.dims[0]!, r.input.dims[1]!];

  return (
    <Screen title="Plastic moment and shape factor" subtitle="How much more a steel beam can carry after it first yields, and why the shape of the section decides it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PLASTIC_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`pm-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Your own section</T>
            <Row wrap gap={space.xs}>
              {SHAPES.map((k) => (
                <Chip key={k} label={PLASTIC_INFO[k].label} selected={f.shape === k} onPress={() => (f.shape === k ? undefined : setF({ ...f, shape: k, dims: PLASTIC_INFO[k].first }))} testID={`pm-shape-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 200, flexGrow: 2 }}>
                <Input label={PLASTIC_INFO[f.shape].dims} value={f.dims} onChangeText={(t) => setF({ ...f, dims: t })} autoCorrect={false} testID="pm-dims" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Yield stress, N/mm²" value={f.fy} onChangeText={(t) => setF({ ...f, fy: t })} keyboardType="decimal-pad" testID="pm-fy" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="pm-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The section with its elastic axis ${fm(r.elasticAxis)} mm and plastic axis ${fm(r.plasticAxis)} mm above the bottom. The stress grows in a straight line at first yield and is constant on each side when fully plastic.`}
              style={{ alignItems: 'center' }}
            >
              <Picture r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="- -" label="elastic axis: through the centroid" />
              <LegendItem color={c.warning} mark="···" label="plastic axis: half the area each side" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="pm-axes">{`1. Area ${fm(r.area)} mm². ${same ? `Both axes are ${fm(r.elasticAxis)} mm above the bottom.` : `The centroid is ${fm(r.elasticAxis)} mm above the bottom, and the axis that halves the area is ${fm(r.plasticAxis)} mm above it.`}`}</T>
            <T variant="small" testID="pm-z">{`2. Elastic modulus Z = I ÷ y = ${fm(r.inertia)} ÷ ${fm(r.yMax)} = ${fm(r.z)} mm³.`}</T>
            <T variant="small" testID="pm-s">
              {r.input.shape === 'rect'
                ? `3. Plastic modulus S = bd² ÷ 4 = ${fm(d0)} × ${fm(d1)}² ÷ 4 = ${fm(r.s)} mm³.`
                : r.input.shape === 'round'
                  ? `3. Plastic modulus S = (D³ − d³) ÷ 6 = ${fm(r.s)} mm³.`
                  : `3. Plastic modulus S = area × distance from the plastic axis, added for all parts = ${fm(r.s)} mm³.`}
            </T>
            <T variant="small" testID="pm-m">{`4. First yield at fy × Z = ${fm(r.yieldMoment)} kN·m. Plastic moment fy × S = ${fm(r.plasticMoment)} kN·m.`}</T>
            <T variant="small" testID="pm-reserve">{`5. Shape factor S ÷ Z = ${fm(r.shapeFactor)}, so the section carries ${fm((r.shapeFactor - 1) * 100)}% more after it first yields.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'My = fy × Z     Mp = fy × S\nshape factor = S ÷ Z'}
            </T>
            <T variant="small">{'Rectangle 1.5, solid round bar 1.70, thin tube about 1.27, I-section about 1.12 to 1.15. An I-section has little in reserve because most of its steel is already far from the axis.'}</T>
            <T variant="small">{'When the whole section has yielded, the pushes and pulls must balance, so half the area lies on each side of the axis. In a T-section that is not the centroid.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: steel that yields at one stress and does not harden, the same in tension and compression, with no buckling, shear or axial force. Rolled sections have rounded corners that are left out here. Some codes write Ze and Zp instead of Z and S.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="plasticmom" />
      </Stack>
    </Screen>
  );
}
