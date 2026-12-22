import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { EPICYCLIC_NAMES, parseEpicyclic, showEpicyclic, solveEpicyclic, type EpicyclicMember, type EpicyclicResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; sun: string; ring: string; planets: string; find: EpicyclicMember; ns: string; nr: string; na: string; torque: string }[] = [
  { label: 'Ring held: reducer', sun: '30', ring: '70', planets: '4', find: 'arm', ns: '1000', nr: '0', na: '0', torque: '10' },
  { label: 'Arm held: reverse', sun: '30', ring: '70', planets: '4', find: 'ring', ns: '700', nr: '0', na: '0', torque: '10' },
  { label: 'Sun held: overdrive', sun: '30', ring: '70', planets: '4', find: 'ring', ns: '0', nr: '0', na: '700', torque: '-10' },
  { label: 'Hybrid car: two inputs', sun: '30', ring: '78', planets: '4', find: 'sun', ns: '0', nr: '1500', na: '2000', torque: '-40' },
];

const MEMBERS: EpicyclicMember[] = ['sun', 'ring', 'arm'];
const f = showEpicyclic;

/** The three members drawn to scale from their teeth, each with an arrow for its direction. */
function GearPicture({ r, size }: { r: EpicyclicResult; size: number }) {
  const { c } = useTheme();
  const { sun, ring, planets } = r.input;
  const mid = size / 2;
  const k = (mid - 26) / ring;
  const rs = sun * k;
  const rp = r.planet * k;
  const rr = ring * k;
  const angles = Array.from({ length: planets }, (_, i) => -Math.PI / 2 + (2 * Math.PI * i) / planets);
  // One dash and one gap per tooth.
  const teeth = (radius: number, n: number) => `${(Math.PI * radius) / n} ${(Math.PI * radius) / n}`;
  /** An arc arrow; the sweep shows the sign of the speed. */
  const arrow = (cx: number, cy: number, radius: number, speed: number, color: string, centre = -Math.PI / 2, half = 0.6) => {
    if (speed === 0 || radius < 5) return null;
    const dir = speed > 0 ? -1 : 1;
    const a0 = centre - dir * half;
    const a1 = centre + dir * half;
    const at = (a: number, q = radius) => `${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
    const back = a1 - dir * Math.min(0.5, 7 / radius);
    return <Path d={`M ${at(a0)} A ${radius} ${radius} 0 0 ${dir > 0 ? 1 : 0} ${at(a1)} M ${at(back, radius + 4)} L ${at(a1)} L ${at(back, radius - 4)}`} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />;
  };
  return (
    <Svg width={size} height={size}>
      <G>
        <Circle cx={mid} cy={mid} r={rr + 9} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} strokeWidth={1.5} />
        <Circle cx={mid} cy={mid} r={rr} fill={c.card} stroke={c.secondary} strokeWidth={5} strokeDasharray={teeth(rr, ring)} />
        <Circle cx={mid} cy={mid} r={rs} fill={c.warning} fillOpacity={0.2} stroke={c.warning} strokeWidth={5} strokeDasharray={teeth(rs, sun)} />
        {angles.map((a, i) => (
          <Circle key={`p${i}`} cx={mid + (rs + rp) * Math.cos(a)} cy={mid + (rs + rp) * Math.sin(a)} r={rp} fill={c.textMuted} fillOpacity={0.14} stroke={c.textMuted} strokeWidth={4} strokeDasharray={teeth(rp, r.planet)} />
        ))}
        {angles.map((a, i) => (
          <G key={`a${i}`}>
            <Line x1={mid} y1={mid} x2={mid + (rs + rp) * Math.cos(a)} y2={mid + (rs + rp) * Math.sin(a)} stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
            <Circle cx={mid + (rs + rp) * Math.cos(a)} cy={mid + (rs + rp) * Math.sin(a)} r={4} fill={c.card} stroke={c.accent} strokeWidth={2} />
          </G>
        ))}
        <Circle cx={mid} cy={mid} r={5} fill={c.card} stroke={c.accent} strokeWidth={2} />
        {arrow(mid, mid, rr + 18, r.speeds.ring, c.secondary)}
        {arrow(mid, mid, rs * 0.68, r.speeds.sun, c.warning)}
        {arrow(mid + (rs + rp) * Math.cos(angles[0]!), mid + (rs + rp) * Math.sin(angles[0]!), rp * 0.6, r.planetSpeed, c.text)}
        {arrow(mid, mid, rs + rp, r.speeds.arm, c.accent, -Math.PI / 2 + Math.PI / planets, 0.28)}
        {MEMBERS.filter((m) => r.speeds[m] === 0).map((m, i) => (
          <SvgText key={m} x={4} y={12 + i * 13} fontSize={11} fontWeight="700" fill={c.text}>
            {`${EPICYCLIC_NAMES[m]} at rest`}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function EpicyclicLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [sun, setSun] = useState(e0.sun);
  const [ring, setRing] = useState(e0.ring);
  const [planets, setPlanets] = useState(e0.planets);
  const [find, setFind] = useState<EpicyclicMember>(e0.find);
  const [ns, setNs] = useState(e0.ns);
  const [nr, setNr] = useState(e0.nr);
  const [na, setNa] = useState(e0.na);
  const [torque, setTorque] = useState(e0.torque);
  const [width, setWidth] = useState(320);
  const parsed = parseEpicyclic(sun, ring, planets, find, { sun: ns, ring: nr, arm: na }, torque);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EpicyclicResult>(() => solveEpicyclic(parseEpicyclic(e0.sun, e0.ring, e0.planets, e0.find, { sun: e0.ns, ring: e0.nr, arm: e0.na }, e0.torque).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEpicyclic(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (x: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );
  const speed = { sun: [ns, setNs] as const, ring: [nr, setNr] as const, arm: [na, setNa] as const };

  return (
    <Screen title="Epicyclic gear train" subtitle="Sun, planets, ring and arm: hold one, drive another and see what the third does." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={sun === x.sun && ring === x.ring && planets === x.planets && find === x.find && ns === x.ns && nr === x.nr && na === x.na && torque === x.torque}
                  onPress={() => {
                    setSun(x.sun);
                    setRing(x.ring);
                    setPlanets(x.planets);
                    setFind(x.find);
                    setNs(x.ns);
                    setNr(x.nr);
                    setNa(x.na);
                    setTorque(x.torque);
                  }}
                  testID={`epi-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Sun teeth', sun, setSun, 'epi-sun')}
              {field('Ring teeth', ring, setRing, 'epi-ring')}
              {field('Planets', planets, setPlanets, 'epi-planets')}
              {field('Torque on the sun (N·m)', torque, setTorque, 'epi-torque')}
            </Row>
            <T variant="smallStrong">Speed to find</T>
            <Row wrap gap={space.xs}>
              {MEMBERS.map((m) => (
                <Chip key={m} label={EPICYCLIC_NAMES[m]} selected={find === m} onPress={() => setFind(m)} testID={`epi-find-${m}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>{MEMBERS.filter((m) => m !== find).map((m) => <View key={m} style={{ flex: 1, minWidth: 110 }}>{field(`Speed of the ${m} (rpm, 0 = held)`, speed[m][0], speed[m][1], `epi-speed-${m}`)}</View>)}</Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="epi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="epi-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="epi-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The gears, to scale</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A sun of ${r.input.sun} teeth, ${r.input.planets} planets of ${r.planet} teeth on an arm, inside a ring of ${r.input.ring} teeth. Speeds: sun ${f(r.speeds.sun)}, planets ${f(r.planetSpeed)}, ring ${f(r.speeds.ring)}, arm ${f(r.speeds.arm)} rpm.`}
              style={{ alignItems: 'center' }}
            >
              <GearPicture r={r} size={Math.min(width, 340)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="S" label={`Sun ${f(r.speeds.sun)} rpm`} />
              <LegendItem color={c.textMuted} mark="P" label={`Planets ${f(r.planetSpeed)} rpm`} />
              <LegendItem color={c.secondary} mark="R" label={`Ring ${f(r.speeds.ring)} rpm`} />
              <LegendItem color={c.accent} mark="A" label={`Arm ${f(r.speeds.arm)} rpm`} />
            </Row>
            <T variant="caption" tone="faint">
              Positive speeds are drawn anticlockwise. Curved arrows show which way the sun, ring, arm and top planet turn; a part with no arrow is at rest.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Table of motions (rpm)</T>
            <MonoTable label="Table of motions" header={['Motion', 'Arm', 'Sun', 'Planet', 'Ring']} rows={r.table} testID="epi-table" />
            <T variant="small">First hold the arm and turn the sun like an ordinary gear train. Then turn the whole box together, and add the two rows.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'(N_sun − N_arm)/(N_ring − N_arm) = −T_ring/T_sun\nT_sun·N_sun + T_ring·N_ring\n  = (T_sun + T_ring)·N_arm'}
            </T>
            <T variant="small">{'Ring held, sun driving gives a strong reduction of 1 + T_ring/T_sun. Arm held reverses the direction. Sun held with the arm driving gives an overdrive. An automatic gearbox gets several gears from one set by changing which member is held.'}</T>
            <T variant="small">{'The planets are idlers: their teeth decide what fits, but cancel out of the speed ratio.'}</T>
            <T variant="caption" tone="faint">
              {'One simple planet set at steady speed, with standard teeth of one module and no friction. In the working above, T_sun and T_ring are numbers of teeth, not torques.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="epicyclic" />
      </Stack>
    </Screen>
  );
}
