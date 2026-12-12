import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Text as SvgText } from 'react-native-svg';
import { parsePfc, pfcFarads, sig4, solvePfc, type PfcResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  phases: '1' | '3';
  p: string;
  pf1: string;
  pf2: string;
  v: string;
  f: string;
}

const EXAMPLES: Example[] = [
  { label: 'Motor, 230 V', phases: '1', p: '5', pf1: '0.7', pf2: '0.95', v: '230', f: '50' },
  { label: 'Factory, 400 V', phases: '3', p: '100', pf1: '0.75', pf2: '0.95', v: '400', f: '50' },
  { label: 'To unity', phases: '1', p: '10', pf1: '0.8', pf2: '1', v: '230', f: '50' },
  { label: '60 Hz plant', phases: '3', p: '250', pf1: '0.65', pf2: '0.9', v: '480', f: '60' },
];

/** Power triangles before (S1) and after (S2) correction; the capacitors remove Qc from Q1. */
function Triangles({ r, width }: { r: PfcResult; width: number }) {
  const { c } = useTheme();
  const h = 230;
  const left = 16;
  const right = 110;
  const top = 16;
  const bottom = 30;
  const sc = Math.min((width - left - right) / r.input.p, (h - top - bottom) / r.q1);
  const ox = left;
  const oy = h - bottom;
  const ax = ox + r.input.p * sc;
  const y1 = oy - r.q1 * sc;
  const y2 = oy - r.q2 * sc;
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={ox} y1={oy} x2={ax} y2={oy} stroke={c.text} strokeWidth={2.5} />
        <SvgText x={(ox + ax) / 2} y={oy + 18} fontSize={11} fill={c.text} textAnchor="middle">
          {`P = ${sig4(r.input.p)} kW`}
        </SvgText>
        <Line x1={ox} y1={oy} x2={ax} y2={y1} stroke={c.secondary} strokeWidth={2.5} />
        <Line x1={ox} y1={oy} x2={ax} y2={y2} stroke={c.accent} strokeWidth={2.5} />
        <Line x1={ax} y1={oy} x2={ax} y2={y2} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 3" />
        <Line x1={ax} y1={y2} x2={ax} y2={y1} stroke={c.warning} strokeWidth={5} />
        <SvgText x={ax + 8} y={(y1 + y2) / 2 + 4} fontSize={11} fill={c.text}>
          {`Qc = ${sig4(r.qc)} kVAR`}
        </SvgText>
        <SvgText x={ax + 8} y={y1 + 4} fontSize={11} fill={c.text}>
          {`Q1 = ${sig4(r.q1)}`}
        </SvgText>
        {r.q2 * sc > 14 ? (
          <SvgText x={ax + 8} y={y2 + 12} fontSize={11} fill={c.text}>
            {`Q2 = ${sig4(r.q2)}`}
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

export default function PfcLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [phases, setPhases] = useState<'1' | '3'>(e0.phases);
  const [p, setP] = useState(e0.p);
  const [pf1, setPf1] = useState(e0.pf1);
  const [pf2, setPf2] = useState(e0.pf2);
  const [v, setV] = useState(e0.v);
  const [f, setF] = useState(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parsePfc(phases, p, pf1, pf2, v, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PfcResult>(() => solvePfc(parsePfc(e0.phases, e0.p, e0.pf1, e0.pf2, e0.v, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePfc(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setPhases(e.phases);
    setP(e.p);
    setPf1(e.pf1);
    setPf2(e.pf2);
    setV(e.v);
    setF(e.f);
  };
  const three = r.input.phases === 3;

  return (
    <Screen title="Power factor correction" subtitle="Capacitors across a lagging load supply part of its reactive power, so the line carries less current for the same real power." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={phases === e.phases && p === e.p && pf1 === e.pf1 && pf2 === e.pf2 && v === e.v && f === e.f}
                  onPress={() => apply(e)}
                  testID={`pfc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Single-phase" selected={phases === '1'} onPress={() => setPhases('1')} testID="pfc-phase-1" />
              <Chip label="Three-phase" selected={phases === '3'} onPress={() => setPhases('3')} testID="pfc-phase-3" />
            </Row>
            <Input label="Load power P (kW)" value={p} onChangeText={setP} keyboardType="decimal-pad" testID="pfc-p" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Present pf (lagging)" value={pf1} onChangeText={setPf1} keyboardType="decimal-pad" testID="pfc-pf1" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Target pf" value={pf2} onChangeText={setPf2} keyboardType="decimal-pad" testID="pfc-pf2" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label={phases === '3' ? 'Line voltage (V)' : 'Voltage (V)'} value={v} onChangeText={setV} keyboardType="decimal-pad" testID="pfc-v" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Frequency (Hz)" value={f} onChangeText={setF} keyboardType="decimal-pad" testID="pfc-f" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pfc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pfc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="pfc-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Power triangles</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Power triangles: P ${sig4(r.input.p)} kW; before, Q ${sig4(r.q1)} kVAR and S ${sig4(r.s1)} kVA; after, Q ${sig4(r.q2)} kVAR and S ${sig4(r.s2)} kVA; capacitors supply ${sig4(r.qc)} kVAR.`}
            >
              <Triangles r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="╱" label={`S1 = ${sig4(r.s1)} kVA, φ1 = ${sig4((r.phi1 * 180) / Math.PI)}°`} />
              <LegendItem color={c.accent} mark="╱" label={`S2 = ${sig4(r.s2)} kVA, φ2 = ${sig4((r.phi2 * 180) / Math.PI)}°`} />
              <LegendItem color={c.warning} mark="┃" label="Qc from the capacitors" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Before and after</T>
            <MonoTable
              label="Supply figures before and after correction"
              header={['Quantity', 'Before', 'After']}
              rows={[
                ['pf', String(r.input.pf1), String(r.input.pf2)],
                ['Q (kVAR)', sig4(r.q1), sig4(r.q2)],
                ['S (kVA)', sig4(r.s1), sig4(r.s2)],
                ['Line I (A)', sig4(r.i1), sig4(r.i2)],
              ]}
              testID="pfc-table"
            />
            <MonoTable
              label="Capacitance needed"
              header={['Connection', 'C']}
              rows={three ? [['Delta, per phase', pfcFarads(r.cDelta!)], ['Star, per phase', pfcFarads(r.cStar!)]] : [['Across the load', pfcFarads(r.c)]]}
              testID="pfc-caps"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Qc = P(tan φ1 − tan φ2). Real power P does not change; only the reactive power drawn from the supply does, so S and the line current fall.'}</T>
            <T variant="small">{'C = Qc / (2πf V²) for one capacitor at voltage V. In a three-phase delta bank each capacitor sees the line voltage, in star only V/√3, so star needs three times the capacitance (but lower-voltage capacitors).'}</T>
            <T variant="small">{'Less current means smaller cables, lower I²R losses, better voltage regulation and no low-pf penalty on the bill. Going right to unity rarely pays: the last few kVAR cost the most for the least gain.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal lossless capacitors on a sinusoidal supply at fixed voltage, with a lagging (inductive) load that does not change. Harmonics, capacitor losses and switching steps are ignored; over-correction would make the pf leading.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pfc" />
      </Stack>
    </Screen>
  );
}
