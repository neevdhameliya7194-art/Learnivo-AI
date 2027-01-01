import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { VDW_GASES, VDW_R, parseVdw, showVdw, solveVdw, vdwPressure, vdwSaturation, type VdwGas, type VdwResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; f: { gas: VdwGas; t: string; volume: string; n: string } }[] = [
  { label: 'CO₂ in a bottle', f: { gas: 'co2', t: '320', volume: '0.5', n: '2' } },
  { label: 'Part liquid', f: { gas: 'co2', t: '280', volume: '0.3', n: '2' } },
  { label: 'Hydrogen', f: { gas: 'h2', t: '300', volume: '0.5', n: '5' } },
  { label: 'Thin nitrogen', f: { gas: 'n2', t: '300', volume: '25', n: '1' } },
];
/** The dome does not depend on the gas once everything is divided by its critical value. */
const DOME = Array.from({ length: 24 }, (_, i) => vdwSaturation(0.62 + i * 0.0163));

/** Isotherms on p–v axes: the equation, the ideal gas, the critical isotherm and the liquid–vapour dome. */
function Isotherms({ r, width }: { r: VdwResult; width: number }) {
  const { c } = useTheme();
  const { gas, t } = r.input;
  const crit = r.critical;
  const { b } = VDW_GASES[gas];
  const [left, right, top, base] = [40, width - 8, 12, 226];
  // Volumes on a logarithmic axis, since a gas fills far more room than its liquid.
  const [v0, v1] = [b * 1.12, Math.max(crit.v * 8, r.v * 2)];
  const pTop = Math.max(crit.p * 1.9, r.p * 1.35);
  const X = (v: number) => left + (Math.log(v / v0) / Math.log(v1 / v0)) * (right - left);
  const Y = (p: number) => base - (Math.min(Math.max(p, 0), pTop) / pTop) * (base - top);
  const curve = (f: (v: number) => number) => {
    let d = '';
    let pen = false;
    for (let i = 0; i <= 160; i++) {
      const v = v0 * (v1 / v0) ** (i / 160);
      const p = f(v);
      const seen = p <= pTop && p >= 0;
      if (seen) d += `${pen ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(p).toFixed(1)}`;
      pen = seen;
    }
    return d;
  };
  const dome = [...DOME.map((x) => [x.liquid, x.p] as const), [1, 1] as const, ...[...DOME].reverse().map((x) => [x.vapour, x.p] as const)].filter(([v]) => v * crit.v <= v1);
  const sat = r.saturation;
  const step = Number((pTop / 3).toPrecision(1));
  return (
    <Svg width={width} height={262}>
      {[1, 2, 3].filter((k) => k * step <= pTop).map((k) => (
        <G key={k}>
          <Line x1={left} y1={Y(k * step)} x2={right} y2={Y(k * step)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 5} y={Y(k * step) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {showVdw(k * step)}
          </SvgText>
        </G>
      ))}
      <Path d={dome.map(([v, p], i) => `${i ? 'L' : 'M'}${X(v * crit.v).toFixed(1)} ${Y(p * crit.p).toFixed(1)}`).join('')} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} strokeWidth={1.4} />
      <Path d={curve((v) => vdwPressure(gas, crit.t, v))} fill="none" stroke={c.textMuted} strokeWidth={1.2} strokeDasharray="4 4" />
      <Path d={curve((v) => (VDW_R * t) / v)} fill="none" stroke={c.warning} strokeWidth={1.8} strokeDasharray="7 4" />
      <Path d={curve((v) => (sat && v > sat.liquid && v < sat.vapour ? sat.p : vdwPressure(gas, t, v)))} fill="none" stroke={c.accent} strokeWidth={2.6} />
      {sat ? <Path d={curve((v) => (v > sat.liquid && v < sat.vapour ? vdwPressure(gas, t, v) : -1))} fill="none" stroke={c.accent} strokeWidth={1.4} strokeDasharray="2 4" /> : null}
      <Line x1={left} y1={top} x2={left} y2={base} stroke={c.text} strokeWidth={1.2} />
      <Line x1={left} y1={base} x2={right} y2={base} stroke={c.text} strokeWidth={1.2} />
      <Circle cx={X(crit.v)} cy={Y(crit.p)} r={3.5} fill={c.text} />
      <Circle cx={X(r.v)} cy={Y(r.p)} r={6} fill={c.danger} />
      {[crit.v, v1].map((v, i) => (
        <SvgText key={i} x={i ? right : X(v)} y={base + 15} fontSize={11} textAnchor={i ? 'end' : 'middle'} fill={c.text}>
          {showVdw(Number(v.toPrecision(3)))}
        </SvgText>
      ))}
      <SvgText x={(left + right) / 2} y={base + 31} fontSize={11} textAnchor="middle" fill={c.text}>
        litres per mole (log scale); pressure in bar
      </SvgText>
    </Svg>
  );
}

export default function VanDerWaalsLab() {
  const { c } = useTheme();
  const [f, setF] = useState(EXAMPLES[0]!.f);
  const [width, setWidth] = useState(320);
  const parsed = parseVdw(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VdwResult>(() => solveVdw(parseVdw(EXAMPLES[0]!.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVdw(parsed.values));
  const r = last;

  return (
    <Screen title="Real gases: van der Waals" subtitle="Molecules take up room and pull on each other. How wrong is pV = nRT?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={JSON.stringify(f) === JSON.stringify(x.f)} onPress={() => setF(x.f)} testID={`vw-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Gas</T>
            <Row wrap gap={space.xs}>
              {(Object.keys(VDW_GASES) as VdwGas[]).map((g) => (
                <Chip key={g} label={VDW_GASES[g].name} selected={f.gas === g} onPress={() => setF({ ...f, gas: g })} testID={`vw-gas-${g}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {([['t', 'Temperature (K)'], ['volume', 'Volume (L)'], ['n', 'Amount (mol)']] as const).map(([id, label]) => (
                <View key={id} style={{ flexGrow: 1, flexBasis: 100 }}>
                  <Input label={label} value={f[id]} onChangeText={(v) => setF({ ...f, [id]: v })} keyboardType="decimal-pad" testID={`vw-${id}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {`${VDW_GASES[r.input.gas].name}: a = ${VDW_GASES[r.input.gas].a} L²·bar/mol², b = ${VDW_GASES[r.input.gas].b} L/mol.`}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Pressure against molar volume at ${showVdw(r.input.t)} K. The gas is at ${showVdw(r.v)} litres per mole and ${showVdw(r.p)} bar; an ideal gas would be at ${showVdw(r.ideal)} bar. The critical point is at ${showVdw(r.critical.v)} litres per mole and ${showVdw(r.critical.p)} bar.`}
            >
              <Isotherms r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="●" label="Your gas" />
              <LegendItem color={c.accent} mark="━" label="Van der Waals" />
              <LegendItem color={c.warning} mark="┅" label="Ideal gas" />
              <LegendItem color={c.textMuted} mark="┄" label="Critical temperature" />
              <LegendItem color={c.secondary} mark="∩" label="Liquid and vapour" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="vw-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'(p + a/v²)(v − b) = RT     Z = pv/RT'}
            </T>
            <T variant="small">b is the room the molecules themselves need, and it pushes the pressure up. a is their attraction, and it pulls the pressure down. Attraction usually wins at moderate pressure, so Z is below 1; at very high pressure b wins.</T>
            <T variant="small">Below the critical temperature the equation has a loop. A real gas does not follow it: it condenses at one steady pressure, the level that cuts off equal areas above and below. Above the critical temperature no pressure makes it liquid.</T>
            <T variant="caption" tone="faint">
              A simple model, good for ideas and rough numbers. It gives Z = 0.375 at the critical point for every gas, while real gases have about 0.23 to 0.31, and its condensing pressures can be far from measured ones. Use property tables for design.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vanderwaals" />
      </Stack>
    </Screen>
  );
}
