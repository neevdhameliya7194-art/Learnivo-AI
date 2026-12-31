import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { RCBEAM_EXAMPLES, fmtRcbeam, parseRcbeam, rcbeamLimit, solveRcbeam, type RcbeamFields, type RcbeamResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The cut face of the beam with its compression zone, and the strains beside it. */
function Section({ r }: { r: RcbeamResult }) {
  const { c } = useTheme();
  const { b, d, bars, dia } = r.input;
  const f = fmtRcbeam;
  const top = 26;
  const deep = 180;
  const wide = Math.min(118, Math.max(44, (b / d) * deep));
  const left = 72 - wide / 2;
  const Y = (v: number) => top + (v / d) * deep;
  const rad = Math.max(2.5, Math.min(((dia / b) * wide) / 2, (wide - 8) / bars / 2));
  const gap = bars > 1 ? (wide - 12 - 2 * rad) / (bars - 1) : 0;
  // Strains drawn to one scale; very long steel strains are cut at the edge.
  const steelStrain = (0.0035 * (d - r.used)) / r.used;
  const S = (e: number) => Math.min(64, e * 9000);
  const x0 = 204;
  return (
    <Svg width={300} height={244}>
      <G>
        <Rect x={left} y={top} width={wide} height={deep + 22} fill={c.cardAlt} stroke={c.text} strokeWidth={1.4} />
        <Rect x={left} y={top} width={wide} height={Y(r.used) - top} fill={c.secondary} fillOpacity={0.35} />
        <Line x1={left - 6} x2={x0 + 70} y1={Y(r.used)} y2={Y(r.used)} stroke={c.accent} strokeWidth={2} />
        <Line x1={left - 6} x2={left + wide + 8} y1={Y(r.limit)} y2={Y(r.limit)} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" />
        {Array.from({ length: bars }, (_, i) => (
          <Circle key={i} cx={bars === 1 ? 72 : left + 6 + rad + i * gap} cy={Y(d)} r={rad} fill={c.danger} />
        ))}
        <Line x1={x0} x2={x0} y1={top} y2={Y(d)} stroke={c.text} strokeWidth={1.4} />
        <Polygon points={`${x0},${Y(r.used)} ${x0},${top} ${x0 - S(0.0035)},${top}`} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.4} />
        <Polygon points={`${x0},${Y(r.used)} ${x0},${Y(d)} ${x0 + S(steelStrain)},${Y(d)}`} fill={c.danger} fillOpacity={0.25} stroke={c.danger} strokeWidth={1.4} />
        <SvgText x={72} y={16} fontSize={12} textAnchor="middle" fill={c.text}>
          cut face
        </SvgText>
        <SvgText x={x0} y={16} fontSize={12} textAnchor="middle" fill={c.text}>
          strain: 0.0035 at the top
        </SvgText>
        <SvgText x={x0 + 20} y={Y(d) + 18} fontSize={12} textAnchor="middle" fill={c.text}>
          {`${steelStrain.toFixed(4)} in the steel`}
        </SvgText>
        <SvgText x={296} y={Y(r.used) + 16} fontSize={12} textAnchor="end" fill={c.text}>
          {`${f(r.used)} mm`}
        </SvgText>
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof RcbeamFields; label: string }[] = [
  { key: 'b', label: 'Width b (mm)' },
  { key: 'd', label: 'Depth to steel d (mm)' },
  { key: 'bars', label: 'Number of bars' },
  { key: 'dia', label: 'Bar diameter (mm)' },
  { key: 'fck', label: 'Concrete fck (N/mm²)' },
  { key: 'fy', label: 'Steel fy: 250, 415, 500' },
  { key: 'need', label: 'Design moment (kN·m)' },
];
const START = RCBEAM_EXAMPLES[0]!.fields;

export default function RcbeamLab() {
  const { c } = useTheme();
  const [t, setT] = useState<RcbeamFields>(START);
  const parsed = parseRcbeam(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RcbeamResult>(() => solveRcbeam(parseRcbeam(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRcbeam(parsed.values));
  const r = last;
  const i = r.input;
  const f = fmtRcbeam;

  return (
    <Screen title="Reinforced concrete beam" subtitle="Concrete takes the push, steel takes the pull." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RCBEAM_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`rcb-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`rcb-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rcb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rcb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Inside the beam</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Beam ${f(i.b)} by ${f(i.d)} millimetres. The top ${f(r.used)} millimetres are pressed and the steel at the bottom is pulled.`} style={{ alignItems: 'center' }}>
              <Section r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="▮" label="concrete pressed together" />
              <LegendItem color={c.danger} mark="●" label="steel pulled" />
              <LegendItem color={c.accent} mark="—" label="neutral axis" />
              <LegendItem color={c.warning} mark="¦" label="its lowest place allowed" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <T variant="small" testID="rcb-steel">{`Steel: ${i.bars} × π × ${f(i.dia)}² ÷ 4 = ${f(r.steel)} mm².`}</T>
            <T variant="small" testID="rcb-axis">{`Neutral axis: 0.87 × ${i.fy} × ${f(r.steel)} ÷ (0.36 × ${f(i.fck)} × ${f(i.b)}) = ${f(r.axis)} mm below the top.`}</T>
            <T variant="small" testID="rcb-limit">{`Its limit for this steel: ${f(rcbeamLimit(i.fy))} × ${f(i.d)} = ${f(r.limit)} mm.${r.kind === 'over' ? ' The axis would be lower than this, so the limit is used.' : ''}`}</T>
            <T variant="small" testID="rcb-moment">{`Moment: 0.36 × ${f(i.fck)} × ${f(i.b)} × ${f(r.used)} × (${f(i.d)} − 0.42 × ${f(r.used)}) = ${f(r.moment)} kN·m. That is a force of ${f(r.force)} kN with a lever arm of ${f(r.lever)} mm.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Choosing the steel</T>
            <T variant="small" testID="rcb-wanted">
              {r.wanted === null ? `For ${f(i.need)} kN·m this section is too small: with steel at the bottom only it carries at most ${f(r.most)} kN·m. Make it deeper or use stronger concrete.` : `For ${f(i.need)} kN·m it needs ${f(Math.max(r.wanted, r.least))} mm² of steel${r.wanted < r.least ? ', the smallest amount the code allows' : ''}. You have ${f(r.steel)} mm².`}
            </T>
            <T variant="small" testID="rcb-least">{`Smallest amount: 0.85 × ${f(i.b)} × ${f(i.d)} ÷ ${i.fy} = ${f(r.least)} mm².${r.steel < r.least ? ' This beam has less.' : ''}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Concrete is weak when pulled, so below the neutral axis only the steel counts.'}</T>
            <T variant="small">{'A beam with little enough steel bends and cracks visibly before it fails. With too much steel the concrete crushes suddenly. That is why the code limits the depth of the neutral axis.'}</T>
            <T variant="small">{'Depth helps most: the largest moment grows with the square of the depth, but only in step with the width.'}</T>
            <T variant="caption" tone="faint">
              {'Bending only, by IS 456 (limit state). The factors 0.87 and 0.36 already include the safety margins for the materials. Shear, deflection, cover and bar spacing are not checked. This is for learning; real beams need a qualified engineer.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rcbeam" />
      </Stack>
    </Screen>
  );
}
