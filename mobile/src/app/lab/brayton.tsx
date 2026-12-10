import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { parseBrayton, showBrayton, solveBrayton, type BraytonResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Ideal cycle', t1: '300', t3: '1300', rp: '10', etaC: '100', etaT: '100' },
  { label: 'Real machine', t1: '300', t3: '1300', rp: '10', etaC: '85', etaT: '90' },
  { label: 'Too lossy to run', t1: '300', t3: '700', rp: '30', etaC: '60', etaT: '60' },
];

/** Net work against pressure ratio, with the chosen ratio and the best one marked. */
function Curve({ r, width }: { r: BraytonResult; width: number }) {
  const { c } = useTheme();
  const h = 150;
  const top = Math.max(1, ...r.curve.map((p) => p.wnet));
  const bottom = Math.min(0, ...r.curve.map((p) => p.wnet));
  const X = (rp: number) => 12 + ((rp - 1) / 39) * (width - 24);
  const Y = (w: number) => 10 + ((top - w) / (top - bottom)) * (h - 20);
  const pts = r.curve.map((p) => `${X(p.rp).toFixed(1)},${Y(p.wnet).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={12} y1={Y(0)} x2={width - 12} y2={Y(0)} stroke={c.textFaint} strokeWidth={1} />
      {r.bestWnet > 0 ? <Line x1={X(r.bestRp)} y1={8} x2={X(r.bestRp)} y2={h - 8} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4 3" /> : null}
      <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      <Circle cx={X(r.input.rp)} cy={Y(r.wnet)} r={5} fill={c.text} />
    </Svg>
  );
}

export default function BraytonLab() {
  const { c } = useTheme();
  const [t1, setT1] = useState(EXAMPLES[0]!.t1);
  const [t3, setT3] = useState(EXAMPLES[0]!.t3);
  const [rp, setRp] = useState(EXAMPLES[0]!.rp);
  const [etaC, setEtaC] = useState(EXAMPLES[0]!.etaC);
  const [etaT, setEtaT] = useState(EXAMPLES[0]!.etaT);
  const [width, setWidth] = useState(320);
  const parsed = parseBrayton(t1, t3, rp, etaC, etaT);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BraytonResult>(() => solveBrayton(parseBrayton('300', '1300', '10', '100', '100').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBrayton(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 96 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Brayton cycle" subtitle="The gas-turbine cycle step by step: temperatures, compressor and turbine work, efficiency and the best pressure ratio." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={t1 === e.t1 && t3 === e.t3 && rp === e.rp && etaC === e.etaC && etaT === e.etaT}
                  onPress={() => {
                    setT1(e.t1);
                    setT3(e.t3);
                    setRp(e.rp);
                    setEtaC(e.etaC);
                    setEtaT(e.etaT);
                  }}
                  testID={`br-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Inlet T1 (K)', t1, setT1, 'br-t1')}
              {field('Turbine inlet T3 (K)', t3, setT3, 'br-t3')}
              {field('Pressure ratio', rp, setRp, 'br-rp')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Compressor efficiency %', etaC, setEtaC, 'br-etac')}
              {field('Turbine efficiency %', etaT, setEtaT, 'br-etat')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="br-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="br-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="The four states"
              header={['State', 'Where', 'T (K)']}
              rows={[
                ['1', 'Compressor inlet', showBrayton(r.input.t1)],
                ['2', 'Compressor exit', showBrayton(r.t2)],
                ['3', 'Turbine inlet', showBrayton(r.input.t3)],
                ['4', 'Turbine exit', showBrayton(r.t4)],
              ]}
              testID="br-states"
            />
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="br-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Net work against pressure ratio</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Net work for pressure ratios 1 to 40 at these temperatures and efficiencies. Yours: ${showBrayton(r.wnet)} kJ/kg at ${showBrayton(r.input.rp)}.`}>
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Net work, kJ/kg" />
              <LegendItem color={c.secondary} mark="|" label="Most net work" />
              <LegendItem color={c.text} mark="●" label="Your ratio" />
            </Row>
            <T variant="small" tone="muted" testID="br-best">
              {r.bestWnet > 0
                ? `The most net work, ${showBrayton(r.bestWnet)} kJ/kg, comes at a pressure ratio of about ${showBrayton(r.bestRp)}. Raising the ratio further keeps improving the ideal efficiency but shrinks the work per kg of air.`
                : 'At these temperatures and efficiencies no pressure ratio gives positive net work.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Ideal Brayton efficiency depends only on the pressure ratio: η = 1 − 1 ÷ rp^((γ−1)/γ). Hotter turbine inlets give more net work per kg.'}</T>
            <T variant="small">{'The back-work ratio is high in gas turbines (often 40 to 60%), so small compressor and turbine losses cut the net work and efficiency sharply.'}</T>
            <T variant="caption" tone="faint">
              {'Air as a perfect gas with γ = 1.4 and cp = 1.005 kJ/(kg·K), no pressure losses, no fuel mass. Regeneration, reheat and intercooling are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="brayton" />
      </Stack>
    </Screen>
  );
}
