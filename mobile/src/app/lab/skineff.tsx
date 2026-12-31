import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { SKINEFF_EXAMPLES, fmtSkineff, parseSkineff, solveSkineff, type SkineffFields, type SkineffResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The wire cut across: the stronger the colour, the denser the current. */
function Cut({ r }: { r: SkineffResult }) {
  const { c } = useTheme();
  const n = r.profile.length - 1;
  const R = 74;
  const depth = r.depth / (r.input.dia / 2);
  return (
    <Svg width={170} height={160}>
      <G>
        {Array.from({ length: n }, (_, k) => {
          // Discs from the outside in, each on a clean background, so that no two tints overlap.
          const i = n - 1 - k;
          const size = ((i + 1) / n) * R;
          return (
            <G key={i}>
              <Circle cx={85} cy={80} r={size} fill={c.card} />
              <Circle cx={85} cy={80} r={size} fill={c.accent} fillOpacity={(r.profile[i]! + r.profile[i + 1]!) / 2} />
            </G>
          );
        })}
        <Circle cx={85} cy={80} r={R + 1} fill="none" stroke={c.text} strokeWidth={1.4} />
        {depth < 1 ? <Circle cx={85} cy={80} r={R * (1 - depth)} fill="none" stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" /> : null}
      </G>
    </Svg>
  );
}

/** Current density from the centre to the surface. */
function Profile({ r }: { r: SkineffResult }) {
  const { c } = useTheme();
  const a = r.input.dia / 2;
  const X = (p: number) => 44 + p * 236;
  const Y = (v: number) => 130 - v * 108;
  const n = r.profile.length - 1;
  const inner = 1 - r.depth / a;
  return (
    <Svg width={300} height={172}>
      <G>
        <Line x1={44} x2={284} y1={130} y2={130} stroke={c.text} strokeWidth={1.2} />
        <Line x1={44} x2={44} y1={14} y2={130} stroke={c.text} strokeWidth={1.2} />
        {inner > 0 ? <Line x1={X(inner)} x2={X(inner)} y1={14} y2={130} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" /> : null}
        <Polyline points={r.profile.map((v, i) => `${X(i / n)},${Y(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.8} />
        <SvgText x={38} y={26} fontSize={11} textAnchor="end" fill={c.text}>
          100%
        </SvgText>
        <SvgText x={38} y={134} fontSize={11} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={44} y={146} fontSize={11} textAnchor="middle" fill={c.text}>
          centre
        </SvgText>
        <SvgText x={284} y={146} fontSize={11} textAnchor="end" fill={c.text}>
          {`surface, ${fmtSkineff(a)} mm`}
        </SvgText>
        <SvgText x={164} y={166} fontSize={12} textAnchor="middle" fill={c.text}>
          current density
        </SvgText>
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof SkineffFields; label: string }[] = [
  { key: 'dia', label: 'Wire diameter (mm)' },
  { key: 'khz', label: 'Frequency (kHz)' },
  { key: 'rho', label: 'Resistivity (nΩ·m)' },
  { key: 'mu', label: 'Relative permeability' },
];
const START = SKINEFF_EXAMPLES[0]!.fields;

export default function SkinEffectLab() {
  const { c } = useTheme();
  const [t, setT] = useState<SkineffFields>(START);
  const parsed = parseSkineff(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SkineffResult>(() => solveSkineff(parseSkineff(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSkineff(parsed.values));
  const r = last;
  const i = r.input;
  const f = fmtSkineff;

  return (
    <Screen title="Skin effect" subtitle="The faster the current changes, the closer it stays to the surface of the wire." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SKINEFF_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`ske-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`ske-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ske-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ske-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the current flows</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`The wire cut across. Current density at the centre as a percentage of the surface: ${f(100 * r.centre)}.`} style={{ alignItems: 'center' }}>
              <Cut r={r} />
              <Profile r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▮" label="current density" />
              <LegendItem color={c.warning} mark="¦" label="one skin depth below the surface" />
            </Row>
            <T variant="small" testID="ske-centre">{`At the centre the current density is ${r.centre < 1e-6 ? 'almost 0' : `${f(100 * r.centre)}%`}${r.centre < 1e-6 ? '' : ' of the value at the surface'}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The working</T>
            <T variant="small" testID="ske-depth">{`δ = √(ρ ÷ (π·f·µ)) = ${f(r.depth)} mm. The radius is ${f(i.dia / 2 / r.depth)} skin depths.`}</T>
            <T variant="small" testID="ske-rdc">{`DC resistance: ρ ÷ area = ${f(r.rdc)} mΩ for each metre.`}</T>
            <T variant="small" testID="ske-rac">{`AC resistance (exact): ${f(r.ratio)} × ${f(r.rdc)} = ${f(r.rac)} mΩ for each metre.`}</T>
            <T variant="small" testID="ske-tube">{r.tube === 1 ? 'Quick estimate: the skin depth is not smaller than the radius, so use the whole wire.' : `Quick estimate: all the current in a tube one skin depth thick gives ${f(r.tube)} times the DC resistance.`}</T>
            <T variant="small" testID="ske-strand">{`At this frequency, strands up to about 2δ = ${f(2 * r.depth)} mm thick are used well.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The changing magnetic field inside the wire pushes the current outwards. The skin depth falls with the square root of the frequency: four times the frequency halves it.'}</T>
            <T variant="small">{'At high frequency a wire twice as thick has about half the AC resistance, not a quarter, because only its surface is used. A hollow tube is then almost as good as a solid bar.'}</T>
            <T variant="small">{'Litz wire is many thin insulated strands woven together, so that each one takes the same share of the current.'}</T>
            <T variant="caption" tone="faint">
              {'One long straight round wire, far from others. Wires close together also disturb each other (proximity effect), which is not counted. Constant permeability: real steel changes with the current. Resistivity rises with temperature.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="skineff" />
      </Stack>
    </Screen>
  );
}
