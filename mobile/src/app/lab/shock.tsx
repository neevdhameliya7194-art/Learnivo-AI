import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseShock, shockRatios, shockSig, solveShock, type ShockResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Air at Mach 2', gamma: '1.4', m1: '2', p1: '100', t1: '300', r: '287' },
  { label: 'Weak shock, Mach 1.2', gamma: '1.4', m1: '1.2', p1: '100', t1: '300', r: '287' },
  { label: 'Strong shock, Mach 5', gamma: '1.4', m1: '5', p1: '10', t1: '220', r: '287' },
  { label: 'Helium (γ = 1.67), Mach 3', gamma: '1.67', m1: '3', p1: '50', t1: '300', r: '2077' },
];

/** The duct: supersonic flow in from the left, the shock, subsonic flow out; arrows scaled by velocity. */
function Duct({ r, width }: { r: ShockResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 150;
  const mid = w / 2;
  const top = 26;
  const bottom = h - 34;
  const maxArrow = mid - 34;
  const a1 = maxArrow;
  const a2 = Math.max(12, maxArrow * (r.v2 / r.v1));
  const arrow = (x0: number, len: number, y: number) => `M${x0},${y} L${x0 + len},${y} M${x0 + len - 7},${y - 5} L${x0 + len},${y} L${x0 + len - 7},${y + 5}`;
  const ym = (top + bottom) / 2;
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={8} y={top} width={w - 16} height={bottom - top} fill={c.secondary} fillOpacity={0.08} stroke={c.border} />
        <Rect x={mid} y={top} width={w / 2 - 8} height={bottom - top} fill={c.warning} fillOpacity={0.14} />
        <Line x1={mid} y1={top - 6} x2={mid} y2={bottom + 6} stroke={c.danger} strokeWidth={4} />
        <SvgText x={mid} y={top - 10} fontSize={10} fill={c.text} textAnchor="middle">
          normal shock
        </SvgText>
        <Path d={arrow(16, a1, ym)} stroke={c.accent} strokeWidth={3} fill="none" />
        <Path d={arrow(mid + 12, a2, ym)} stroke={c.accent} strokeWidth={3} fill="none" />
        <SvgText x={16} y={ym - 10} fontSize={10} fill={c.text}>
          {`V1 ${shockSig(r.v1)} m/s`}
        </SvgText>
        <SvgText x={mid + 12} y={ym - 10} fontSize={10} fill={c.text}>
          {`V2 ${shockSig(r.v2)} m/s`}
        </SvgText>
        <SvgText x={16} y={ym + 22} fontSize={11} fontWeight="bold" fill={c.text}>
          {`M1 = ${shockSig(r.input.m1)}`}
        </SvgText>
        <SvgText x={mid + 12} y={ym + 22} fontSize={11} fontWeight="bold" fill={c.text}>
          {`M2 = ${shockSig(r.m2)}`}
        </SvgText>
        <SvgText x={16} y={bottom + 16} fontSize={10} fill={c.text}>
          {`${shockSig(r.input.p1)} kPa, ${shockSig(r.input.t1)} K`}
        </SvgText>
        <SvgText x={mid + 12} y={bottom + 16} fontSize={10} fill={c.text}>
          {`${shockSig(r.p2)} kPa, ${shockSig(r.t2)} K`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** M2 and p02/p01 against M1 for this γ, with the chosen M1 marked. */
function Curves({ r, width }: { r: ShockResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 170;
  const left = 30;
  const right = w - 10;
  const top = 10;
  const bottom = h - 26;
  const maxM = Math.max(4, Math.ceil(r.input.m1));
  const px = (m: number) => left + ((m - 1) / (maxM - 1)) * (right - left);
  const py = (v: number) => bottom - v * (bottom - top);
  const curve = (f: (m: number) => number) =>
    Array.from({ length: 121 }, (_, i) => {
      const m = 1 + (i / 120) * (maxM - 1);
      return `${i ? 'L' : 'M'}${px(m).toFixed(1)},${py(f(Math.max(m, 1.000001))).toFixed(1)}`;
    }).join(' ');
  const g = r.input.gamma;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={0.8} />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={0.8} />
        {[0, 0.5, 1].map((v) => (
          <SvgText key={`y${v}`} x={left - 4} y={py(v) + 4} fontSize={10} fill={c.text} textAnchor="end">
            {String(v)}
          </SvgText>
        ))}
        {Array.from({ length: maxM }, (_, i) => i + 1).map((m) => (
          <SvgText key={`x${m}`} x={px(m)} y={bottom + 13} fontSize={10} fill={c.text} textAnchor="middle">
            {String(m)}
          </SvgText>
        ))}
        <SvgText x={right} y={bottom + 24} fontSize={10} fill={c.text} textAnchor="end">
          M1
        </SvgText>
        <Path d={curve((m) => shockRatios(g, m).m2)} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Path d={curve((m) => shockRatios(g, m).p0Ratio)} stroke={c.secondary} strokeWidth={2.5} fill="none" strokeDasharray="6 4" />
        <Line x1={px(r.input.m1)} y1={top} x2={px(r.input.m1)} y2={bottom} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
        <Circle cx={px(r.input.m1)} cy={py(r.m2)} r={4.5} fill={c.accent} />
        <Circle cx={px(r.input.m1)} cy={py(r.p0Ratio)} r={4.5} fill={c.secondary} />
      </G>
    </Svg>
  );
}

export default function ShockLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [gamma, setGamma] = useState(e0.gamma);
  const [m1, setM1] = useState(e0.m1);
  const [p1, setP1] = useState(e0.p1);
  const [t1, setT1] = useState(e0.t1);
  const [gas, setGas] = useState(e0.r);
  const [width, setWidth] = useState(320);
  const parsed = parseShock(gamma, m1, p1, t1, gas);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ShockResult>(() => solveShock(parseShock(e0.gamma, e0.m1, e0.p1, e0.t1, e0.r).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveShock(parsed.values));
  const r = last;
  const i = r.input;
  const g = i.gamma;

  return (
    <Screen title="Normal shock wave" subtitle="Supersonic flow meets a stationary normal shock: the jump to subsonic speed, the rise in pressure, density and temperature, and the stagnation pressure lost." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={gamma === e.gamma && m1 === e.m1 && p1 === e.p1 && t1 === e.t1 && gas === e.r}
                  onPress={() => {
                    setGamma(e.gamma);
                    setM1(e.m1);
                    setP1(e.p1);
                    setT1(e.t1);
                    setGas(e.r);
                  }}
                  testID={`shk-example-${n}`}
                />
              ))}
            </Row>
            <Input label="Upstream Mach number M1 (above 1)" value={m1} onChangeText={setM1} keyboardType="decimal-pad" testID="shk-m1" />
            <Input label="Ratio of specific heats γ" value={gamma} onChangeText={setGamma} keyboardType="decimal-pad" testID="shk-gamma" />
            <Input label="Upstream pressure p1 (kPa)" value={p1} onChangeText={setP1} keyboardType="decimal-pad" testID="shk-p1" />
            <Input label="Upstream temperature T1 (K)" value={t1} onChangeText={setT1} keyboardType="decimal-pad" testID="shk-t1" />
            <Input label="Gas constant R (J/kg·K)" value={gas} onChangeText={setGas} keyboardType="decimal-pad" testID="shk-r" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="shk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="shk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="shk-working">
              {`M2² = (1 + ½(γ − 1)M1²)/(γM1² − ½(γ − 1)) = (1 + ${shockSig((g - 1) / 2)} × ${shockSig(i.m1 ** 2)})/(${shockSig(g)} × ${shockSig(i.m1 ** 2)} − ${shockSig((g - 1) / 2)}) = ${shockSig(r.m2 ** 2)}. p2/p1 = 1 + 2γ(M1² − 1)/(γ + 1) = ${shockSig(r.pRatio)}; ρ2/ρ1 = V1/V2 = (γ + 1)M1²/((γ − 1)M1² + 2) = ${shockSig(r.rhoRatio)}; T2/T1 = ${shockSig(r.pRatio)}/${shockSig(r.rhoRatio)} = ${shockSig(r.tRatio)}. Entropy rises by Δs = −R ln(p02/p01) = ${shockSig(r.ds)} J/kg·K, while T0 stays at ${shockSig(r.t0)} K.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Across the shock</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Flow at Mach ${shockSig(i.m1)} and ${shockSig(r.v1)} m/s meets the shock and leaves at Mach ${shockSig(r.m2)} and ${shockSig(r.v2)} m/s.`}
            >
              <Duct r={r} width={width} />
            </View>
            <MonoTable
              label="State before and after the shock"
              header={['', 'Before (1)', 'After (2)']}
              rows={[
                ['Mach', shockSig(i.m1), shockSig(r.m2)],
                ['p (kPa)', shockSig(i.p1), shockSig(r.p2)],
                ['T (K)', shockSig(i.t1), shockSig(r.t2)],
                ['V (m/s)', shockSig(r.v1), shockSig(r.v2)],
                ['p0 (kPa)', shockSig(r.p01), shockSig(r.p02)],
                ['T0 (K)', shockSig(r.t0), shockSig(r.t0)],
              ]}
              testID="shk-table"
            />
            <T variant="h3">{`How strong shocks behave (γ = ${shockSig(g)})`}</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`As M1 rises, M2 falls towards ${shockSig(Math.sqrt((g - 1) / (2 * g)))} and the stagnation pressure ratio falls towards 0. At M1 = ${shockSig(i.m1)}: M2 = ${shockSig(r.m2)}, p02/p01 = ${shockSig(r.p0Ratio)}.`}>
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="M2" />
              <LegendItem color={c.secondary} mark="┅" label="p02/p01" />
              <LegendItem color={c.danger} mark="┃" label="Shock" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A normal shock only forms in supersonic flow and always leaves it subsonic. Pressure, density and temperature jump up; velocity drops by the same factor as density rises (mass is conserved).'}</T>
            <T variant="small">{'The shock is adiabatic, so T0 stays the same, but it is irreversible: entropy rises and stagnation pressure falls. The stronger the shock (higher M1), the bigger the loss, which is why supersonic intakes use oblique shocks first.'}</T>
            <T variant="small">{'As M1 → 1 the shock becomes a weak sound wave with no loss; as M1 → ∞, M2 → √((γ − 1)/2γ) (0.378 for air) and ρ2/ρ1 → (γ + 1)/(γ − 1) (6 for air).'}</T>
            <T variant="caption" tone="faint">
              {'Perfect gas with constant γ and steady one-dimensional flow through a thin, stationary shock. At very high Mach numbers air dissociates and γ changes, so real values differ.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="shock" />
      </Stack>
    </Screen>
  );
}
