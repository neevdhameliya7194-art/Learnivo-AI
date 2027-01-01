import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { AMPCLASS_KINDS, ampClassShow, parseAmpClass, solveAmpClass, type AmpClassResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Class B, full swing', kind: 'pushpull', vcc: '12', rl: '8', vp: '12' },
  { label: 'Class B, half swing', kind: 'pushpull', vcc: '12', rl: '8', vp: '6' },
  { label: 'Class A, series-fed', kind: 'series', vcc: '20', rl: '20', vp: '10' },
  { label: 'Class A, transformer', kind: 'transformer', vcc: '10', rl: '8', vp: '10' },
];

function Chart({ r, width }: { r: AmpClassResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const h = 200;
  const left = 40;
  const bottom = 28;
  const pw = w - left - 10;
  const ph = h - bottom - 12;
  const top = Math.max(...r.curve.map((p) => Math.max(p.pdc, p.pout, p.pd)), 1e-9);
  const x = (vp: number) => left + (r.vpMax > 0 ? (vp / r.vpMax) * pw : 0);
  const y = (p: number) => 12 + ph - (p / top) * ph;
  const line = (key: 'pdc' | 'pout' | 'pd') => r.curve.map((p) => `${x(p.vp).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={12} x2={left} y2={12 + ph} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={12 + ph} x2={left + pw} y2={12 + ph} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={left - 4} y={16} fontSize={10} textAnchor="end" fill={c.text}>
          {`${ampClassShow(top)} W`}
        </SvgText>
        <SvgText x={left - 4} y={12 + ph} fontSize={10} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + pw} y={h - 6} fontSize={10} textAnchor="end" fill={c.text}>
          {`Vp = ${ampClassShow(r.vpMax)} V`}
        </SvgText>
        <SvgText x={left} y={h - 6} fontSize={10} fill={c.text}>
          Vp = 0
        </SvgText>
        <Polyline points={line('pdc')} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Polyline points={line('pout')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Polyline points={line('pd')} fill="none" stroke={c.danger} strokeWidth={2} strokeDasharray="5,3" />
        <Line x1={x(r.input.vp)} y1={12} x2={x(r.input.vp)} y2={12 + ph} stroke={c.text} strokeWidth={1} strokeDasharray="2,3" />
        <Circle cx={x(r.input.vp)} cy={y(r.pout)} r={4} fill={c.accent} />
        <Circle cx={x(r.input.vp)} cy={y(r.pdc)} r={4} fill={c.secondary} />
        <Circle cx={x(r.input.vp)} cy={y(r.pd)} r={4} fill={c.danger} />
      </G>
    </Svg>
  );
}

export default function AmpClassLab() {
  const { c } = useTheme();
  const [kind, setKind] = useState(EXAMPLES[0]!.kind);
  const [vcc, setVcc] = useState(EXAMPLES[0]!.vcc);
  const [rl, setRl] = useState(EXAMPLES[0]!.rl);
  const [vp, setVp] = useState(EXAMPLES[0]!.vp);
  const [width, setWidth] = useState(320);
  const parsed = parseAmpClass(kind, vcc, rl, vp);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AmpClassResult>(() => solveAmpClass(parseAmpClass(EXAMPLES[0]!.kind, EXAMPLES[0]!.vcc, EXAMPLES[0]!.rl, EXAMPLES[0]!.vp).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAmpClass(parsed.values));
  const r = last;
  const b = r.input.kind === 'pushpull';

  return (
    <Screen title="Amplifier efficiency: class A and B" subtitle="Where the supply power goes in a power amplifier: output to the load, heat in the transistors, and why class B push-pull beats class A." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && vcc === e.vcc && rl === e.rl && vp === e.vp}
                  onPress={() => {
                    setKind(e.kind);
                    setVcc(e.vcc);
                    setRl(e.rl);
                    setVp(e.vp);
                  }}
                  testID={`ac2-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {AMPCLASS_KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => setKind(k.id)} testID={`ac2-kind-${k.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Supply Vcc (V)" value={vcc} onChangeText={setVcc} keyboardType="decimal-pad" testID="ac2-vcc" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Load RL (Ω)" value={rl} onChangeText={setRl} keyboardType="decimal-pad" testID="ac2-rl" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Peak output Vp (V)" value={vp} onChangeText={setVp} keyboardType="decimal-pad" testID="ac2-vp" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ac2-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ac2-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Powers and currents"
              header={['Quantity', 'Value']}
              rows={[
                ['Largest Vp before clipping', `${ampClassShow(r.vpMax)} V`],
                [b ? 'Quiescent current' : 'Quiescent current ICQ', b ? '0 (biased at cut-off)' : `${ampClassShow(r.icq)} A`],
                ['Peak load current Vp/RL', `${ampClassShow(r.ip)} A`],
                ['Output power Pout', `${ampClassShow(r.pout)} W`],
                ['Supply power Pdc', `${ampClassShow(r.pdc)} W`],
                [b ? 'Heat in both transistors' : 'Heat in the transistor', `${ampClassShow(r.pd)} W`],
                ['Efficiency η', `${ampClassShow(r.eff * 100)}%`],
              ]}
              testID="ac2-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Power against the size of the output</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chart from Vp = 0 to ${ampClassShow(r.vpMax)} V. ${b ? 'Supply power grows in a straight line with Vp' : 'Supply power stays the same at every Vp'}; output power grows with Vp squared; transistor heat is largest at ${ampClassShow(r.vpWorst)} V (${ampClassShow(r.pdWorst)} W). The marked points are at Vp = ${ampClassShow(r.input.vp)} V.`}
            >
              <Chart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="Supply Pdc" />
              <LegendItem color={c.accent} mark="—" label="Output Pout" />
              <LegendItem color={c.danger} mark="- -" label="Transistor heat" />
            </Row>
            <T variant="small">
              {b
                ? 'In class B the supply current follows the signal, so a quiet amplifier draws almost nothing. The heat peaks part-way, at Vp = 2Vcc/π, not at full output.'
                : 'In class A the supply current is the same with or without a signal, so the transistor runs hottest when the amplifier is silent.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Pout = Vp²/(2RL) = Vrms²/RL\nClass A series-fed: Pdc = Vcc²/(2RL)   η ≤ 25%\nClass A transformer: Pdc = Vcc²/RL    η ≤ 50%\nClass B push-pull: Pdc = 2VccVp/(πRL) η = πVp/(4Vcc) ≤ 78.5%\nClass B worst heat: 2Vcc²/(π²RL) at Vp = 2Vcc/π'}
            </T>
            <T variant="small">{'η is a ratio of AC output to DC input. Choosing transistors for class B, use the worst heat (about 0.4 of the largest output power for both together), not the heat at full output.'}</T>
            <T variant="caption" tone="faint">{'Ideal transistors are assumed: no saturation voltage, no crossover distortion (class B with no bias), no transformer losses. Real amplifiers fall short of these maxima; class AB adds a small bias to remove crossover distortion.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="ampclass" />
      </Stack>
    </Screen>
  );
}
