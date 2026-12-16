import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseCpump, showCpump, solveCpump, type CpumpResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; rpm: string; d2: string; d1: string; b2: string; phi: string; q: string; hm: string; eta0: string };
const EXAMPLES: Ex[] = [
  { label: 'Backward vanes 30°', rpm: '1450', d2: '400', d1: '200', b2: '20', phi: '30', q: '30', hm: '60', eta0: '65' },
  { label: 'Radial vanes', rpm: '1450', d2: '300', d1: '150', b2: '20', phi: '90', q: '25', hm: '40', eta0: '70' },
  { label: 'Large slow pump, small eye', rpm: '960', d2: '600', d1: '150', b2: '40', phi: '25', q: '150', hm: '40', eta0: '45' },
];

/** An arrow from (x1, y1) to (x2, y2) with a small head. */
function arrow(x1: number, y1: number, x2: number, y2: number) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  return `M${x1},${y1} L${x2},${y2} M${x2},${y2} L${x2 - 8 * Math.cos(a - 0.4)},${y2 - 8 * Math.sin(a - 0.4)} M${x2},${y2} L${x2 - 8 * Math.cos(a + 0.4)},${y2 - 8 * Math.sin(a + 0.4)}`;
}

/** The outlet velocity triangle (vertical scale stretched when the flow velocity is small) and the three heads as bars. */
function Triangle({ r, width }: { r: CpumpResult; width: number }) {
  const { c } = useTheme();
  const h = 300;
  const x0 = 20;
  const base = 120;
  const longest = Math.max(r.u2, r.vw2);
  const k = (width - 50) / longest;
  // Stretch the height so the triangle can be read; the stretch is stated under the drawing.
  const stretch = Math.max(1, Math.min(20, (0.3 * longest) / r.vf2));
  const ky = Math.min(k * stretch, 80 / r.vf2);
  const shown = ky / k;
  const P = (x: number, y: number): [number, number] => [x0 + x * k, base - y * ky];
  const [ox, oy] = P(0, 0);
  const [ux, uy] = P(r.u2, 0);
  const [vx, vy] = P(r.vw2, r.vf2);
  // Head bars.
  const barTop = 182;
  const barH = 100;
  const heads = [
    { label: 'Euler', value: r.euler, color: c.accent },
    { label: 'Hm', value: r.input.hm, color: c.secondary },
    { label: 'Centrifugal', value: r.centrifugalHead, color: c.warning },
  ];
  const hmax = Math.max(...heads.map((x) => x.value));
  const bw = Math.min(70, (width - 40) / 3 - 20);
  return (
    <Svg width={width} height={h}>
      <Line x1={vx} y1={vy} x2={vx} y2={oy} stroke={c.text} strokeWidth={0.8} strokeDasharray="3 3" />
      <Path d={arrow(ox, oy, ux, uy)} stroke={c.text} strokeWidth={2} fill="none" />
      <Path d={arrow(ox, oy, vx, vy)} stroke={c.accent} strokeWidth={2.5} fill="none" />
      <Path d={arrow(ux, uy, vx, vy)} stroke={c.secondary} strokeWidth={2} fill="none" strokeDasharray="6 3" />
      <SvgText x={(ox + ux) / 2} y={oy + 15} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`u2 = ${showCpump(r.u2)} m/s`}
      </SvgText>
      <SvgText x={Math.min(vx, width - 70) / 2 + 10} y={(oy + vy) / 2 - 8} fontSize={10} fontWeight="700" fill={c.text}>
        {`V2 = ${showCpump(r.v2)}`}
      </SvgText>
      <SvgText x={Math.min(vx + 4, width - 4)} y={vy - 6} fontSize={10} fontWeight="700" textAnchor={vx > width - 80 ? 'end' : 'start'} fill={c.text}>
        {`Vr2 = ${showCpump(r.vr2)}, Vf2 = ${showCpump(r.vf2)}`}
      </SvgText>
      <SvgText x={x0} y={oy + 30} fontSize={10} fill={c.text}>
        {shown > 1.05 ? `Vw2 = ${showCpump(r.vw2)} m/s · heights drawn ×${showCpump(shown)}` : `Vw2 = ${showCpump(r.vw2)} m/s`}
      </SvgText>
      {heads.map((b, i) => {
        const bx = 20 + i * ((width - 40) / 3) + ((width - 40) / 3 - bw) / 2;
        const bh = (b.value / hmax) * barH;
        return (
          <G key={b.label}>
            <Rect x={bx} y={barTop + barH - bh} width={bw} height={bh} fill={b.color} fillOpacity={0.3} stroke={b.color} strokeWidth={1.5} />
            <SvgText x={bx + bw / 2} y={barTop + barH - bh - 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`${showCpump(b.value)} m`}
            </SvgText>
            <SvgText x={bx + bw / 2} y={barTop + barH + 14} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {b.label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function CpumpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parse = (x: Ex) => parseCpump(x.rpm, x.d2, x.d1, x.b2, x.phi, x.q, x.hm, x.eta0);
  const parsed = parse(v);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CpumpResult>(() => solveCpump(parse(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCpump(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Centrifugal pump" subtitle="From the impeller size, speed and outlet vane angle: the outlet velocity triangle, Euler head, efficiencies, power, the least starting speed and the specific speed." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`cp-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Speed N (rpm)', 'rpm', 'cp-rpm')}
              {field('Outer diameter D2 (mm)', 'd2', 'cp-d2')}
              {field('Inner diameter D1 (mm)', 'd1', 'cp-d1')}
              {field('Outlet width b2 (mm)', 'b2', 'cp-b2')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Outlet vane angle φ (°)', 'phi', 'cp-phi')}
              {field('Discharge Q (L/s)', 'q', 'cp-q')}
              {field('Manometric head Hm (m)', 'hm', 'cp-hm')}
              {field('Overall efficiency (%)', 'eta0', 'cp-eta0')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="cp-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Outlet velocity triangle and heads</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Outlet velocity triangle: blade speed ${showCpump(r.u2)}, absolute velocity ${showCpump(r.v2)}, relative velocity ${showCpump(r.vr2)}, flow velocity ${showCpump(r.vf2)} and whirl velocity ${showCpump(r.vw2)} metres per second. Euler head ${showCpump(r.euler)} metres, manometric head ${showCpump(r.input.hm)} metres, centrifugal head ${showCpump(r.centrifugalHead)} metres.`}
            >
              <Triangle r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="→" label="Blade speed u2" />
              <LegendItem color={c.accent} mark="→" label="Absolute velocity V2" />
              <LegendItem color={c.secondary} mark="⇢" label="Relative velocity Vr2, along the vane" />
              <LegendItem color={c.warning} mark="■" label="Centrifugal head (u2² − u1²)/2g" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'With radial entry the impeller gives the water a head Vw2·u2/g (Euler). Manometric efficiency = Hm ÷ that head; overall efficiency = ρgQHm ÷ shaft power. Backward-curved vanes (φ < 90°) give less whirl than the blade speed but a steadier, more efficient pump.'}</T>
            <T variant="small">{'A pump starts delivering only when the centrifugal head (u2² − u1²)/2g reaches the manometric head. Specific speed Ns = N√Q/Hm^(3/4) picks the impeller type: low for radial flow, higher for mixed and axial flow.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal impeller: vane thickness, slip and leakage are neglected, the flow enters radially, and water has ρ = 1000 kg/m³ with g = 9.81 m/s².'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cpump" />
      </Stack>
    </Screen>
  );
}
