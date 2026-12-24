import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { archShow, parseArch, solveArch, type ArchResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Point load at the quarter', span: '20', rise: '4', udl: '0', cover: '20', loads: '100@5', x: '5' },
  { label: 'Uniform load on half the span', span: '30', rise: '6', udl: '20', cover: '15', loads: '', x: '22.5' },
  { label: 'Full uniform load: no bending', span: '24', rise: '6', udl: '15', cover: '24', loads: '', x: '6' },
  { label: 'Deck load and two wheels', span: '40', rise: '8', udl: '10', cover: '40', loads: '80@10, 120@30', x: '10' },
];

/** The arch with its loads, hinges and reactions, and the bending moment along the span underneath. */
function Diagram({ r, width }: { r: ArchResult; width: number }) {
  const { c } = useTheme();
  const { span, rise, udl, cover, loads } = r.input;
  const left = 34;
  const right = width - 34;
  const sx = (right - left) / span;
  const sy = Math.min(sx, 84 / rise);
  const base = 162;
  const px = (x: number) => left + x * sx;
  const py = (y: number) => base - y * sy;
  const archPath = r.curve.map((p, i) => `${i === 0 ? 'M' : 'L'} ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(' ');
  const axis = base + 96;
  const peak = Math.max(r.maxSag.value, r.maxHog.value);
  const ms = peak > 0 ? 34 / peak : 0;
  // Sagging is drawn below the line, on the side that is stretched.
  const momentPath = `M ${px(0).toFixed(1)} ${axis} ${r.curve.map((p) => `L ${px(p.x).toFixed(1)} ${(axis + p.moment * ms).toFixed(1)}`).join(' ')} Z`;
  const s = r.section;
  return (
    <Svg width={width} height={axis + 46}>
      {udl > 0 ? (
        <G>
          <Rect x={px(0)} y={26} width={cover * sx} height={10} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1} />
          <SvgText x={px(0)} y={18} fontSize={11} fontWeight="700" fill={c.text}>
            {`${archShow(udl)} kN/m over ${archShow(cover)} m`}
          </SvgText>
        </G>
      ) : null}
      {loads.map((p, i) => {
        const x = px(p.at);
        const tip = py((4 * rise * p.at * (span - p.at)) / (span * span)) - 3;
        return (
          <G key={i}>
            <Path d={`M ${x} 40 L ${x} ${tip} M ${x - 5} ${tip - 7} L ${x} ${tip} L ${x + 5} ${tip - 7}`} stroke={c.accent} strokeWidth={2} fill="none" />
            <SvgText x={x + 6} y={50 + (i % 2) * 12} fontSize={10} fontWeight="700" fill={c.text}>
              {`${archShow(p.load)} kN`}
            </SvgText>
          </G>
        );
      })}
      <Line x1={left - 14} y1={base} x2={right + 14} y2={base} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 4" />
      <Path d={archPath} stroke={c.text} strokeWidth={3} fill="none" />
      <Line x1={px(s.x)} y1={base} x2={px(s.x)} y2={py(s.y)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3 3" />
      <Circle cx={px(s.x)} cy={py(s.y)} r={5} fill={c.secondary} stroke={c.text} strokeWidth={1} />
      {[0, span / 2, span].map((x, i) => (
        <Circle key={i} cx={px(x)} cy={py(i === 1 ? rise : 0)} r={4.5} fill={c.accent} fillOpacity={0.3} stroke={c.text} strokeWidth={1.5} />
      ))}
      <SvgText x={left - 14} y={base + 16} fontSize={11} fontWeight="700" fill={c.text}>
        {`A  VA = ${archShow(r.va)} kN`}
      </SvgText>
      <SvgText x={right + 14} y={base + 16} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
        {`VB = ${archShow(r.vb)} kN  B`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={base + 32} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`→  H = ${archShow(r.thrust)} kN at each support  ←`}
      </SvgText>
      <SvgText x={left - 14} y={axis - 40} fontSize={11} fill={c.textMuted}>
        Bending moment along the span
      </SvgText>
      <Path d={momentPath} fill={c.accent} fillOpacity={0.2} stroke={c.accent} strokeWidth={1.5} />
      <Line x1={px(0)} y1={axis} x2={px(span)} y2={axis} stroke={c.text} strokeWidth={1.5} />
      <Line x1={px(s.x)} y1={axis - 36} x2={px(s.x)} y2={axis + 36} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3 3" />
    </Svg>
  );
}

export default function ArchLab() {
  const { c } = useTheme();
  const [span, setSpan] = useState(EXAMPLES[0]!.span);
  const [rise, setRise] = useState(EXAMPLES[0]!.rise);
  const [udl, setUdl] = useState(EXAMPLES[0]!.udl);
  const [cover, setCover] = useState(EXAMPLES[0]!.cover);
  const [loads, setLoads] = useState(EXAMPLES[0]!.loads);
  const [x, setX] = useState(EXAMPLES[0]!.x);
  const [width, setWidth] = useState(320);
  const parsed = parseArch(span, rise, udl, cover, loads, x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ArchResult>(() => {
    const e = EXAMPLES[0]!;
    return solveArch(parseArch(e.span, e.rise, e.udl, e.cover, e.loads, e.x).values!);
  });
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveArch(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setSpan(e.span);
    setRise(e.rise);
    setUdl(e.udl);
    setCover(e.cover);
    setLoads(e.loads);
    setX(e.x);
  };

  return (
    <Screen title="Three-hinged arch" subtitle="Reactions, horizontal thrust and bending moment of a parabolic arch" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={span === e.span && rise === e.rise && udl === e.udl && cover === e.cover && loads === e.loads && x === e.x} onPress={() => load(e)} testID={`ar-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Span L (m)" value={span} onChangeText={setSpan} keyboardType="decimal-pad" testID="ar-span" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Rise h of the crown (m)" value={rise} onChangeText={setRise} keyboardType="decimal-pad" testID="ar-rise" />
              </View>
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Uniform load (kN/m), 0 for none" value={udl} onChangeText={setUdl} keyboardType="decimal-pad" testID="ar-udl" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Length it covers from A (m)" value={cover} onChangeText={setCover} keyboardType="decimal-pad" testID="ar-cover" />
              </View>
            </Row>
            <Input label="Point loads as load (kN) @ distance from A (m), separated by commas; may be empty" value={loads} onChangeText={setLoads} testID="ar-loads" />
            <Input label="Section: distance x from A (m)" value={x} onChangeText={setX} keyboardType="decimal-pad" testID="ar-x" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ar-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ar-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The arch and its bending moment</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A parabolic arch of span ${archShow(r.input.span)} metres and rise ${archShow(r.input.rise)} metres with hinges at both supports and the crown. Vertical reactions ${archShow(r.va)} and ${archShow(r.vb)} kilonewtons, horizontal thrust ${archShow(r.thrust)} kilonewtons. Below it, the bending moment along the span, ${archShow(r.section.moment)} kilonewton metres at the chosen section.`}
            >
              <Diagram r={r} width={Math.max(width, 260)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="○" label="Hinge (no bending moment)" />
              <LegendItem color={c.accent} mark="↓" label="Point load" />
              <LegendItem color={c.secondary} mark="▭" label="Uniform load" />
              <LegendItem color={c.secondary} mark="●" label="Chosen section" />
              <LegendItem color={c.accent} mark="▰" label="Bending moment (sagging below the line)" />
            </Row>
            <T variant="caption" tone="muted" testID="ar-peaks">
              {`Beam moment at mid-span ${archShow(r.crownBeamMoment)} kN·m; largest sagging ${archShow(r.maxSag.value)} kN·m, largest hogging ${archShow(r.maxHog.value)} kN·m. The arch is drawn to scale unless it is very tall.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`ar-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'y = 4h·x(L − x)/L²\nH = M₀C / h   (beam moment at mid-span ÷ rise)\nM = M₀ − H·y\nN = H cos θ + V sin θ,  Q = V cos θ − H sin θ'}
            </T>
            <T variant="small">{'An arch pushes sideways on its supports. That horizontal thrust H bends the arch the opposite way to the loads, so the moment left over, M₀ − H·y, is far smaller than in a straight beam, and the material works mostly in compression. The three hinges make the arch statically determinate: two equations for the vertical reactions and "no moment at the crown hinge" for H.'}</T>
            <T variant="small">{'A flatter arch (smaller rise) has a larger thrust. Under a uniform load over the whole span a parabolic arch has no bending moment at all; a load on only half the span gives the worst bending, wL²/64 sagging on the loaded side and hogging on the other.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: a symmetric parabolic arch with supports at the same level and the third hinge at the crown; span 1 to 200 m, rise 0.1 m up to the span; downward loads only, one uniform load starting at the left support (per metre of span, up to 1000 kN/m) and up to 4 point loads of at most 10000 kN. Shear and thrust are taken just to the left of a point load at the section. Self-weight along the curve, temperature, rib shortening, support settlement, circular and two-hinged or fixed arches are not covered. Values are shown to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="arch" />
      </Stack>
    </Screen>
  );
}
