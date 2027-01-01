import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { CRITSPEED_EXAMPLES, fmtCritSpeed, parseCritSpeed, shaftInfluence, solveCritSpeed, type CritSpeedFields, type CritSpeedResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 320;
const X0 = 24;
const LEN = W - 2 * X0;

/** The shaft sagging under its discs, drawn much larger than life. */
function Shaft({ r }: { r: CritSpeedResult }) {
  const { c } = useTheme();
  const { span, discs } = r.input;
  const sag = (x: number) => discs.reduce((s, q) => s + shaftInfluence(x, q.at, span, r.stiffness) * q.mass, 0);
  const xs = Array.from({ length: 41 }, (_, i) => (i / 40) * span);
  const most = Math.max(...xs.map(sag));
  const px = (x: number) => X0 + (x / span) * LEN;
  const py = (x: number) => 52 + (26 * sag(x)) / most;
  const heavy = Math.max(...discs.map((d) => d.mass));
  return (
    <Svg width={W} height={132}>
      <G>
        <Line x1={X0} y1={52} x2={W - X0} y2={52} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 4" />
        <Path d={xs.map((x, i) => `${i ? 'L' : 'M'} ${px(x)} ${py(x)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={4} />
        {[X0, W - X0].map((x) => (
          <Path key={x} d={`M ${x} 56 L ${x - 9} 72 L ${x + 9} 72 Z`} fill={c.textMuted} />
        ))}
        {discs.map((d, i) => {
          const h = 14 + 16 * Math.sqrt(d.mass / heavy);
          return (
            <G key={d.at}>
              <Rect x={px(d.at) - 5} y={py(d.at) - h} width={10} height={2 * h} rx={3} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.5} />
              <SvgText x={px(d.at)} y={126} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {i + 1}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** All speeds on one line: the band to keep out of, the critical speed and the running speed. */
function SpeedLine({ r }: { r: CritSpeedResult }) {
  const { c } = useTheme();
  const max = 1.1 * Math.max(r.band[1], r.input.speed);
  const px = (n: number) => 8 + (n / max) * (W - 16);
  return (
    <Svg width={W} height={62}>
      <G>
        <Rect x={px(r.band[0])} y={18} width={px(r.band[1]) - px(r.band[0])} height={22} fill={c.danger} fillOpacity={0.22} stroke={c.danger} strokeWidth={1} />
        <Line x1={8} y1={40} x2={W - 8} y2={40} stroke={c.textMuted} strokeWidth={1.5} />
        <Line x1={px(r.exact)} y1={12} x2={px(r.exact)} y2={40} stroke={c.danger} strokeWidth={2.5} />
        <Path d={`M ${px(r.input.speed)} 40 l -6 -12 h 12 Z`} fill={c.accent} />
        <SvgText x={8} y={56} fontSize={11} fill={c.text}>
          0
        </SvgText>
        <SvgText x={W - 8} y={56} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtCritSpeed(Number(max.toPrecision(2)))} rpm`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = CRITSPEED_EXAMPLES[1]!.fields;
const same = (a: CritSpeedFields, b: CritSpeedFields) => JSON.stringify(a) === JSON.stringify(b);

export default function CritSpeedLab() {
  const { c } = useTheme();
  const [t, setT] = useState<CritSpeedFields>(START);
  const parsed = parseCritSpeed(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CritSpeedResult>(() => solveCritSpeed(parseCritSpeed(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCritSpeed(parsed.values));
  const r = last;
  const f = fmtCritSpeed;
  const speed = f(r.input.speed);
  const field = (key: keyof CritSpeedFields, label: string) => (
    <View style={{ flexBasis: 130, flexGrow: 1 }}>
      <Input label={label} value={t[key]} onChangeText={(x) => setT({ ...t, [key]: x })} keyboardType="decimal-pad" testID={`csp-${key}`} />
    </View>
  );

  return (
    <Screen title="Critical speed of a shaft" subtitle="At one speed a shaft bows out and shakes itself apart." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CRITSPEED_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={same(t, e.fields)} onPress={() => setT(e.fields)} testID={`csp-example-${i}`} />
              ))}
            </Row>
            <Input label="Discs: kg@metres from the left bearing" value={t.discs} onChangeText={(x) => setT({ ...t, discs: x })} autoCorrect={false} testID="csp-discs" />
            <Row wrap gap={space.sm}>
              {field('diameter', 'Diameter (mm)')}
              {field('span', 'Length (m)')}
              {field('modulus', 'E (GPa)')}
              {field('speed', 'Running speed (rpm)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="csp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="csp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Speeds: keep out of ${f(r.band[0])} to ${f(r.band[1])} rpm, critical ${f(r.exact)} rpm, running at ${speed} rpm.`} style={{ alignItems: 'center' }}>
              <SpeedLine r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="|" label="critical, with band" />
              <LegendItem color={c.accent} mark="▼" label="running speed" />
            </Row>
            <T variant="small" testID="csp-verdict">
              {`Keep out of ${f(r.band[0])} to ${f(r.band[1])} rpm. ${r.verdict === 'close' ? `At ${speed} rpm this shaft is too close to its critical speed.` : r.verdict === 'below' ? `At ${speed} rpm it runs safely below.` : `At ${speed} rpm it runs above, so it must pass the critical speed quickly each time it starts and stops.`}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Sag under the discs</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Shaft on two bearings with ${r.input.discs.length} ${r.input.discs.length === 1 ? 'disc' : 'discs'}, sagging most by about ${f(Math.max(...r.sag))} mm at a disc.`} style={{ alignItems: 'center' }}>
              <Shaft r={r} />
            </View>
            <MonoTable label="Sag of each disc" header={['', 'kg', 'sag mm', 'alone mm', 'alone rpm']} rows={r.input.discs.map((d, i) => [String(i + 1), String(d.mass), f(r.sag[i]!), f(r.alone[i]!.sag), f(r.alone[i]!.rpm)])} testID="csp-table" />
            <T variant="caption" tone="muted">{'The sag is drawn far larger than it is.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Adding the shaft itself</T>
            <T variant="small" testID="csp-shaft">
              {`The bare steel shaft (7850 kg/m³) would whirl at ${f(r.bare)} rpm. Dunkerley adds it as one more term: 1/N² = 1/${f(r.dunkerley)}² + 1/${f(r.bare)}², so N = ${f(r.withShaft)} rpm.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'one disc: ω = √(g/y)\nRayleigh: ω² = g Σmy / Σmy²\nDunkerley: 1/N² = Σ 1/Nᵢ²'}
            </T>
            <T variant="small">{'y is the static sag. A stiff shaft sags little, so its critical speed is high. Diameter counts most: twice as thick means four times the speed for the same discs.'}</T>
            <T variant="small">{'Above the critical speed the disc turns about its centre of mass and runs quietly again.'}</T>
            <T variant="caption" tone="faint">
              {'Round solid shaft, bearings that let the ends tilt, thin discs without gyroscopic effect, no damping. The band of 20% on each side is a common rule of thumb; follow the code for a real machine.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="critspeed" />
      </Stack>
    </Screen>
  );
}
