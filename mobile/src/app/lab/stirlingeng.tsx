import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { STIRLING_EXAMPLES, STIRLING_GASES, fmtStirling, parseStirlingEng, solveStirlingEng, type StirlingEngFields, type StirlingEngResult, type StirlingGas } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 320;
const H = 230;

/** The four processes on a pressure–volume diagram; the current one is drawn thick. */
function Loop({ r, step }: { r: StirlingEngResult; step: number }) {
  const { c } = useTheme();
  const [one, two, three, four] = r.states;
  const px = (v: number) => 48 + ((v - two.v) / (one.v - two.v)) * 230;
  const py = (p: number) => 200 - (p / three.p) * 170;
  const curve = (from: { v: number; p: number }, to: { v: number }) =>
    Array.from({ length: 41 }, (_, i) => {
      const v = from.v + ((to.v - from.v) * i) / 40;
      return `${i ? 'L' : 'M'} ${px(v).toFixed(1)} ${py((from.p * from.v) / v).toFixed(1)}`;
    }).join(' ');
  const up = `M ${px(two.v)} ${py(two.p)} L ${px(three.v)} ${py(three.p)}`;
  const down = `M ${px(four.v)} ${py(four.p)} L ${px(one.v)} ${py(one.p)}`;
  const paths = [curve(one, two), up, curve(three, four), down];
  const colors = [c.secondary, c.warning, c.danger, c.warning];
  const labels = [
    { x: px(one.v) + 12, y: py(one.p) + 4 },
    { x: px(two.v) - 14, y: py(two.p) + 4 },
    { x: px(three.v) - 14, y: py(three.p) + 4 },
    { x: px(four.v) + 12, y: py(four.p) + 4 },
  ];
  return (
    <Svg width={W} height={H}>
      <G>
        <Path d={`${curve(three, four)} L ${px(one.v)} ${py(one.p)} ${curve(one, two).replace('M', 'L')} Z`} fill={c.accent} fillOpacity={0.12} />
        <Line x1={24} y1={200} x2={W - 8} y2={200} stroke={c.textMuted} strokeWidth={1.5} />
        <Line x1={24} y1={200} x2={24} y2={12} stroke={c.textMuted} strokeWidth={1.5} />
        {paths.map((d, i) => (
          <Path key={i} d={d} fill="none" stroke={colors[i]} strokeWidth={i === step ? 5 : 2} strokeDasharray={i % 2 ? '6 4' : undefined} />
        ))}
        {r.states.map((q, i) => (
          <G key={i}>
            <Circle cx={px(q.v)} cy={py(q.p)} r={4} fill={c.text} />
            <SvgText x={labels[i]!.x} y={labels[i]!.y} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {i + 1}
            </SvgText>
          </G>
        ))}
        <SvgText x={W - 8} y={218} fontSize={12} textAnchor="end" fill={c.text}>
          volume
        </SvgText>
        <SvgText x={30} y={18} fontSize={12} fill={c.text}>
          pressure
        </SvgText>
      </G>
    </Svg>
  );
}

const START = STIRLING_EXAMPLES[0]!.fields;

export default function StirlingEngLab() {
  const { c } = useTheme();
  const [t, setT] = useState<StirlingEngFields>(START);
  const parsed = parseStirlingEng(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StirlingEngResult>(() => solveStirlingEng(parseStirlingEng(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStirlingEng(parsed.values));
  const r = last;
  const f = fmtStirling;
  const { ratio, regen } = r.input;
  const [Th, Tc] = [r.states[2].T, r.states[0].T];
  const s = useStepper(4, JSON.stringify(r.input));
  const notes = [
    `1→2: the cold gas (${f(Tc)} K) is squeezed to 1/${f(ratio)} of its volume and gives ${f(r.rejected)} kJ/kg to the cooler.`,
    `2→3: at constant volume the gas warms from ${f(Tc)} to ${f(Th)} K. It needs ${f(r.warming)} kJ/kg: ${f(r.returned)} from the regenerator, ${f(r.warming - r.returned)} from the burner.`,
    `3→4: the hot gas (${f(Th)} K) expands, pushes the piston and takes ${f(r.expansion)} kJ/kg from the burner.`,
    `4→1: at constant volume the gas cools. ${f(r.warming)} kJ/kg flow out, and the regenerator keeps ${f(regen)}% of that for the next cycle.`,
  ];
  const field = (key: 'hot' | 'cold' | 'ratio' | 'regen' | 'pressure', label: string) => (
    <View style={{ flexBasis: 130, flexGrow: 1 }}>
      <Input label={label} value={t[key]} onChangeText={(x) => setT({ ...t, [key]: x })} keyboardType={key === 'cold' ? 'default' : 'decimal-pad'} testID={`ste-${key}`} />
    </View>
  );
  const shares = [0, 50, 80, 90, 100];

  return (
    <Screen title="Stirling engine" subtitle="The heat stays outside, and a wire pack remembers it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {STIRLING_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`ste-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('hot', 'Hot side (°C)')}
              {field('cold', 'Cold side (°C)')}
              {field('ratio', 'Volume ratio')}
              {field('regen', 'Regenerator (%)')}
              {field('pressure', 'Pressure at 1 (kPa)')}
            </Row>
            <Row wrap gap={space.xs}>
              {(Object.keys(STIRLING_GASES) as StirlingGas[]).map((k) => (
                <Chip key={k} label={STIRLING_GASES[k].label} selected={t.gas === k} onPress={() => setT({ ...t, gas: k })} testID={`ste-gas-${k}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ste-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ste-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One cycle</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Pressure–volume loop with pressures ${r.states.map((q) => f(q.p)).join(', ')} kPa at points 1 to 4. The area inside is the work.`} style={{ alignItems: 'center' }}>
              <Loop r={r} step={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="—" label="hot expansion" />
              <LegendItem color={c.secondary} mark="—" label="cold compression" />
              <LegendItem color={c.warning} mark="- -" label="constant volume" />
            </Row>
            <StepControls s={s} note={notes[s.index]!} />
            <MonoTable label="State of the gas at each point" header={['', 'kPa', 'm³/kg', 'K']} rows={r.states.map((q, i) => [String(i + 1), f(q.p), f(q.v), f(q.T)])} testID="ste-table" />
            <T variant="small" testID="ste-mep">{`Mean effective pressure: ${f(r.mep)} kPa.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What the regenerator is worth</T>
            <MonoTable label="Efficiency for five regenerators" header={['gives back', 'efficiency']} rows={shares.map((e) => [`${e}%`, `${f((100 * r.work) / (r.expansion + r.warming * (1 - e / 100)))}%`])} testID="ste-shares" />
            <T variant="small" testID="ste-why">{`Without one the burner must supply all ${f(r.warming)} kJ/kg of step 2→3 on top of the ${f(r.expansion)} kJ/kg of the expansion. The work stays ${f(r.work)} kJ/kg either way.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'w = R (Th − Tc) ln r\nq = R Th ln r + (1 − ε) cv (Th − Tc)\nε = 1: efficiency = 1 − Tc/Th'}
            </T>
            <T variant="small">{'The heat comes from outside, so anything hot will do: sunlight, waste heat or wood. Run backwards, the same machine is a refrigerator for very low temperatures.'}</T>
            <T variant="small">{'A higher start pressure gives more power from the same size, but not a better efficiency.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal gas with constant specific heats, no friction, no dead volume, and pistons that stop and start at the right moments. Real engines stay well below the ideal efficiency. 0 °C is taken as 273 K.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stirlingeng" />
      </Stack>
    </Screen>
  );
}
