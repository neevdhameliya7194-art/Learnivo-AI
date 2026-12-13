import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { inductionCurve, parseInduction, sig4, solveInduction, type InductionResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; poles: string; hz: string; e2: string; r2: string; x2: string; rpm: string }[] = [
  { label: 'Running at 960 rpm', poles: '6', hz: '50', e2: '60', r2: '0.1', x2: '0.5', rpm: '960' },
  { label: 'At maximum torque', poles: '4', hz: '50', e2: '100', r2: '0.024', x2: '0.6', rpm: '1440' },
  { label: 'High rotor resistance', poles: '4', hz: '50', e2: '100', r2: '0.6', x2: '0.5', rpm: '1200' },
];

const LEFT = 44;
const TOP = 12;
const RIGHT = 14;
const BOTTOM = 34;

/** Torque against speed from standstill to Ns, with the operating, maximum-torque and starting points. */
function TorqueCurve({ r, width }: { r: InductionResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const h = 220;
  const iw = w - LEFT - RIGHT;
  const ih = h - TOP - BOTTOM;
  const curve = inductionCurve(r);
  const top = r.maxTorque * 1.1;
  const px = (rpm: number) => LEFT + (rpm / r.ns) * iw;
  const py = (t: number) => TOP + ih - (t / top) * ih;
  return (
    <Svg width={w} height={h}>
      <Rect x={LEFT} y={TOP} width={iw} height={ih} fill="none" stroke={c.text} strokeOpacity={0.25} />
      <Line x1={LEFT} y1={py(r.maxTorque)} x2={LEFT + iw} y2={py(r.maxTorque)} stroke={c.secondary} strokeOpacity={0.6} strokeDasharray="4 4" />
      <Polyline points={curve.map((p) => `${px(p.rpm)},${py(p.torque)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <G>
        <Circle cx={px(0)} cy={py(r.startTorque)} r={5} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={2} />
        {r.slipMax <= 1 ? <Rect x={px(r.rpmMax) - 5} y={py(r.maxTorque) - 5} width={10} height={10} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={2} /> : null}
        <Line x1={px(r.input.rpm)} y1={TOP} x2={px(r.input.rpm)} y2={TOP + ih} stroke={c.danger} strokeOpacity={0.5} strokeDasharray="3 3" />
        <Circle cx={px(r.input.rpm)} cy={py(r.torque)} r={6} fill={c.danger} fillOpacity={0.35} stroke={c.danger} strokeWidth={2} />
      </G>
      <SvgText x={LEFT} y={TOP + ih + 14} fontSize={10} textAnchor="start" fill={c.text}>
        0
      </SvgText>
      <SvgText x={LEFT + iw} y={TOP + ih + 14} fontSize={10} textAnchor="end" fill={c.text}>
        {`Ns ${sig4(r.ns)}`}
      </SvgText>
      <SvgText x={LEFT + iw / 2} y={h - 6} fontSize={10} textAnchor="middle" fill={c.text}>
        speed (rpm) — slip falls from 1 to 0
      </SvgText>
      <SvgText x={LEFT - 4} y={py(r.maxTorque) + 4} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(r.maxTorque)}
      </SvgText>
      <SvgText x={LEFT - 4} y={TOP + ih} fontSize={10} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <SvgText x={12} y={TOP + ih / 2} fontSize={10} textAnchor="middle" fill={c.text} rotation={-90} originX={12} originY={TOP + ih / 2}>
        torque (N·m)
      </SvgText>
    </Svg>
  );
}

export default function InductionLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [poles, setPoles] = useState(e0.poles);
  const [hz, setHz] = useState(e0.hz);
  const [e2, setE2] = useState(e0.e2);
  const [r2, setR2] = useState(e0.r2);
  const [x2, setX2] = useState(e0.x2);
  const [rpm, setRpm] = useState(e0.rpm);
  const [width, setWidth] = useState(320);
  const parsed = parseInduction(poles, hz, e2, r2, x2, rpm);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InductionResult>(() => solveInduction(parseInduction(e0.poles, e0.hz, e0.e2, e0.r2, e0.x2, e0.rpm).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInduction(parsed.values));
  const r = last;

  return (
    <Screen title="Induction motor" subtitle="Slip, rotor frequency and current, and the torque–speed curve of a three-phase induction motor with its maximum and starting torque." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={poles === e.poles && hz === e.hz && e2 === e.e2 && r2 === e.r2 && x2 === e.x2 && rpm === e.rpm}
                  onPress={() => {
                    setPoles(e.poles);
                    setHz(e.hz);
                    setE2(e.e2);
                    setR2(e.r2);
                    setX2(e.x2);
                    setRpm(e.rpm);
                  }}
                  testID={`im-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Poles P" value={poles} onChangeText={setPoles} keyboardType="number-pad" testID="im-poles" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Supply f (Hz)" value={hz} onChangeText={setHz} keyboardType="decimal-pad" testID="im-hz" />
              </View>
            </Row>
            <Input label="Rotor EMF per phase at standstill, E2 (V)" value={e2} onChangeText={setE2} keyboardType="decimal-pad" testID="im-e2" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="R2 per phase (Ω)" value={r2} onChangeText={setR2} keyboardType="decimal-pad" testID="im-r2" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="X2 at standstill (Ω)" value={x2} onChangeText={setX2} keyboardType="decimal-pad" testID="im-x2" />
              </View>
            </Row>
            <Input label="Rotor speed N (rpm)" value={rpm} onChangeText={setRpm} keyboardType="decimal-pad" testID="im-rpm" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="im-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="im-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Torque–speed curve</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Torque against speed. Starting torque ${sig4(r.startTorque)} newton metres, maximum ${sig4(r.maxTorque)} at ${sig4(r.rpmMax)} rpm, ${sig4(r.torque)} at the running speed ${sig4(r.input.rpm)} rpm, falling to zero at ${sig4(r.ns)} rpm.`}
            >
              <TorqueCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="─" label="Torque" />
              <LegendItem color={c.danger} mark="●" label="Running point" />
              <LegendItem color={c.secondary} mark="■" label="Maximum torque" />
              <LegendItem color={c.secondary} mark="●" label="Starting torque" />
            </Row>
            <MonoTable
              label="Quantities per machine"
              header={['Quantity', 'Value']}
              rows={[
                ['Ns = 120f/P', `${sig4(r.ns)} rpm`],
                ['slip s', sig4(r.slip)],
                ['rotor frequency sf', `${sig4(r.rotorHz)} Hz`],
                ['I2 = sE2/√(R2² + (sX2)²)', `${sig4(r.i2)} A`],
                ['torque T', `${sig4(r.torque)} N·m`],
                ['starting torque (s = 1)', `${sig4(r.startTorque)} N·m`],
                ['starting current', `${sig4(r.startCurrent)} A`],
                ['s_m = R2/X2', sig4(r.slipMax)],
                ['T_max = 3E2²/(2ωs X2)', `${sig4(r.maxTorque)} N·m`],
              ]}
              testID="im-table"
            />
            <T variant="small" testID="im-power">
              {`Power flow: rotor input (air gap) ${sig4(r.airGap)} W = rotor copper loss ${sig4(r.copperLoss)} W (s × input) + mechanical power ${sig4(r.mech)} W ((1 − s) × input).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The stator field turns at Ns = 120f/P. The rotor always lags it by the slip s = (Ns − N)/Ns; with no slip nothing cuts the rotor bars and there is no torque.'}</T>
            <T variant="small">{'The maximum torque does not depend on R2, but the slip where it happens does (s_m = R2/X2). Adding rotor resistance moves the peak towards standstill and raises the starting torque; at R2 = X2 the motor starts with its maximum torque.'}</T>
            <T variant="small">{'Near Ns the torque is almost proportional to slip (the stable running region); past the peak, more load slows the motor further until it stalls.'}</T>
            <T variant="caption" tone="faint">
              {'Stator resistance, leakage reactance and the magnetising branch are neglected, so T_max and the starting current are higher than a full equivalent circuit would give. Friction and windage are not subtracted from the mechanical power.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="induction" />
      </Stack>
    </Screen>
  );
}
