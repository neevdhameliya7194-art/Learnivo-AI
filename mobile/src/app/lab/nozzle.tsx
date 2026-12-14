import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseNozzle, showCm2, showNozzle, solveNozzle, type NozzleKind, type NozzleResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  kind: NozzleKind;
  gamma: string;
  R: string;
  p0: string;
  T0: string;
  pb: string;
  mdot: string;
  eta: string;
}

const EXAMPLES: Example[] = [
  { label: 'Air, fully expanded', kind: 'cd', gamma: '1.4', R: '287', p0: '1000', T0: '500', pb: '100', mdot: '1', eta: '100' },
  { label: 'Choked convergent nozzle', kind: 'convergent', gamma: '1.4', R: '287', p0: '500', T0: '400', pb: '100', mdot: '2', eta: '100' },
  { label: 'With 90% efficiency', kind: 'cd', gamma: '1.4', R: '287', p0: '1000', T0: '500', pb: '100', mdot: '1', eta: '90' },
  { label: 'Steam as an ideal gas (γ = 1.3)', kind: 'cd', gamma: '1.3', R: '461.5', p0: '1200', T0: '573', pb: '150', mdot: '0.8', eta: '95' },
  { label: 'Subsonic: back pressure above p*', kind: 'convergent', gamma: '1.4', R: '287', p0: '200', T0: '300', pb: '150', mdot: '0.5', eta: '100' },
];

const KINDS: { id: NozzleKind; label: string }[] = [
  { id: 'cd', label: 'Convergent–divergent' },
  { id: 'convergent', label: 'Convergent only' },
];

/** The nozzle drawn to scale (radius ∝ √area) with the inlet, throat and exit states under it. */
function Profile({ r, width }: { r: NozzleResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 560));
  const top = 8;
  const half = 56;
  const mid = top + half;
  const cd = r.input.kind === 'cd' && r.choked;
  const rT = Math.sqrt(r.throat.A);
  const rE = Math.sqrt(r.exit.A);
  const rIn = Math.max(rT, rE) * 1.35;
  const k = (half - 4) / rIn;
  const x0 = 12;
  const x1 = w - 12;
  const xT = cd ? x0 + (x1 - x0) * 0.4 : x1;
  const wall = (s: 1 | -1) =>
    cd
      ? `M ${x0} ${mid - s * rIn * k} Q ${(x0 + xT) / 2} ${mid - s * rIn * k} ${xT} ${mid - s * rT * k} L ${x1} ${mid - s * rE * k}`
      : `M ${x0} ${mid - s * rIn * k} Q ${(x0 + x1) / 2} ${mid - s * rIn * k} ${x1} ${mid - s * rE * k}`;
  const labels = [
    { x: x0, anchor: 'start' as const, a: `p0 ${showNozzle(r.input.p0)} kPa`, b: `T0 ${showNozzle(r.input.T0)} K` },
    ...(cd ? [{ x: xT, anchor: 'middle' as const, a: `p* ${showNozzle(r.throat.p)} kPa`, b: 'M = 1' }] : []),
    { x: x1, anchor: 'end' as const, a: `pe ${showNozzle(r.exit.p)} kPa`, b: `M = ${showNozzle(r.exit.M)}` },
  ];
  const h = mid + half + 40;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={x0} y1={mid} x2={x1} y2={mid} stroke={c.textFaint} strokeWidth={1} strokeDasharray="6 4" />
        <Path d={wall(1)} stroke={c.accent} strokeWidth={3} fill="none" />
        <Path d={wall(-1)} stroke={c.accent} strokeWidth={3} fill="none" />
        {cd ? <Line x1={xT} y1={mid - rT * k} x2={xT} y2={mid + rT * k} stroke={c.danger} strokeWidth={2} /> : null}
        <Line x1={x1} y1={mid - rE * k} x2={x1} y2={mid + rE * k} stroke={c.secondary} strokeWidth={2} />
        {labels.map((l) => (
          <G key={l.a}>
            <SvgText x={l.x} y={mid + half + 16} fontSize={10} fill={c.text} textAnchor={l.anchor}>
              {l.a}
            </SvgText>
            <SvgText x={l.x} y={mid + half + 30} fontSize={10} fill={c.text} textAnchor={l.anchor}>
              {l.b}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function NozzleLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<NozzleKind>(e0.kind);
  const [gamma, setGamma] = useState(e0.gamma);
  const [R, setR] = useState(e0.R);
  const [p0, setP0] = useState(e0.p0);
  const [T0, setT0] = useState(e0.T0);
  const [pb, setPb] = useState(e0.pb);
  const [mdot, setMdot] = useState(e0.mdot);
  const [eta, setEta] = useState(e0.eta);
  const [width, setWidth] = useState(320);
  const parsed = parseNozzle(kind, gamma, R, p0, T0, pb, mdot, eta);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NozzleResult>(() => solveNozzle(parseNozzle(e0.kind, e0.gamma, e0.R, e0.p0, e0.T0, e0.pb, e0.mdot, e0.eta).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNozzle(parsed.values));
  const r = last;
  const set = (e: Example) => {
    setKind(e.kind);
    setGamma(e.gamma);
    setR(e.R);
    setP0(e.p0);
    setT0(e.T0);
    setPb(e.pb);
    setMdot(e.mdot);
    setEta(e.eta);
  };
  const same = (e: Example) => e.kind === kind && e.gamma === gamma && e.R === R && e.p0 === p0 && e.T0 === T0 && e.pb === pb && e.mdot === mdot && e.eta === eta;
  const fields: { label: string; value: string; set: (v: string) => void; id: string }[] = [
    { label: 'γ (cp/cv)', value: gamma, set: setGamma, id: 'nz-gamma' },
    { label: 'R, J/(kg·K)', value: R, set: setR, id: 'nz-r' },
    { label: 'Inlet pressure p0, kPa', value: p0, set: setP0, id: 'nz-p0' },
    { label: 'Inlet temperature T0, K', value: T0, set: setT0, id: 'nz-t0' },
    { label: 'Back pressure, kPa', value: pb, set: setPb, id: 'nz-pb' },
    { label: 'Mass flow, kg/s', value: mdot, set: setMdot, id: 'nz-mdot' },
    { label: 'Nozzle efficiency, %', value: eta, set: setEta, id: 'nz-eta' },
  ];
  const rows: [string, NozzleResult['exit'] | null][] = [
    ['Throat', r.choked && r.input.kind === 'cd' ? r.throat : null],
    ['Exit', r.exit],
  ];

  return (
    <Screen title="Nozzle flow: choking and area ratio" subtitle="Expand a gas from a reservoir through a convergent or convergent–divergent nozzle: critical pressure, choked flow, throat and exit areas and the exit Mach number." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={same(e)} onPress={() => set(e)} testID={`nz-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => setKind(k.id)} testID={`nz-kind-${k.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {fields.map((f) => (
                <View key={f.id} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={f.label} value={f.value} onChangeText={f.set} keyboardType="numbers-and-punctuation" testID={f.id} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nz-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nz-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="nz-line">
                  {line}
                </T>
              ))}
              {r.notes.map((n, i) => (
                <T key={`n${i}`} variant="small" tone="warning" testID="nz-note">
                  {n}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The nozzle, drawn to scale</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Nozzle profile: ${r.input.kind === 'cd' && r.choked ? `throat ${showCm2(r.throat.A)}, ` : ''}exit ${showCm2(r.exit.A)}, exit Mach number ${showNozzle(r.exit.M)}.`}
            >
              <Profile r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Nozzle wall (radius ∝ √area; inlet not to scale)" />
              {r.input.kind === 'cd' && r.choked ? <LegendItem color={c.danger} mark="┃" label="Throat, M = 1" /> : null}
              <LegendItem color={c.secondary} mark="┃" label="Exit" />
            </Row>
            <MonoTable
              label="States along the nozzle"
              header={['Section', 'p kPa', 'T K', 'V m/s', 'M', 'ρ kg/m³', 'A cm²']}
              rows={[
                ['Inlet', showNozzle(r.input.p0), showNozzle(r.input.T0), '≈ 0', '≈ 0', showNozzle((r.input.p0 * 1000) / (r.input.R * r.input.T0)), '–'],
                ...rows.filter((x): x is [string, NozzleResult['exit']] => x[1] !== null).map(([name, s]) => [name, showNozzle(s.p), showNozzle(s.T), showNozzle(s.V), showNozzle(s.M), showNozzle(s.rho), showNozzle(s.A * 1e4)]),
              ]}
              testID="nz-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Subsonic flow speeds up in a narrowing duct, supersonic flow in a widening one. The flow can reach M = 1 only at the narrowest section, the throat, where the pressure is p* = p0 (2/(γ + 1))^(γ/(γ − 1)): 0.5283 p0 for air, about 0.546 p0 for superheated steam.'}</T>
            <T variant="small">{'Once the throat is sonic the nozzle is choked: lowering the back pressure further does not raise the mass flow, which is fixed by p0, T0 and the throat area. Going past M = 1 needs a diverging part after the throat.'}</T>
            <T variant="small">{'Velocity from the energy equation V = √(2 cp (T0 − T)); area from continuity A = ṁ/(ρV) with ρ = p/(RT).'}</T>
            <T variant="caption" tone="faint">
              {'Ideal gas with constant γ, steady one-dimensional flow, inlet velocity neglected. A convergent–divergent nozzle is taken at its design back pressure: off-design shocks, over- and under-expansion are not modelled. Friction is applied as an efficiency after the throat only. Real steam needs steam tables or a Mollier chart.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nozzle" />
      </Stack>
    </Screen>
  );
}
