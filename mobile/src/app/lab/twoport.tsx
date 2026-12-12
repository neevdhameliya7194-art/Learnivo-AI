import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseTwoPort, solveTwoPort, twoPortFmt, twoPortLabels, twoPortName, TWOPORT_KINDS, type TwoPortKind, type TwoPortResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: TwoPortKind; params: string; rl: string }[] = [
  { label: 'T network', kind: 'z', params: '30 20 20 50', rl: '100' },
  { label: 'Symmetric π (Y)', kind: 'y', params: '0.5 -0.25 -0.25 0.5', rl: '10' },
  { label: 'Series resistor (ABCD)', kind: 'abcd', params: '1 10 0 1', rl: '40' },
  { label: 'Transistor (h)', kind: 'h', params: '1100 0.00025 50 0.000024', rl: '10000' },
  { label: 'Controlled source (Z)', kind: 'z', params: '10 0 40 20', rl: '5' },
];

const SHORT: Record<TwoPortKind, string> = { z: 'Z', y: 'Y', h: 'h', g: 'g', abcd: 'ABCD' };

/** A zig-zag resistor from (x1, y1) to (x2, y2), horizontal or vertical. */
function zigzag(x1: number, y1: number, x2: number, y2: number) {
  const n = 6;
  const horizontal = y1 === y2;
  const len = horizontal ? x2 - x1 : y2 - y1;
  const lead = len * 0.2;
  const body = len - 2 * lead;
  let d = `M ${x1} ${y1} `;
  d += horizontal ? `L ${x1 + lead} ${y1} ` : `L ${x1} ${y1 + lead} `;
  for (let i = 1; i <= n; i++) {
    const t = lead + (body * (i - 0.5)) / n;
    const off = i % 2 ? 6 : -6;
    d += horizontal ? `L ${x1 + t} ${y1 + off} ` : `L ${x1 + off} ${y1 + t} `;
  }
  d += horizontal ? `L ${x1 + lead + body} ${y1} L ${x2} ${y2}` : `L ${x1} ${y1 + lead + body} L ${x2} ${y2}`;
  return d;
}

/** Port 1, the network box (an equivalent T when there is one) and the load RL on port 2. */
function Network({ r, width }: { r: TwoPortResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(300, width);
  const h = 196;
  const top = 50;
  const bottom = 150;
  const boxL = w * 0.2;
  const boxR = w * 0.66;
  const loadX = w * 0.8;
  const mid = (boxL + boxR) / 2;
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={boxL} y={top - 22} width={boxR - boxL} height={bottom - top + 44} rx={12} fill={c.accent} fillOpacity={0.12} stroke={c.accent} strokeWidth={2} />
        {/* Port 1 terminals. */}
        <Line x1={w * 0.05} y1={top} x2={boxL} y2={top} stroke={c.text} strokeWidth={2} />
        <Line x1={w * 0.05} y1={bottom} x2={boxL} y2={bottom} stroke={c.text} strokeWidth={2} />
        <Circle cx={w * 0.05} cy={top} r={4} fill={c.text} />
        <Circle cx={w * 0.05} cy={bottom} r={4} fill={c.text} />
        <SvgText x={w * 0.05} y={(top + bottom) / 2 + 4} fontSize={13} fill={c.text} fontWeight="bold">
          V1
        </SvgText>
        <SvgText x={w * 0.1} y={top - 8} fontSize={12} fill={c.secondary} fontWeight="bold">
          I1 →
        </SvgText>
        {/* Port 2 and the load. */}
        <Line x1={boxR} y1={top} x2={loadX} y2={top} stroke={c.text} strokeWidth={2} />
        <Line x1={boxR} y1={bottom} x2={loadX} y2={bottom} stroke={c.text} strokeWidth={2} />
        <Path d={zigzag(loadX, top, loadX, bottom)} stroke={c.warning} strokeWidth={2.5} fill="none" />
        <SvgText x={loadX + 10} y={(top + bottom) / 2 - 4} fontSize={12} fill={c.text} fontWeight="bold">
          RL
        </SvgText>
        <SvgText x={loadX + 10} y={(top + bottom) / 2 + 12} fontSize={11} fill={c.text}>
          {`${twoPortFmt(r.input.rl)} Ω`}
        </SvgText>
        <SvgText x={boxR + 6} y={(top + bottom) / 2 + 4} fontSize={13} fill={c.text} fontWeight="bold">
          V2
        </SvgText>
        <SvgText x={boxR + 4} y={top - 8} fontSize={12} fill={c.secondary} fontWeight="bold">
          ← I2
        </SvgText>
        {r.tee ? (
          <G>
            <Path d={zigzag(boxL, top, mid, top)} stroke={c.text} strokeWidth={2} fill="none" />
            <Path d={zigzag(mid, top, boxR, top)} stroke={c.text} strokeWidth={2} fill="none" />
            <Path d={zigzag(mid, top, mid, bottom)} stroke={c.text} strokeWidth={2} fill="none" />
            <Line x1={boxL} y1={bottom} x2={boxR} y2={bottom} stroke={c.text} strokeWidth={2} />
            <SvgText x={(boxL + mid) / 2} y={top + 24} fontSize={11} fill={c.text} textAnchor="middle">
              {`${twoPortFmt(r.tee.za)} Ω`}
            </SvgText>
            <SvgText x={(mid + boxR) / 2} y={top + 24} fontSize={11} fill={c.text} textAnchor="middle">
              {`${twoPortFmt(r.tee.zb)} Ω`}
            </SvgText>
            <SvgText x={mid + 10} y={(top + bottom) / 2 + 4} fontSize={11} fill={c.text}>
              {`${twoPortFmt(r.tee.zc)} Ω`}
            </SvgText>
          </G>
        ) : (
          <G>
            <SvgText x={mid} y={(top + bottom) / 2 - 4} fontSize={13} fill={c.text} textAnchor="middle" fontWeight="bold">
              {r.reciprocal ? 'Reciprocal' : 'Not reciprocal'}
            </SvgText>
            <SvgText x={mid} y={(top + bottom) / 2 + 14} fontSize={11} fill={c.text} textAnchor="middle">
              {r.reciprocal ? 'no T form: Z does not exist' : 'has a controlled source'}
            </SvgText>
          </G>
        )}
        <SvgText x={mid} y={h - 4} fontSize={11} fill={c.text} textAnchor="middle">
          {r.zin === null ? 'Zin not defined' : `Zin = ${twoPortFmt(r.zin)} Ω`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function TwoPortLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<TwoPortKind>(e0.kind);
  const [params, setParams] = useState(e0.params);
  const [rl, setRl] = useState(e0.rl);
  const [width, setWidth] = useState(320);
  const parsed = parseTwoPort(kind, params, rl);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TwoPortResult>(() => solveTwoPort(parseTwoPort(e0.kind, e0.params, e0.rl).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTwoPort(parsed.values));
  const r = last;
  const s = useStepper(r.sets.length, JSON.stringify(r.input));
  const set = r.sets[s.index]!;

  return (
    <Screen title="Two-port network parameters" subtitle="Convert between Z, Y, h, g and ABCD parameters, test reciprocity and symmetry, and load port 2." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && params === e.params && rl === e.rl}
                  onPress={() => {
                    setKind(e.kind);
                    setParams(e.params);
                    setRl(e.rl);
                  }}
                  testID={`tp-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Parameters you know</T>
            <Row wrap gap={space.xs}>
              {TWOPORT_KINDS.map((k) => (
                <Chip key={k} label={SHORT[k]} selected={kind === k} onPress={() => setKind(k)} testID={`tp-kind-${k}`} />
              ))}
            </Row>
            <Input label={kind === 'abcd' ? 'A B C D (B in Ω, C in S)' : `${twoPortLabels(kind).join(' ')} (Ω for impedances, S for admittances)`} value={params} onChangeText={setParams} autoCorrect={false} testID="tp-params" />
            <Input label="Load RL on port 2 (Ω)" value={rl} onChangeText={setRl} keyboardType="numeric" testID="tp-load" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="tp-summary">
              {`Given as ${twoPortName(r.input.kind)}; ${r.sets.filter((x) => x.p).length} of 5 parameter sets exist for this network.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The network with its load</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Two-port network driven at port 1 with a load of ${r.input.rl} ohms on port 2. ${r.answer}`}>
              <Network r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="The two-port network" />
              <LegendItem color={c.warning} mark="—" label="Load RL" />
              <LegendItem color={c.secondary} mark="→" label="Currents flow into the network" />
            </Row>
            <StepControls s={s} note={set.text} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">All five parameter sets</T>
            {r.sets.map((x) => (
              <T key={x.kind} variant="small" testID={`tp-set-${x.kind}`}>
                {x.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`tp-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Z parameters come from open-circuit tests (I = 0 at the other port), Y from short-circuit tests, h and g mix the two. ABCD links port 1 to port 2, so cascaded networks multiply their ABCD matrices.'}</T>
            <T variant="small">{'Reciprocal: z12 = z21, y12 = y21, h12 = −h21 or AD − BC = 1. Symmetric: also z11 = z22 or A = D. Networks of resistors alone are always reciprocal; a controlled source usually breaks it.'}</T>
            <T variant="small">{'With a load on port 2, Zin = z11 − z12·z21 / (z22 + RL) = (A·RL + B) / (C·RL + D).'}</T>
            <T variant="caption" tone="faint">
              {'Real (resistive) parameters only: reactances at one frequency would need complex numbers. Both currents are taken as flowing into the network; ABCD uses −I2. A set is shown as not existing when its defining equations cannot be solved for this network.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="twoport" />
      </Stack>
    </Screen>
  );
}
