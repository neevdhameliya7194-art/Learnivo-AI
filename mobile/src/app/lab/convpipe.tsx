import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseConvPipe, sig4, solveConvPipe, type ConvPipeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  rho: string;
  mu: string;
  k: string;
  cp: string;
  d: string;
  v: string;
  len: string;
  ti: string;
  ts: string;
}

const EXAMPLES: Example[] = [
  { label: 'Water heated', rho: '997', mu: '8.9e-4', k: '0.607', cp: '4180', d: '0.025', v: '1', len: '6', ti: '20', ts: '80' },
  { label: 'Hot air cooled', rho: '0.946', mu: '2.18e-5', k: '0.0313', cp: '1009', d: '0.05', v: '8', len: '4', ti: '100', ts: '25' },
  { label: 'Laminar oil', rho: '880', mu: '0.2', k: '0.145', cp: '1900', d: '0.01', v: '0.5', len: '20', ti: '20', ts: '100' },
  { label: 'Slow water (transition)', rho: '997', mu: '8.9e-4', k: '0.607', cp: '4180', d: '0.02', v: '0.2', len: '5', ti: '20', ts: '80' },
];

const FIELDS = [
  ['rho', 'Density ρ (kg/m³)'],
  ['mu', 'Viscosity μ (Pa·s)'],
  ['k', 'Conductivity k (W/m·K)'],
  ['cp', 'Specific heat cp (J/kg·K)'],
  ['d', 'Diameter D (m)'],
  ['v', 'Mean velocity V (m/s)'],
  ['len', 'Length L (m)'],
  ['ti', 'Inlet temperature (°C)'],
  ['ts', 'Wall temperature (°C)'],
] as const;

type Key = (typeof FIELDS)[number][0];

/** Bulk temperature along the tube, approaching the wall temperature exponentially. */
function Profile({ r, width }: { r: ConvPipeResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 420);
  const h = 190;
  const left = 40;
  const right = 10;
  const top = 12;
  const bottom = 30;
  const { ti, ts, len } = r.input;
  const lo = Math.min(ti, ts);
  const hi = Math.max(ti, ts);
  const X = (x: number) => left + (x / len) * (w - left - right);
  const Y = (t: number) => top + ((hi - t) / (hi - lo)) * (h - top - bottom);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={h - bottom} x2={w - right} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={Y(ts)} x2={w - right} y2={Y(ts)} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" />
        <Polyline points={r.profile.map((p) => `${X(p.x)},${Y(p.t)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Circle cx={X(len)} cy={Y(r.to)} r={4} fill={c.secondary} />
        <SvgText x={left - 4} y={Y(hi) + 4} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(hi)}
        </SvgText>
        <SvgText x={left - 4} y={Y(lo) + 4} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(lo)}
        </SvgText>
        <SvgText x={X(len) - 6} y={Y(r.to) + (ts > ti ? 16 : -8)} fontSize={10} fill={c.text} textAnchor="end">
          {`outlet ${sig4(r.to)} °C`}
        </SvgText>
        <SvgText x={left} y={h - 10} fontSize={10} fill={c.text}>
          x = 0
        </SvgText>
        <SvgText x={w - right} y={h - 10} fontSize={10} fill={c.text} textAnchor="end">
          {`x = ${sig4(len)} m`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ConvPipeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Record<Key, string>>({ rho: e0.rho, mu: e0.mu, k: e0.k, cp: e0.cp, d: e0.d, v: e0.v, len: e0.len, ti: e0.ti, ts: e0.ts });
  const [width, setWidth] = useState(320);
  const parsed = parseConvPipe(f.rho, f.mu, f.k, f.cp, f.d, f.v, f.len, f.ti, f.ts);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ConvPipeResult>(() => solveConvPipe(parseConvPipe(e0.rho, e0.mu, e0.k, e0.cp, e0.d, e0.v, e0.len, e0.ti, e0.ts).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveConvPipe(parsed.values));
  const r = last;

  return (
    <Screen title="Forced convection in a pipe" subtitle="How fast a fluid flowing through a tube picks up (or loses) heat from the wall: Reynolds and Prandtl numbers, the Nusselt number and the outlet temperature." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={FIELDS.every(([key]) => f[key] === e[key])} onPress={() => setF({ rho: e.rho, mu: e.mu, k: e.k, cp: e.cp, d: e.d, v: e.v, len: e.len, ti: e.ti, ts: e.ts })} testID={`cv-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {FIELDS.map(([key, label]) => (
                <View key={key} style={{ flexBasis: '45%', flexGrow: 1 }}>
                  <Input label={label} value={f[key]} onChangeText={(t) => setF((o) => ({ ...o, [key]: t }))} keyboardType="numbers-and-punctuation" testID={`cv-${key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="cv-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
            {r.warnings.length ? (
              <Stack gap={space.xs} testID="cv-warnings">
                {r.warnings.map((w) => (
                  <T key={w} variant="small" tone="danger">
                    {w}
                  </T>
                ))}
              </Stack>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Temperature along the pipe</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bulk temperature rising from ${sig4(r.input.ti)} at the inlet towards the wall temperature ${sig4(r.input.ts)}, reaching ${sig4(r.to)} degrees at the outlet.`}
            >
              <Profile r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Bulk fluid temperature" />
              <LegendItem color={c.danger} mark="┄" label="Wall temperature" />
              <LegendItem color={c.secondary} mark="●" label="Outlet" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Re = ρVD/μ decides the regime: laminar below about 2300, turbulent above about 10 000. Pr = μcp/k compares momentum and heat diffusion (about 0.7 for air, 6 for water, hundreds for oils).'}</T>
            <T variant="small">{'Turbulent: Nu = 0.023 Re^0.8 Pr^n (Dittus–Boelter), n = 0.4 when the fluid is heated and 0.3 when it is cooled. Laminar and fully developed with a constant wall temperature: Nu = 3.66 (4.36 for constant heat flux).'}</T>
            <T variant="small">{'With a constant wall temperature the bulk temperature approaches the wall exponentially: Ts − T(x) = (Ts − Ti)·e^(−hπDx/ṁcp), and Q = hA·ΔT_lm.'}</T>
            <T variant="caption" tone="faint">
              {'Properties are constant (use values at the mean bulk temperature), the flow is fully developed, the wall temperature is uniform and the tube is circular and smooth. Entrance effects, property variation with temperature (Sieder–Tate) and the transition range need better correlations, and warnings say when they matter.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="convpipe" />
      </Stack>
    </Screen>
  );
}
