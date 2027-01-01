import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { ocFmt as f, parseOpenChannel, solveOpenChannel, type ChannelMode, type ChannelShape, type OpenChannelResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SHAPES: { id: ChannelShape; label: string }[] = [
  { id: 'rect', label: 'Rectangle' },
  { id: 'trap', label: 'Trapezoid' },
  { id: 'tri', label: 'Triangle' },
];

const EXAMPLES = [
  { label: 'Concrete rectangle', shape: 'rect', mode: 'flow', b: '4', z: '', yq: '1.5', n: '0.013', s: '1/1000' },
  { label: 'Earth canal (trapezoid)', shape: 'trap', mode: 'flow', b: '5', z: '2', yq: '1.8', n: '0.025', s: '0.0004' },
  { label: 'Road gutter (triangle)', shape: 'tri', mode: 'flow', b: '', z: '1.5', yq: '0.4', n: '0.016', s: '0.002' },
  { label: 'Normal depth for 20 m³/s', shape: 'trap', mode: 'depth', b: '6', z: '1.5', yq: '20', n: '0.02', s: '1 in 2000' },
  { label: 'Steep chute', shape: 'rect', mode: 'depth', b: '2', z: '', yq: '3', n: '0.012', s: '0.05' },
] as const;

/** Cross-section: banks, water up to the normal depth, the critical depth dashed. */
function Section({ r, width }: { r: OpenChannelResult; width: number }) {
  const { c } = useTheme();
  const { b, z } = r.input;
  const y = r.section.y;
  const D = Math.max(y, r.critical) * 1.3;
  const topW = b + 2 * z * D;
  const w = Math.max(260, Math.min(width, 480));
  const h = 190;
  const pad = 34;
  const scale = Math.min((w - 2 * pad) / Math.max(topW, 0.01), (h - 50) / D);
  const cx = w / 2;
  const base = h - 26;
  const X = (u: number) => cx + u * scale;
  const Y = (v: number) => base - v * scale;
  const half = (d: number) => b / 2 + z * d;
  const bank = `${X(-half(D))},${Y(D)} ${X(-b / 2)},${Y(0)} ${X(b / 2)},${Y(0)} ${X(half(D))},${Y(D)}`;
  const water = `${X(-half(y))},${Y(y)} ${X(-b / 2)},${Y(0)} ${X(b / 2)},${Y(0)} ${X(half(y))},${Y(y)}`;
  const yc = r.critical;
  return (
    <Svg width={w} height={h} accessibilityLabel={`Channel cross-section: bottom width ${f(b)} m, side slope ${f(z)} to 1, water ${f(y)} m deep with top width ${f(r.section.top)} m; critical depth ${f(yc)} m.`}>
      <G>
        <Polygon points={water} fill={c.secondary} fillOpacity={0.3} stroke="none" />
        <Polyline points={bank} fill="none" stroke={c.text} strokeWidth={2.5} />
        <Line x1={X(-half(y))} y1={Y(y)} x2={X(half(y))} y2={Y(y)} stroke={c.secondary} strokeWidth={2} />
        {yc <= D ? <Line x1={X(-half(yc))} y1={Y(yc)} x2={X(half(yc))} y2={Y(yc)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="6 4" /> : null}
        <Line x1={X(half(D)) + 12} y1={Y(0)} x2={X(half(D)) + 12} y2={Y(y)} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={X(half(D)) + 16} y={(Y(0) + Y(y)) / 2 + 4} fontSize={11} fill={c.text}>
          {`y ${f(y)}`}
        </SvgText>
        <SvgText x={cx} y={Y(y) - 6} fontSize={11} fill={c.text} textAnchor="middle">
          {`T = ${f(r.section.top)} m`}
        </SvgText>
        {b > 0 ? (
          <SvgText x={cx} y={base + 16} fontSize={11} fill={c.text} textAnchor="middle">
            {`b = ${f(b)} m`}
          </SvgText>
        ) : null}
        {z > 0 ? (
          <SvgText x={X(-half(D / 2)) - 8} y={Y(D / 2)} fontSize={11} fill={c.text} textAnchor="end">
            {`${f(z)} : 1`}
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

const solve = (shape: ChannelShape, mode: ChannelMode, b: string, z: string, yq: string, n: string, s: string) => {
  const v = parseOpenChannel(shape, mode, b, z, yq, n, s);
  return v.values ? { r: solveOpenChannel(v.values) } : { error: v.error };
};

export default function OpenChannelLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0];
  const [shape, setShape] = useState<ChannelShape>(e0.shape);
  const [mode, setMode] = useState<ChannelMode>(e0.mode);
  const [b, setB] = useState<string>(e0.b);
  const [z, setZ] = useState<string>(e0.z);
  const [yq, setYq] = useState<string>(e0.yq);
  const [n, setN] = useState<string>(e0.n);
  const [s, setS] = useState<string>(e0.s);
  const [width, setWidth] = useState(320);
  const now = solve(shape, mode, b, z, yq, n, s);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OpenChannelResult>(() => solve(e0.shape, e0.mode, e0.b, e0.z, e0.yq, e0.n, e0.s).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const sec = r.section;
  const gain = (r.best.discharge / sec.discharge - 1) * 100;

  return (
    <Screen title="Open channel flow (Manning)" subtitle="Uniform flow in a canal, drain or gutter: area, wetted perimeter and hydraulic radius, Manning's and Chézy's formulas, the normal depth for a given flow, the Froude number and critical depth, and the most economical section." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={shape === e.shape && mode === e.mode && b === e.b && z === e.z && yq === e.yq && n === e.n && s === e.s}
                  onPress={() => {
                    setShape(e.shape);
                    setMode(e.mode);
                    setB(e.b);
                    setZ(e.z);
                    setYq(e.yq);
                    setN(e.n);
                    setS(e.s);
                  }}
                  testID={`oc-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Shape</T>
            <Row wrap gap={space.xs}>
              {SHAPES.map((x) => (
                <Chip key={x.id} label={x.label} selected={shape === x.id} onPress={() => setShape(x.id)} testID={`oc-shape-${x.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">Find</T>
            <Row wrap gap={space.xs}>
              <Chip label="Discharge from depth" selected={mode === 'flow'} onPress={() => setMode('flow')} testID="oc-mode-flow" />
              <Chip label="Normal depth from discharge" selected={mode === 'depth'} onPress={() => setMode('depth')} testID="oc-mode-depth" />
            </Row>
            {shape !== 'tri' ? <Input label="Bottom width b (m)" value={b} onChangeText={setB} keyboardType="decimal-pad" testID="oc-b" /> : null}
            {shape !== 'rect' ? <Input label="Side slope z (horizontal per 1 vertical)" value={z} onChangeText={setZ} keyboardType="decimal-pad" testID="oc-z" /> : null}
            <Input label={mode === 'flow' ? 'Depth of flow y (m)' : 'Discharge Q (m³/s)'} value={yq} onChangeText={setYq} keyboardType="decimal-pad" testID="oc-yq" />
            <Input label="Manning's n" value={n} onChangeText={setN} keyboardType="decimal-pad" testID="oc-n" />
            <Input label="Bed slope S (0.0005, 1/2000 or 1 in 2000)" value={s} onChangeText={setS} autoCorrect={false} autoCapitalize="none" testID="oc-s" />
            {now.error ? (
              <T variant="small" tone="danger" testID="oc-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="oc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="oc-geometry">
              {`A = ${f(sec.area)} m², P = ${f(sec.perimeter)} m, R = A/P = ${f(sec.radius)} m, top width T = ${f(sec.top)} m.`}
            </T>
            <T variant="small" testID="oc-chezy">
              {`Chézy's C = R^(1/6)/n = ${f(r.chezy)} m^½/s, so V = C√(RS) = ${f(sec.velocity)} m/s, the same as Manning.`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Section r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="≈" label="Water at normal depth" />
              <LegendItem color={c.warning} mark="- -" label="Critical depth" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Most economical section</T>
            <T variant="small" testID="oc-best">
              {`With the same area ${f(sec.area)} m², the best ${r.input.shape === 'tri' ? 'triangle has side slope 1 : 1 (a 90° V)' : r.input.shape === 'rect' ? 'rectangle is twice as wide as it is deep' : `trapezoid with side slope ${f(r.best.z)} : 1 has sloping sides as long as half the top width`}: y = ${f(r.best.y)} m${r.input.shape === 'tri' ? '' : `, b = ${f(r.best.b)} m`}, R = y/2 = ${f(r.best.radius)} m, carrying Q = ${f(r.best.discharge)} m³/s (${gain < 0.05 ? 'this channel is already the best shape' : `${f(gain)}% more`}).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Uniform flow: the water surface is parallel to the bed, so gravity along the slope balances friction on the wetted perimeter. Manning: V = (1/n)·R^(2/3)·S^(1/2). Chézy: V = C√(RS), with C = R^(1/6)/n linking the two.'}</T>
            <T variant="small">{'For a given area, the section with the least wetted perimeter has the largest R and so carries the most flow: R = y/2 for the best rectangle (b = 2y), trapezoid and triangle.'}</T>
            <T variant="small">{'Fr = V/√(g·A/T). Normal depth above the critical depth means a mild slope and calm (subcritical) flow; below it, a steep slope and fast (supercritical) flow.'}</T>
            <T variant="caption" tone="faint">
              {'SI units with g = 9.81 m/s². Manning’s n is an empirical constant for fully rough turbulent flow; real canals also need freeboard and limits on velocity to stop scouring or silting, which are not checked here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="openchannel" />
      </Stack>
    </Screen>
  );
}
