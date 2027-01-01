import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { BETZ, fmtWind, fmtWindPower, parseWind, solveWind, WIND_EXAMPLES, windCp, type WindResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { d: string; v: string; rho: string; a: string; rpm: string };

/** The stream of air that passes the rotor: it widens as it slows down. */
function Stream({ r, width }: { r: WindResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const [H, mid] = [176, 88];
  const R = 34;
  // The far wake can be very wide, so the picture stops at the edge.
  const [h0, h1, h2] = [R * r.rAhead, R, Math.min(R * r.rBehind, 68)];
  const [x0, x1, x2] = [4, w * 0.45, w - 4];
  const side = (s: 1 | -1) => `M${x0},${mid + s * h0} C${x1 * 0.6},${mid + s * h0} ${x1 * 0.8},${mid + s * h1 * 0.97} ${x1},${mid + s * h1} C${x1 + (x2 - x1) * 0.3},${mid + s * (h1 + (h2 - h1) * 0.5)} ${x1 + (x2 - x1) * 0.5},${mid + s * h2} ${x2},${mid + s * h2}`;
  const arrow = (x: number, speed: number) => {
    const len = 8 + 44 * (speed / r.input.v);
    return speed < 1e-9 ? null : (
      <G>
        <Line x1={x} x2={x + len} y1={mid} y2={mid} stroke={c.accent} strokeWidth={2.4} />
        <Path d={`M${x + len + 6},${mid} l-8,-5 v10 z`} fill={c.accent} />
      </G>
    );
  };
  const label = (x: number, anchor: 'start' | 'middle' | 'end', speed: number, what: string) => (
    <G>
      <SvgText x={x} y={H - 4} fontSize={11} textAnchor={anchor} fill={c.textMuted}>
        {what}
      </SvgText>
      <SvgText x={x} y={13} fontSize={12} fontWeight="700" textAnchor={anchor} fill={c.text}>
        {`${fmtWind(speed)} m/s`}
      </SvgText>
    </G>
  );
  return (
    <Svg width={w} height={H}>
      <G>
        <Path d={side(-1)} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Path d={side(1)} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Line x1={x1} x2={x1} y1={mid - R} y2={mid + R} stroke={c.text} strokeWidth={5} strokeLinecap="round" />
        {arrow(x0 + 4, r.input.v)}
        {arrow(x1 + 8, r.vRotor)}
        {arrow(x2 - 66, r.vWake)}
        {label(x0, 'start', r.input.v, 'far ahead')}
        {label(x1, 'middle', r.vRotor, 'at the rotor')}
        {label(x2, 'end', r.vWake, 'far behind')}
      </G>
    </Svg>
  );
}

/** Cp against the slowing factor, with the present point. */
function Curve({ r, width }: { r: WindResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const [L, top, H] = [34, 14, 130];
  const X = (a: number) => L + (a / 0.5) * (w - L - 14);
  const Y = (cp: number) => top + H - (cp / 0.65) * H;
  const pts = Array.from({ length: 51 }, (_, i) => `${X(i / 100).toFixed(1)},${Y(windCp(i / 100)).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={top + H + 34}>
      <G>
        <Line x1={L} x2={w - 8} y1={Y(0)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={L} y1={top} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={w - 8} y1={Y(BETZ)} y2={Y(BETZ)} stroke={c.warning} strokeWidth={1.8} strokeDasharray="6 4" />
        <Polyline points={pts} fill="none" stroke={c.secondary} strokeWidth={2.2} />
        <Circle cx={X(r.input.a)} cy={Y(r.cp)} r={6} fill={c.accent} stroke={c.card} strokeWidth={2} />
        {[0.1, 0.2, 0.3, 0.4, 0.5].map((a) => (
          <SvgText key={a} x={X(a)} y={Y(0) + 14} fontSize={11} textAnchor="middle" fill={c.textMuted}>
            {String(a)}
          </SvgText>
        ))}
        {[0, 0.2, 0.4].map((v) => (
          <SvgText key={v} x={L - 5} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
            {String(v)}
          </SvgText>
        ))}
        <SvgText x={L + 6} y={top + 2} fontSize={12} fill={c.text}>
          Cp
        </SvgText>
        <SvgText x={(L + w) / 2} y={Y(0) + 29} fontSize={12} textAnchor="middle" fill={c.text}>
          slowing factor a
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ d: e.d, v: e.v, rho: e.rho, a: e.a, rpm: e.rpm });
const START = pickFields(WIND_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseWind(f.d, f.v, f.rho, f.a, f.rpm);
  return v.values ? { r: solveWind(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'd', label: 'Rotor diameter, m' },
  { key: 'v', label: 'Wind speed, m/s' },
  { key: 'a', label: 'Slowing factor a' },
  { key: 'rho', label: 'Air density, kg/m³' },
  { key: 'rpm', label: 'Turns per minute' },
];

export default function WindLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WindResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtWind;
  const { d, v, rho, a, rpm } = r.input;

  return (
    <Screen title="Wind turbine: the Betz limit" subtitle="Why no turbine can take more than 59.3% of the power in the wind, and what yours takes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {WIND_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`wt-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} autoCorrect={false} testID={`wt-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="wt-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="wt-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Air at ${fm(v)} m/s slows to ${fm(r.vRotor)} m/s at the rotor and ${fm(r.vWake)} m/s far behind it, and its stream widens.`}
              style={{ alignItems: 'center' }}
            >
              <Stream r={r} width={width} />
            </View>
            <View accessible accessibilityRole="image" accessibilityLabel={`Cp against a. It is largest, 0.5926, at a = one third. Now a is ${fm(a)} and Cp is ${fm(r.cp)}.`} style={{ alignItems: 'center' }}>
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="edge of the stream, and the Cp curve" />
              <LegendItem color={c.warning} mark="- -" label="Betz limit, 16/27" />
              <LegendItem color={c.accent} mark="●" label="your turbine" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="wt-wind">{`1. Rotor area π × ${fm(d)}² ÷ 4 = ${fm(r.area)} m². Power in the wind ½ρAv³ = ½ × ${fm(rho)} × ${fm(r.area)} × ${fm(v)}³ = ${fmtWindPower(r.windPower)}.`}</T>
            <T variant="small" testID="wt-cp">{`2. Cp = 4a(1 − a)² = 4 × ${fm(a)} × (1 − ${fm(a)})² = ${fm(r.cp)}, so the power is ${fmtWindPower(r.power)}.`}</T>
            <T variant="small" testID="wt-thrust">{`3. The wind pushes the rotor back with ½ρAv² × 4a(1 − a) = ${fm(r.thrust / 1000)} kN.`}</T>
            <T variant="small" testID="wt-tip">{`4. The blade tips move at π × ${fm(d)} × ${fm(rpm)} ÷ 60 = ${fm(r.tipSpeed)} m/s, a tip-speed ratio of ${fm(r.tipRatio)}.`}</T>
            {a > 0.4 ? <T variant="small" testID="wt-warn">{'Above a = 0.4 real wakes break up and mix with the air around them, so these formulas are only rough here.'}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'P = Cp × ½ρAv³\nCp = 4a(1 − a)², at most 16/27 = 0.593'}
            </T>
            <T variant="small">{'Twice the wind speed gives eight times the power. Twice the diameter gives four times.'}</T>
            <T variant="small">{'Stopping the air completely would leave no room for the next air, so it would flow around the rotor. The best balance is to slow it to one third of its speed far behind.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: an ideal rotor in steady, even wind, with no blade drag, no swirl and no gearbox or generator losses. Good modern turbines reach a Cp of about 0.45 to 0.5.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="windturb" />
      </Stack>
    </Screen>
  );
}
