import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { TRANSMISS_EXAMPLES, fmtTransmiss, transmissRatio, parseTransmiss, solveTransmiss, type TransmissFields, type TransmissResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const H = 210;
const LEFT = 34;
const BASE = H - 34;
const RMAX = 5;
const TMAX = 4;
const px = (r: number) => LEFT + (r / RMAX) * (W - LEFT - 12);
const py = (t: number) => BASE - (Math.min(t, TMAX) / TMAX) * (BASE - 14);
const curve = (zeta: number) => Array.from({ length: 201 }, (_, i) => (i / 200) * RMAX).map((r, i) => `${i ? 'L' : 'M'} ${px(r).toFixed(1)} ${py(transmissRatio(r, zeta)).toFixed(1)}`).join(' ');

/** Transmissibility against frequency ratio, cut off at the top. */
function Plot({ r }: { r: TransmissResult }) {
  const { c } = useTheme();
  const off = r.ratio > RMAX;
  const x = px(Math.min(r.ratio, RMAX));
  return (
    <Svg width={W} height={H}>
      <G>
        <Rect x={px(Math.SQRT2)} y={14} width={px(RMAX) - px(Math.SQRT2)} height={BASE - 14} fill={c.accent} fillOpacity={0.12} />
        <Line x1={LEFT} y1={BASE} x2={W - 12} y2={BASE} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={LEFT} y1={14} x2={LEFT} y2={BASE} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={LEFT} y1={py(1)} x2={W - 12} y2={py(1)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 4" />
        {[0, 1, 2, 3, 4].map((v) => (
          <SvgText key={v} x={LEFT - 7} y={py(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {String(v)}
          </SvgText>
        ))}
        {[1, 2, 3, 4, 5].map((v) => (
          <SvgText key={v} x={px(v)} y={BASE + 15} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(v)}
          </SvgText>
        ))}
        <SvgText x={(LEFT + W) / 2} y={H - 4} fontSize={12} textAnchor="middle" fill={c.text}>
          frequency ratio r
        </SvgText>
        <SvgText x={px(3.3)} y={30} fontSize={12} textAnchor="middle" fill={c.text}>
          springs help (r above √2)
        </SvgText>
        <Path d={curve(0.5)} fill="none" stroke={c.secondary} strokeWidth={1.6} strokeDasharray="6 4" />
        <Path d={curve(r.input.zeta)} fill="none" stroke={c.accent} strokeWidth={2.6} />
        <Circle cx={x} cy={py(r.tr)} r={6} fill={c.warning} stroke={c.card} strokeWidth={1.5} />
        {off ? (
          <SvgText x={x - 10} y={py(r.tr) - 10} fontSize={12} textAnchor="end" fill={c.text}>
            {`r = ${fmtTransmiss(r.ratio)} →`}
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

const START = TRANSMISS_EXAMPLES[0]!.fields;

export default function TransmissLab() {
  const { c } = useTheme();
  const [t, setT] = useState<TransmissFields>(START);
  const parsed = parseTransmiss(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TransmissResult>(() => solveTransmiss(parseTransmiss(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTransmiss(parsed.values));
  const r = last;
  const f = fmtTransmiss;

  return (
    <Screen title="Vibration isolation" subtitle="A machine shakes on its springs. How much of the shaking force reaches the floor?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TRANSMISS_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`tmi-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Mass (kg)" value={t.mass} onChangeText={(mass) => setT({ ...t, mass })} keyboardType="decimal-pad" testID="tmi-mass" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Stiffness (kN/m)" value={t.stiffness} onChangeText={(stiffness) => setT({ ...t, stiffness })} keyboardType="decimal-pad" testID="tmi-stiffness" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Speed (rev/min)" value={t.speed} onChangeText={(speed) => setT({ ...t, speed })} keyboardType="decimal-pad" testID="tmi-speed" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Damping ratio ζ" value={t.zeta} onChangeText={(zeta) => setT({ ...t, zeta })} keyboardType="decimal-pad" testID="tmi-zeta" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Shaking force (N)" value={t.force} onChangeText={(force) => setT({ ...t, force })} keyboardType="decimal-pad" testID="tmi-force" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Target (% of force)" value={t.target} onChangeText={(target) => setT({ ...t, target })} keyboardType="decimal-pad" testID="tmi-target" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tmi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="tmi-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Share of the force that gets through</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Transmissibility against frequency ratio. It peaks near 1, passes 1 at the square root of 2 and falls after that. This machine is at ratio ${f(r.ratio)}${Number.isFinite(r.tr) ? ` with transmissibility ${f(r.tr)}` : ', at resonance'}.`} style={{ alignItems: 'center' }}>
              <Plot r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label={`your damping, ζ = ${f(r.input.zeta)}`} />
              <LegendItem color={c.secondary} mark="- -" label="ζ = 0.5" />
              <LegendItem color={c.warning} mark="●" label="this machine" />
            </Row>
            <T variant="small" testID="tmi-speeds">{`Resonance is at ${f(r.resonance)} rev/min. The springs help above ${f(r.helps)} rev/min. The weight presses them down by ${f(r.sink)} mm.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Choosing the springs</T>
            <T variant="body" testID="tmi-need">{`To let only ${f(r.input.target)} % through, the ratio must be ${f(r.needRatio)}, so the springs may have ${f(r.needStiffness)} kN/m in all. ${r.input.stiffness > r.needStiffness * 1.0001 ? 'Yours are stiffer.' : 'Yours are soft enough.'}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"ωn = √(k / m),  r = ω / ωn\nTR = √[(1 + (2ζr)²) / ((1 − r²)² + (2ζr)²)]\nwithout damping: TR = 1 / |1 − r²|"}
            </T>
            <T variant="small">{"Springs hold back the force only when r is above √2, that is, when the machine turns more than 1.41 times faster than its natural frequency. Softer springs or a heavier base raise r."}</T>
            <T variant="small">{"Damping lowers the peak at resonance, which matters while the machine starts and stops. Above √2 it lets more force through, so use only as much as you need."}</T>
            <T variant="small">{"Soft springs sink more under the weight. A good mounting is a compromise between isolation and a machine that does not wobble."}</T>
            <T variant="small">{"The same curve tells how much of a shaking floor reaches an instrument on springs."}</T>
            <T variant="caption" tone="faint">
              {"The machine moves only up and down, on linear springs and a viscous damper, and the floor does not move. The shaking force is the value at this speed; a real unbalance grows with the square of the speed. The curve is cut off at 4."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="transmiss" />
      </Stack>
    </Screen>
  );
}
