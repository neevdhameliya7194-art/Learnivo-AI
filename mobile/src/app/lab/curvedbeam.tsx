import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtHook, HOOK_EXAMPLES, hookStress, parseHook, solveHook, type HookResult, type HookShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { shape: HookShape; ri: string; h: string; bi: string; bo: string; load: string };
const SHAPES: { id: HookShape; label: string }[] = [
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'trapezium', label: 'Trapezium' },
  { id: 'circle', label: 'Round bar' },
];

/** The section above (inside of the bend at the left) and the stress across it below. */
function Section({ r, width }: { r: HookResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const { shape, ri, h, bi, bo } = r.input;
  const [L, right] = [22, w - 22];
  const X = (rad: number) => L + ((rad - ri) / h) * (right - L);
  const scale = Math.min((right - L) / h, 90 / Math.max(bi, bo));
  const mid = 64;
  const half = (b: number) => (b * scale) / 2;
  const top = Math.max(r.inner, r.innerStraight, 0);
  const low = Math.min(r.outer, r.outerStraight, 0);
  const [y0, y1] = [146, 266];
  const Y = (s: number) => y0 + ((top - s) / (top - low)) * (y1 - y0);
  const pts = Array.from({ length: 61 }, (_, i) => ri + (i / 60) * h);
  const curve = pts.map((p) => `${X(p).toFixed(1)},${Y(hookStress(r, p)).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={290}>
      <G>
        {shape === 'circle' ? (
          // Drawn as an oval, because the depth is stretched to the width of the picture.
          <Path d={`M${L},${mid} A${(right - L) / 2},45 0 1 1 ${right},${mid} A${(right - L) / 2},45 0 1 1 ${L},${mid} z`} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} strokeWidth={2} />
        ) : (
          <Path d={`M${L},${mid - half(bi)} L${right},${mid - half(bo)} V${mid + half(bo)} L${L},${mid + half(bi)} z`} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} strokeWidth={2} />
        )}
        <Line x1={X(r.R)} x2={X(r.R)} y1={14} y2={y1} stroke={c.textMuted} strokeWidth={1.6} strokeDasharray="5 4" />
        <Line x1={X(r.rn)} x2={X(r.rn)} y1={14} y2={y1} stroke={c.warning} strokeWidth={2} />
        <Line x1={L} x2={right} y1={Y(0)} y2={Y(0)} stroke={c.text} strokeWidth={1.2} />
        <Line x1={L} x2={right} y1={Y(r.innerStraight)} y2={Y(r.outerStraight)} stroke={c.textMuted} strokeWidth={2} strokeDasharray="6 4" />
        <Polyline points={curve} fill="none" stroke={c.accent} strokeWidth={2.6} />
        <Circle cx={L} cy={Y(r.inner)} r={5} fill={c.accent} />
        <Circle cx={right} cy={Y(r.outer)} r={5} fill={c.accent} />
        <SvgText x={L + 10} y={Y(r.inner) + 4} fontSize={12} fontWeight="700" fill={c.text}>
          {`${fmtHook(r.inner)} MPa`}
        </SvgText>
        <SvgText x={right} y={Y(0) - 9} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
          {`${fmtHook(r.outer)} MPa`}
        </SvgText>
        <SvgText x={4} y={284} fontSize={12} fill={c.text}>
          inside of the bend
        </SvgText>
        <SvgText x={w - 4} y={284} fontSize={12} textAnchor="end" fill={c.text}>
          outside
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ shape: e.shape, ri: e.ri, h: e.h, bi: e.bi, bo: e.bo, load: e.load });
const START = pickFields(HOOK_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseHook(f.shape, f.ri, f.h, f.bi, f.bo, f.load);
  return v.values ? { r: solveHook(v.values) } : { error: v.error };
};

export default function CurvedBeamLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HookResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const m = fmtHook;
  const { shape, ri, h, bi, bo, load } = r.input;
  const inputs: { key: 'ri' | 'h' | 'bi' | 'bo' | 'load'; label: string }[] = [
    { key: 'ri', label: 'Inner radius, mm' },
    { key: 'h', label: f.shape === 'circle' ? 'Diameter, mm' : 'Depth, mm' },
    ...(f.shape === 'circle' ? [] : [{ key: 'bi' as const, label: f.shape === 'rectangle' ? 'Width, mm' : 'Inner width, mm' }]),
    ...(f.shape === 'trapezium' ? [{ key: 'bo' as const, label: 'Outer width, mm' }] : []),
    { key: 'load', label: 'Load, kN' },
  ];
  const axis =
    shape === 'circle'
      ? `(√${m(r.ro)} + √${m(ri)})² ÷ 4`
      : shape === 'rectangle'
        ? `h ÷ ln(ro ÷ ri) = ${m(h)} ÷ ln(${m(r.ro)} ÷ ${m(ri)})`
        : `A ÷ [((bi·ro − bo·ri) ÷ h) × ln(ro ÷ ri) − (bi − bo)] = ${m(r.area)} ÷ [${m((bi * r.ro - bo * ri) / h)} × ${m(Math.log(r.ro / ri))} − ${m(bi - bo)}]`;

  return (
    <Screen title="Curved beams: crane hook" subtitle="In a bent bar the stress is not a straight line. It piles up on the inside, where hooks crack." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {HOOK_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`cb-example-${i}`} />
              ))}
            </Row>
            <T variant="small">Section</T>
            <Row wrap gap={space.xs}>
              {SHAPES.map((x) => (
                <Chip key={x.id} label={x.label} selected={f.shape === x.id} onPress={() => setF({ ...f, shape: x.id })} testID={`cb-shape-${x.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {inputs.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" testID={`cb-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="cb-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Stress across the section, from ${m(r.inner)} MPa at the inside to ${m(r.outer)} MPa at the outside. The neutral axis is ${m(r.e)} mm nearer the inside than the centroid.`}
              style={{ alignItems: 'center' }}
            >
              <Section r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="□" label="section (depth stretched to fit)" />
              <LegendItem color={c.accent} mark="—" label="real stress" />
              <LegendItem color={c.textMuted} mark="- -" label="straight-beam formula, and the centroid" />
              <LegendItem color={c.warning} mark="|" label="neutral axis of bending" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="cb-area">{`1. Area A = ${m(r.area)} mm². The centroid is at R = ${m(r.R)} mm from the centre of the bend.`}</T>
            <T variant="small" testID="cb-axis">{`2. Neutral axis rn = ${axis} = ${m(r.rn)} mm, so e = R − rn = ${m(r.e)} mm.`}</T>
            <T variant="small" testID="cb-moment">{`3. The load line passes through the centre of the bend, so M = P × R = ${m(load)} × ${m(r.R)} ÷ 1000 = ${m(r.moment)} kN·m.`}</T>
            <T variant="small" testID="cb-inner">{`4. Inside: P/A + M(rn − ri) ÷ (A·e·ri) = ${m(r.direct)} + ${m(r.inner - r.direct)} = ${m(r.inner)} MPa.`}</T>
            <T variant="small" testID="cb-outer">{`5. Outside: P/A − M(ro − rn) ÷ (A·e·ro) = ${m(r.direct)} − ${m(r.direct - r.outer)} = ${m(r.outer)} MPa.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'rn = A ÷ ∫dA/r,  e = R − rn\nσ = P/A + M(rn − r) ÷ (A·e·r)'}
            </T>
            <T variant="small">{'Fibres on the inside are shorter, so the same stretch strains them more. The neutral axis moves off the centroid, towards the inside.'}</T>
            <T variant="small">{'That is why crane hooks are wide on the inside and narrow on the outside: the metal goes where the stress is.'}</T>
            <T variant="small">{'When the load passes through the centre of the bend, the pull and the bending cancel exactly at the centroid: the total stress there is zero.'}</T>
            <T variant="small">{'e is a small difference of two large numbers. Keep five or six figures of rn, or e will be wrong.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: Winkler–Bach theory, with plane sections, elastic material and no stress across the depth (radial stress). Minus means compression. The load hangs exactly through the centre of the bend.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="curvedbeam" />
      </Stack>
    </Screen>
  );
}
