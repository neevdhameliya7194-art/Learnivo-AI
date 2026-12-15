import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { fmtHydJump, JUMP_TYPE_INFO, parseHydJump, solveHydJump, specificEnergy, type HydJumpResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { b: string; Q: string; y1: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Steady jump, q = 2 m²/s', f: { b: '1', Q: '2', y1: '0.25' } },
  { label: 'Spillway apron, 4 m wide', f: { b: '4', Q: '18', y1: '0.5' } },
  { label: 'Weak jump', f: { b: '1', Q: '0.5', y1: '0.2' } },
  { label: 'Undular jump', f: { b: '1', Q: '0.5', y1: '0.25' } },
  { label: 'Subcritical: no jump', f: { b: '2', Q: '3', y1: '1.5' } },
];

const f4 = fmtHydJump;

/** Side view of the channel: shallow fast flow, the roller, deep slow flow. */
function Profile({ r, width }: { r: HydJumpResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const bed = 128;
  const depthMax = Math.max(r.y2, r.input.y1, r.yc) * 1.15;
  const s = 100 / depthMax;
  const x1 = w * 0.38;
  const x2 = w * 0.62;
  const top1 = bed - r.input.y1 * s;
  const top2 = bed - r.y2 * s;
  const surface = r.jump
    ? `M 8 ${top1} L ${x1} ${top1} C ${x1 + (x2 - x1) * 0.35} ${top1}, ${x1 + (x2 - x1) * 0.45} ${top2 - 6}, ${x2} ${top2} L ${w - 8} ${top2} L ${w - 8} ${bed} L 8 ${bed} Z`
    : `M 8 ${top1} L ${w - 8} ${top1} L ${w - 8} ${bed} L 8 ${bed} Z`;
  const ycY = bed - r.yc * s;
  return (
    <Svg width={w} height={150}>
      <Path d={surface} fill={c.secondary} fillOpacity={0.22} stroke={c.secondary} strokeWidth={1.5} />
      <Line x1={8} y1={ycY} x2={w - 8} y2={ycY} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
      <SvgText x={w - 10} y={ycY - 4} fontSize={9} textAnchor="end" fill={c.text}>
        {`critical depth ${f4(r.yc)} m`}
      </SvgText>
      <Line x1={4} y1={bed} x2={w - 4} y2={bed} stroke={c.text} strokeWidth={2} />
      <SvgText x={14} y={Math.min(top1 - 6, bed - 6)} fontSize={10} fontWeight="bold" fill={c.text}>
        {`y1 = ${f4(r.input.y1)} m, V1 = ${f4(r.v1)} m/s`}
      </SvgText>
      {r.jump ? (
        <G>
          <SvgText x={w - 12} y={top2 + 16} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
            {`y2 = ${f4(r.y2)} m`}
          </SvgText>
          <SvgText x={w - 12} y={top2 + 30} fontSize={10} textAnchor="end" fill={c.text}>
            {`V2 = ${f4(r.v2)} m/s`}
          </SvgText>
          <SvgText x={(x1 + x2) / 2} y={bed + 16} fontSize={10} textAnchor="middle" fill={c.text}>
            {`jump ≈ ${f4(r.length)} m long`}
          </SvgText>
        </G>
      ) : (
        <SvgText x={w / 2} y={bed + 16} fontSize={10} textAnchor="middle" fill={c.text}>
          no jump: the flow is already subcritical
        </SvgText>
      )}
    </Svg>
  );
}

/** The specific energy curve E = y + q²/(2g·y²) with the depths before and after the jump. */
function EnergyCurve({ r, width }: { r: HydJumpResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 230;
  const left = 36;
  const bottom = h - 28;
  const top = 10;
  const yMax = Math.max(r.y2, r.input.y1, r.yc) * 1.25;
  const eMax = Math.max(r.e1, r.e2, yMax) * 1.08;
  const X = (e: number) => left + (e / eMax) * (w - left - 12);
  const Y = (y: number) => bottom - (y / yMax) * (bottom - top);
  const pts: string[] = [];
  for (let k = 0; k <= 200; k++) {
    const y = (yMax * k) / 200;
    if (y <= 0) continue;
    const e = specificEnergy(r.q, y);
    if (e > eMax) continue;
    pts.push(`${pts.length ? 'L' : 'M'} ${X(e).toFixed(1)} ${Y(y).toFixed(1)}`);
  }
  const point = (e: number, y: number, label: string, color: string, key: string, dy: number) => (
    <G key={key}>
      <Circle cx={X(e)} cy={Y(y)} r={5} fill={color} />
      <SvgText x={X(e) + 8} y={Y(y) + dy} fontSize={10} fontWeight="bold" fill={c.text}>
        {label}
      </SvgText>
    </G>
  );
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={bottom} x2={w - 8} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={bottom} x2={left} y2={top} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={X(0)} y1={Y(0)} x2={X(Math.min(eMax, yMax))} y2={Y(Math.min(eMax, yMax))} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 4" />
      <Path d={pts.join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
      <Line x1={left} y1={Y(r.yc)} x2={X(r.emin)} y2={Y(r.yc)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
      {r.jump ? (
        <G>
          <Line x1={X(r.e2)} y1={Y(r.y2)} x2={X(r.e2)} y2={bottom} stroke={c.secondary} strokeWidth={1} strokeDasharray="3 3" />
          <Line x1={X(r.e1)} y1={Y(r.input.y1)} x2={X(r.e1)} y2={bottom} stroke={c.danger} strokeWidth={1} strokeDasharray="3 3" />
          <Line x1={X(r.e2)} y1={bottom - 8} x2={X(r.e1)} y2={bottom - 8} stroke={c.danger} strokeWidth={2} />
          <SvgText x={(X(r.e1) + X(r.e2)) / 2} y={bottom - 12} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {`hL ${f4(r.hl)} m`}
          </SvgText>
        </G>
      ) : null}
      {point(r.emin, r.yc, 'critical', c.warning, 'c', 14)}
      {point(r.e1, r.input.y1, '1', c.danger, 'p1', -6)}
      {r.jump ? point(r.e2, r.y2, '2', c.secondary, 'p2', 4) : null}
      <SvgText x={w - 10} y={bottom + 18} fontSize={10} textAnchor="end" fill={c.text}>
        specific energy E (m)
      </SvgText>
      <SvgText x={4} y={top + 8} fontSize={10} fill={c.text}>
        y (m)
      </SvgText>
      <SvgText x={left - 4} y={bottom + 12} fontSize={9} textAnchor="end" fill={c.text}>
        0
      </SvgText>
    </Svg>
  );
}

export default function HydJumpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseHydJump(f.b, f.Q, f.y1);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HydJumpResult>(() => solveHydJump(parseHydJump(e0.f.b, e0.f.Q, e0.f.y1).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHydJump(parsed.values));
  const r = last;

  return (
    <Screen title="Hydraulic jump" subtitle="Fast, shallow flow in a rectangular channel suddenly becoming deep and slow: the Froude number, the depth after the jump, the head and power lost, the type of jump and the specific energy curve." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`hj-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Channel width b (m)" value={f.b} onChangeText={(v) => setF({ ...f, b: v })} keyboardType="decimal-pad" testID="hj-b" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Discharge Q (m³/s)" value={f.Q} onChangeText={(v) => setF({ ...f, Q: v })} keyboardType="decimal-pad" testID="hj-q" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Depth before y1 (m)" value={f.y1} onChangeText={(v) => setF({ ...f, y1: v })} keyboardType="decimal-pad" testID="hj-y1" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hj-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hj-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The channel</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.jump ? `Water ${f4(r.input.y1)} m deep at ${f4(r.v1)} m/s jumps to ${f4(r.y2)} m deep at ${f4(r.v2)} m/s. Critical depth ${f4(r.yc)} m.` : `Water ${f4(r.input.y1)} m deep, above the critical depth ${f4(r.yc)} m, so no jump.`}
              style={{ alignItems: 'center' }}
            >
              <Profile r={r} width={width} />
            </View>
            <T variant="h3">Specific energy</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Specific energy curve. Before the jump E1 = ${f4(r.e1)} m at depth ${f4(r.input.y1)} m${r.jump ? `; after it E2 = ${f4(r.e2)} m at depth ${f4(r.y2)} m, a loss of ${f4(r.hl)} m` : ''}. The minimum, ${f4(r.emin)} m, is at the critical depth ${f4(r.yc)} m.`}
              style={{ alignItems: 'center' }}
            >
              <EnergyCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="1" label="before the jump" />
              <LegendItem color={c.secondary} mark="2" label="after the jump" />
              <LegendItem color={c.warning} mark="- -" label="critical depth" />
              <LegendItem color={c.accent} mark="—" label="E = y + q²/2gy²" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Hydraulic jump working"
              header={['Quantity', 'Before', 'After']}
              rows={[
                ['Depth y (m)', f4(r.input.y1), r.jump ? f4(r.y2) : '—'],
                ['Velocity V (m/s)', f4(r.v1), r.jump ? f4(r.v2) : '—'],
                ['Froude number', f4(r.fr1), r.jump ? f4(r.fr2) : '—'],
                ['Specific energy E (m)', f4(r.e1), r.jump ? f4(r.e2) : '—'],
                ['q per metre (m²/s)', f4(r.q), ''],
                ['Critical depth yc (m)', f4(r.yc), ''],
                ['Head lost hL (m)', r.jump ? f4(r.hl) : '0', ''],
                ['Power lost (kW)', r.jump ? f4(r.power) : '0', ''],
              ]}
              testID="hj-working"
            />
            <T variant="small" testID="hj-type">
              {r.jump ? `Type: ${JUMP_TYPE_INFO[r.type]}.` : 'Type: no jump (Fr1 ≤ 1).'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A jump turns supercritical flow (Fr > 1, shallow and fast) into subcritical flow (Fr < 1, deep and slow). Momentum is conserved across it; energy is not.'}</T>
            <T variant="small">{'Sequent depth: y2 / y1 = ½(√(1 + 8·Fr1²) − 1). Head lost: hL = (y2 − y1)³ / (4·y1·y2). The depths before and after a jump are conjugate depths, not the alternate depths of equal energy.'}</T>
            <T variant="small">{'Engineers place jumps on stilling basins below spillways and sluice gates to destroy energy before the water reaches an erodible bed. Fr1 between 4.5 and 9 gives the most reliable jump.'}</T>
            <T variant="caption" tone="faint">{'Assumes a horizontal, frictionless rectangular channel with uniform velocity over the depth and hydrostatic pressure. The jump length (about 6 × height, range 5 to 7) is an empirical estimate, and the type boundaries are the usual approximate Froude ranges. Uses g = 9.81 m/s² and water at 1000 kg/m³.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="hydjump" />
      </Stack>
    </Screen>
  );
}
