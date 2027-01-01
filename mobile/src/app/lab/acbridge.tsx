import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { AC_BRIDGE_FIELDS, AC_BRIDGE_NAMES, parseAcBridge, showAcBridge, solveAcBridge, type AcBridgeResult, type AcBridgeType } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; type: AcBridgeType; v: Record<string, string> };
const EXAMPLES: Ex[] = [
  { label: 'Maxwell: a 250 mH coil', type: 'maxwell', v: { R2: '500', R3: '1000', R4: '1000', C4: '500', f: '1000' } },
  { label: 'Hay: a high-Q coil', type: 'hay', v: { R2: '1000', R3: '1000', R4: '100', C4: '100', f: '1000' } },
  { label: 'Schering: a capacitor’s loss', type: 'schering', v: { R3: '300', C2: '0.1', R4: '1000', C4: '50', f: '50' } },
  { label: 'Wien: find the frequency', type: 'wien', v: { R1: '10000', C1: '10', R2: '10000', C2: '10', R4: '1000' } },
  { label: 'Maxwell with Q above 10', type: 'maxwell', v: { R2: '1000', R3: '1000', R4: '100000', C4: '100', f: '2000' } },
];

/** The diamond: A left, B top, C right, D bottom; detector B–D, source A–C underneath. */
function BridgeDiagram({ r, width }: { r: AcBridgeResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const cxm = w / 2;
  const half = Math.min(110, w / 2 - 90);
  const top = 26;
  const cy = top + half;
  const P = { A: [cxm - half, cy], B: [cxm, top], C: [cxm + half, cy], D: [cxm, cy + half] } as const;
  const h = cy + half + 58;
  const unknownArm = r.input.type === 'wien' ? 2 : 0;
  const armEnds: [keyof typeof P, keyof typeof P][] = [
    ['A', 'B'],
    ['B', 'C'],
    ['A', 'D'],
    ['D', 'C'],
  ];
  const srcY = cy + half + 34;
  return (
    <Svg width={w} height={h}>
      {armEnds.map(([a, b], i) => {
        const [x1, y1] = P[a];
        const [x2, y2] = P[b];
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const out = my < cy ? -1 : 1;
        const left = mx < cxm;
        const on = i === unknownArm;
        return (
          <G key={i}>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? c.accent : c.secondary} strokeWidth={on ? 4 : 2.5} />
            <SvgText x={mx + (left ? -8 : 8)} y={my + out * 14 + 4} fontSize={10} fontWeight={on ? '700' : '400'} textAnchor={left ? 'end' : 'start'} fill={c.text}>
              {`Z${i + 1}: ${r.armLabels[i]}`}
            </SvgText>
          </G>
        );
      })}
      <Line x1={P.B[0]} y1={P.B[1]} x2={P.D[0]} y2={P.D[1]} stroke={c.text} strokeWidth={1.2} strokeDasharray="4 3" />
      <Circle cx={cxm} cy={cy} r={13} fill={c.warning} fillOpacity={0.18} stroke={c.warning} strokeWidth={1.5} />
      <SvgText x={cxm} y={cy + 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        Det
      </SvgText>
      <Path d={`M ${P.A[0]} ${P.A[1]} L ${P.A[0]} ${srcY} L ${cxm - 13} ${srcY} M ${cxm + 13} ${srcY} L ${P.C[0]} ${srcY} L ${P.C[0]} ${P.C[1]}`} stroke={c.text} strokeWidth={1.2} fill="none" />
      <Circle cx={cxm} cy={srcY} r={13} fill="none" stroke={c.text} strokeWidth={1.5} />
      <SvgText x={cxm} y={srcY + 5} fontSize={14} textAnchor="middle" fill={c.text}>
        ~
      </SvgText>
      <SvgText x={cxm + 18} y={srcY + 4} fontSize={10} fill={c.text}>
        {showAcBridge(r.f)} Hz
      </SvgText>
      {(Object.keys(P) as (keyof typeof P)[]).map((k) => (
        <G key={k}>
          <Circle cx={P[k][0]} cy={P[k][1]} r={4} fill={c.text} />
          <SvgText x={P[k][0] + (k === 'A' ? -10 : k === 'C' ? 10 : 9)} y={P[k][1] + (k === 'B' ? -6 : k === 'D' ? 14 : 4)} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {k}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

/** Detector voltage per volt of supply as the adjustable arm is scaled from ¼ to 4 times its balance value. */
function NullCurve({ r, width }: { r: AcBridgeResult; width: number }) {
  const { c } = useTheme();
  const left = 40;
  const right = width - 10;
  const top = 10;
  const h = 150;
  const bottom = h - 34;
  const vmax = Math.max(...r.curve.map((p) => p.v)) || 1;
  const X = (m: number) => left + ((Math.log(m) / Math.log(4) + 1) / 2) * (right - left);
  const Y = (v: number) => bottom - (v / vmax) * (bottom - top);
  const d = r.curve.map((p, i) => `${i ? 'L' : 'M'} ${X(p.m).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
  const arm = r.input.type === 'wien' ? 'R3' : 'R4';
  return (
    <Svg width={width} height={h}>
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.text} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.text} strokeWidth={1} />
      <Line x1={X(1)} y1={top} x2={X(1)} y2={bottom} stroke={c.accent} strokeWidth={1.5} strokeDasharray="4 3" />
      <Path d={d} stroke={c.secondary} strokeWidth={2.5} fill="none" />
      <Circle cx={X(1)} cy={Y(r.curve[40]!.v)} r={4.5} fill={c.accent} />
      {[0.25, 0.5, 1, 2, 4].map((m) => (
        <SvgText key={m} x={X(m)} y={bottom + 13} fontSize={10} textAnchor="middle" fill={c.text}>
          {`${m === 0.25 ? '¼' : m === 0.5 ? '½' : m}×`}
        </SvgText>
      ))}
      <SvgText x={(left + right) / 2} y={bottom + 27} fontSize={10} textAnchor="middle" fill={c.text}>
        {`${arm} as a multiple of its balance value (log scale)`}
      </SvgText>
      <SvgText x={left - 4} y={top + 8} fontSize={10} textAnchor="end" fill={c.text}>
        {showAcBridge(vmax)}
      </SvgText>
      <SvgText x={left - 4} y={bottom} fontSize={10} textAnchor="end" fill={c.text}>
        0
      </SvgText>
    </Svg>
  );
}

export default function AcBridgeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [type, setType] = useState<AcBridgeType>(e0.type);
  const [vals, setVals] = useState<Record<string, string>>(e0.v);
  const [width, setWidth] = useState(320);
  const parsed = parseAcBridge(type, vals);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AcBridgeResult>(() => solveAcBridge(parseAcBridge(e0.type, e0.v).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAcBridge(parsed.values));
  const r = last;
  const arm = r.input.type === 'wien' ? 'R3' : 'R4';

  return (
    <Screen
      title="Bridges: Maxwell, Hay, Schering and Wien"
      subtitle="Measure an unknown coil or capacitor, or a frequency, by adjusting a four-arm bridge until the detector reads zero: Maxwell, Hay, Schering and Wien bridges with their balance equations."
      back
    >
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={type === e.type && JSON.stringify(vals) === JSON.stringify(e.v)}
                  onPress={() => {
                    setType(e.type);
                    setVals(e.v);
                  }}
                  testID={`acb-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">{AC_BRIDGE_NAMES[type]}</T>
            {AC_BRIDGE_FIELDS[type].map((fld) => (
              <Input
                key={`${type}-${fld.key}`}
                label={`${fld.label} (${fld.unit})`}
                value={vals[fld.key] ?? ''}
                onChangeText={(t) => setVals((v) => ({ ...v, [fld.key]: t }))}
                keyboardType="decimal-pad"
                testID={`acb-${fld.key}`}
              />
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="acb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="acb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="acb-line">
                  {line}
                </T>
              ))}
              {r.warnings.map((wn) => (
                <T key={wn} variant="small" tone="danger" testID="acb-warning">
                  {wn}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{AC_BRIDGE_NAMES[r.input.type]}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bridge with corners A, B, C and D. Arms: ${r.armLabels.map((l, i) => `Z${i + 1} ${l}`).join(', ')}. Source across A and C at ${showAcBridge(r.f)} hertz, detector across B and D.`}
            >
              <BridgeDiagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Arm with the unknown" />
              <LegendItem color={c.secondary} mark="━" label="Known arms" />
              <LegendItem color={c.warning} mark="●" label="Detector (zero at balance)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Finding the null</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Detector voltage per volt of supply as ${arm} is varied from a quarter to four times its balance value. It falls to zero only at the balance value.`}
            >
              <NullCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label="Detector voltage per volt of supply" />
              <LegendItem color={c.accent} mark="●" label="Balance: zero reading" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'With arms Z1 (A–B), Z2 (B–C), Z3 (A–D) and Z4 (D–C), the detector reads zero when Z1·Z4 = Z2·Z3. Equating real parts and imaginary parts gives two equations, so an AC bridge needs two adjustments.'}</T>
            <T variant="small">{'Maxwell: Lx = R2R3C4, Rx = R2R3/R4, Q = ωC4R4, best for 1 < Q < 10. Hay: Lx = R2R3C4/(1 + ω²C4²R4²), Q = 1/(ωC4R4), best for Q > 10. Schering: C1 = C2R4/R3, r1 = R3C4/C2, D = ωC4R4. Wien: f = 1/(2π√(R1R2C1C2)).'}</T>
            <T variant="caption" tone="faint">
              {'The lab assumes ideal components, a detector that draws no current and no stray capacitance or earth leakage (a Wagner earth deals with that in practice). Books label the arms differently; check which arm holds which part before using a formula.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="acbridge" />
      </Stack>
    </Screen>
  );
}
