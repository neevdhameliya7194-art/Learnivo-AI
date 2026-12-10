import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { parseThevenin, showOhms, solveThevenin, type TheveninResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook values', vs: '12', r1: '4', r2: '12', r3: '2', rl: '5' },
  { label: 'Kilo-ohm divider', vs: '10', r1: '1000', r2: '2200', r3: '470', rl: '1000' },
  { label: 'No series resistor', vs: '5', r1: '10', r2: '10', r3: '0', rl: '3' },
] as const;

/** Load power against RL from 0 to 4·Rth, with the peak at RL = Rth and the chosen RL marked. */
function PowerCurve({ r, width }: { r: TheveninResult; width: number }) {
  const { c } = useTheme();
  const h = 140;
  const maxR = r.curve[r.curve.length - 1]!.rl;
  const x = (v: number) => 10 + (Math.min(v, maxR) / maxR) * (width - 20);
  const y = (p: number) => h - 10 - (p / r.pmax) * (h - 24);
  const pts = r.curve.map((p) => `${x(p.rl).toFixed(1)},${y(p.p).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={10} y1={h - 10} x2={width - 10} y2={h - 10} stroke={c.textFaint} strokeWidth={1} />
      <Line x1={x(r.rth)} y1={8} x2={x(r.rth)} y2={h - 10} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3 3" />
      <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      {r.input.rl <= maxR ? <Circle cx={x(r.input.rl)} cy={y(r.pl)} r={5} fill={c.text} /> : null}
    </Svg>
  );
}

export default function TheveninLab() {
  const { c } = useTheme();
  const [vs, setVs] = useState<string>(EXAMPLES[0].vs);
  const [r1, setR1] = useState<string>(EXAMPLES[0].r1);
  const [r2, setR2] = useState<string>(EXAMPLES[0].r2);
  const [r3, setR3] = useState<string>(EXAMPLES[0].r3);
  const [rl, setRl] = useState<string>(EXAMPLES[0].rl);
  const [width, setWidth] = useState(320);
  const parsed = parseThevenin(vs, r1, r2, r3, rl);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TheveninResult>(() => solveThevenin(parseThevenin('12', '4', '12', '2', '5').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveThevenin(parsed.values));
  const res = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Thévenin and Norton" subtitle="Reduce a source and resistor network to one source and one resistor, then find the load current and the maximum power transfer." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={vs === e.vs && r1 === e.r1 && r2 === e.r2 && r3 === e.r3 && rl === e.rl}
                  onPress={() => {
                    setVs(e.vs);
                    setR1(e.r1);
                    setR2(e.r2);
                    setR3(e.r3);
                    setRl(e.rl);
                  }}
                  testID={`th-example-${i}`}
                />
              ))}
            </Row>
            <T variant="caption" tone="muted" style={{ fontFamily: 'monospace' }} testID="th-circuit">
              {'Vs ─ R1 ─┬─ R3 ─ A\n         R2        RL\n─────────┴──────── B'}
            </T>
            <Row wrap gap={space.sm}>
              {field('Source Vs (V)', vs, setVs, 'th-vs')}
              {field('R1 (Ω)', r1, setR1, 'th-r1')}
              {field('R2 (Ω)', r2, setR2, 'th-r2')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('R3 (Ω, 0 allowed)', r3, setR3, 'th-r3')}
              {field('Load RL (Ω)', rl, setRl, 'th-rl')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="th-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="th-answer" accessibilityLiveRegion="polite">
              {res.answer}
            </T>
            <Stack gap={space.xs}>
              {res.lines.map((line, i) => (
                <T key={i} variant="small" testID="th-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Power in the load</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Load power against load resistance from 0 to ${showOhms(4 * res.rth)}. It peaks when RL equals Rth, ${showOhms(res.rth)}.`}>
              <PowerCurve r={res} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="PL against RL (0 to 4 Rth)" />
              <LegendItem color={c.secondary} mark="|" label="RL = Rth" />
              <LegendItem color={c.text} mark="●" label="Your RL" />
            </Row>
            <T variant="small" tone="muted" testID="th-efficiency">
              {`At maximum power only half the source's power reaches the load (50% efficiency). With RL = ${showOhms(res.input.rl)}, the load gets ${((res.pl / res.pmax) * 100).toFixed(1)}% of that maximum.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Vth is the open-circuit voltage at A–B. Rth is the resistance seen from A–B with voltage sources replaced by wires (and current sources by gaps).'}</T>
            <T variant="small">{'The Norton equivalent is a current source In = Vth ÷ Rth in parallel with the same Rth. Both give the same current in any load.'}</T>
            <T variant="caption" tone="faint">
              {'One fixed circuit shape with ideal DC parts: source, R1 in series, R2 across, R3 in series to the terminals. Values to 4 significant figures. Dependent sources and AC are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="thevenin" />
      </Stack>
    </Screen>
  );
}
