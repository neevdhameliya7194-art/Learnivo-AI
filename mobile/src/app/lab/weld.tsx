import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { fmtWeld, parseWeld, solveWeld, type WeldResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; P: string; s: string; tau: string; a: string; b: string; allow: string };
const EXAMPLES: Ex[] = [
  { label: '100 × 100 × 10 angle', P: '150', s: '6', tau: '80', a: '28.4', b: '71.6', allow: '12.5' },
  { label: 'Flat plate, two welds', P: '60', s: '10', tau: '56', a: '50', b: '50', allow: '12.5' },
  { label: 'Unequal angle, 400 kN', P: '400', s: '12', tau: '100', a: '60', b: '140', allow: '0' },
];

/** Plan view: the angle lies on the plate, welded along both edges; the load pulls along the centroidal axis. */
function Joint({ r, width }: { r: WeldResult; width: number }) {
  const { c } = useTheme();
  const f = fmtWeld;
  const { a, b, P } = r.input;
  const h = 230;
  const x0 = Math.max(150, width * 0.62);
  const kx = (x0 - 40) / Math.max(r.laLaid, r.lbLaid);
  const ky = 120 / (a + b);
  const top = 55;
  const bot = top + (a + b) * ky;
  const yc = top + a * ky;
  const left = x0 - Math.max(r.laLaid, r.lbLaid) * kx - 8;
  const right = width - 34;
  return (
    <Svg width={width} height={h}>
      <G>
        <Rect x={8} y={18} width={x0 - 8} height={h - 36} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={1.5} />
        <SvgText x={14} y={34} fontSize={11} fill={c.text}>
          Plate
        </SvgText>
        <Rect x={left} y={top} width={right - left} height={bot - top} fill={c.textFaint} fillOpacity={0.2} stroke={c.textFaint} strokeWidth={1.5} />
        <SvgText x={right - 4} y={top + 14} fontSize={11} fill={c.text} textAnchor="end">
          Angle
        </SvgText>
        <Line x1={x0 - r.laLaid * kx} y1={top - 3} x2={x0} y2={top - 3} stroke={c.accent} strokeWidth={6} />
        <SvgText x={x0 - (r.laLaid * kx) / 2} y={top - 11} fontSize={11} fill={c.text} textAnchor="middle">
          {`A: ${f(r.laLaid)} mm`}
        </SvgText>
        <Line x1={x0 - r.lbLaid * kx} y1={bot + 3} x2={x0} y2={bot + 3} stroke={c.accent} strokeWidth={6} />
        <SvgText x={x0 - (r.lbLaid * kx) / 2} y={bot + 19} fontSize={11} fill={c.text} textAnchor="middle">
          {`B: ${f(r.lbLaid)} mm`}
        </SvgText>
        <Line x1={left} y1={yc} x2={width - 12} y2={yc} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
        <Polygon points={`${width - 4},${yc} ${width - 14},${yc - 5} ${width - 14},${yc + 5}`} fill={c.warning} />
        <SvgText x={width - 6} y={yc - 8} fontSize={11} fill={c.text} textAnchor="end">
          {`P = ${f(P)} kN`}
        </SvgText>
        <Line x1={x0 + 14} y1={top} x2={x0 + 14} y2={yc} stroke={c.text} strokeWidth={1} />
        <SvgText x={x0 + 18} y={(top + yc) / 2 + 4} fontSize={11} fill={c.text}>
          {`a = ${f(a)}`}
        </SvgText>
        <Line x1={x0 + 14} y1={yc} x2={x0 + 14} y2={bot} stroke={c.text} strokeWidth={1} />
        <SvgText x={x0 + 18} y={(yc + bot) / 2 + 4} fontSize={11} fill={c.text}>
          {`b = ${f(b)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function WeldLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseWeld(v.P, v.s, v.tau, v.a, v.b, v.allow);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WeldResult>(() => solveWeld(parseWeld(e0.P, e0.s, e0.tau, e0.a, e0.b, e0.allow).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWeld(parsed.values));
  const r = last;
  const f = fmtWeld;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Fillet welded joints" subtitle="Size a fillet weld from its throat, and share the length between the two edges of an angle so there is no moment about its centroid." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`wd-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Load P (kN)', 'P', 'wd-p')}
              {field('Weld size s (mm)', 's', 'wd-s')}
              {field('Shear τ (N/mm²)', 'tau', 'wd-tau')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Weld A to centroid a (mm)', 'a', 'wd-a')}
              {field('Weld B to centroid b (mm)', 'b', 'wd-b')}
              {field('Crater allowance (mm)', 'allow', 'wd-allow')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="wd-line">
                  {`${i + 1}. ${line}`}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The joint from above</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`An angle on a plate pulled by ${f(r.input.P)} kilonewtons along its centroidal axis. Weld A, ${f(r.input.a)} millimetres from the axis, is ${f(r.laLaid)} millimetres long; weld B, ${f(r.input.b)} millimetres from the axis, is ${f(r.lbLaid)} millimetres long.`}
            >
              <Joint r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Fillet weld, length to lay" />
              <LegendItem color={c.warning} mark="╌" label="Centroidal axis and load" />
              <LegendItem color={c.secondary} mark="■" label="Plate" />
            </Row>
            <T variant="caption" tone="faint">
              Lengths along the welds and distances across the angle use different scales.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A fillet weld fails by shear on its throat, the smallest section at 45°: t = s cos 45° = 0.707 s. A weld of length l carries P = 0.707 s l τ; two parallel welds carry 1.414 s l τ.'}</T>
            <T variant="small">{'For an angle loaded through its centroid, share the length so the weld forces have no moment about the centroidal axis: la × a = lb × b. The weld nearer the axis (at the back of the angle) is the longer one.'}</T>
            <T variant="small">{'Add about 12.5 mm to each weld for the craters at its start and end, which do not carry full load.'}</T>
            <T variant="caption" tone="faint">
              {'This treats every weld as a parallel fillet in pure shear with a uniform stress along it. Transverse (end) fillets, eccentric loads that twist the joint, fatigue and the code factors of IS 816 or IS 800 are not included.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="weld" />
      </Stack>
    </Screen>
  );
}
