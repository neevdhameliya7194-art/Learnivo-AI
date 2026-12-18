import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { mosCurrent, mosSig, parseMosfet, solveMosfet, type MosResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Saturation, amplifier', vt: '1', k: '2', lambda: '0', vdd: '10', rd: '4', vgs: '2' },
  { label: 'Triode, switch on', vt: '1', k: '2', lambda: '0', vdd: '10', rd: '4', vgs: '4' },
  { label: 'Cutoff', vt: '1', k: '2', lambda: '0', vdd: '10', rd: '4', vgs: '0.8' },
  { label: 'With λ = 0.02', vt: '1', k: '2', lambda: '0.02', vdd: '10', rd: '2', vgs: '2.5' },
];

const REGION_LABEL = { cutoff: 'Cutoff', triode: 'Triode (ohmic)', saturation: 'Saturation (active)' } as const;

/** ID–VDS curves for a few VGS values, the edge of saturation, the load line and the Q-point. */
function Curves({ r, width }: { r: MosResult; width: number }) {
  const { c } = useTheme();
  const { vt, k, lambda, vdd, rd, vgs } = r.input;
  const w = Math.min(width, 360);
  const h = 220;
  const left = 34;
  const bottom = h - 26;
  const top = 18;
  const right = w - 12;
  const step = r.vov > 0 ? r.vov / 2 : 0.5;
  const base = r.vov > 0 ? vgs : vt + 1;
  const family = [base - step, base, base + step].filter((v) => v > vt);
  const iMax = Math.max(vdd / rd, mosCurrent(vt, k, lambda, base, vdd), 1e-6) * 1.1;
  const px = (v: number) => left + (v / vdd) * (right - left);
  const py = (i: number) => bottom - (i / iMax) * (bottom - top);
  /** The curve for one VGS, broken where it leaves the chart, and where its label goes. */
  const curve = (g: number) => {
    const parts: string[] = [];
    let pen = false;
    let end = { x: left, y: bottom, clipped: false };
    for (let n = 0; n <= 120; n++) {
      const v = (vdd * n) / 120;
      const i = mosCurrent(vt, k, lambda, g, v);
      if (i > iMax) {
        if (pen) end = { ...end, clipped: true };
        pen = false;
        continue;
      }
      parts.push(`${pen ? 'L' : 'M'}${px(v).toFixed(1)},${py(i).toFixed(1)}`);
      if (!end.clipped) end = { x: px(v), y: py(i), clipped: false };
      pen = true;
    }
    return { d: parts.join(' '), end };
  };
  // Edge of saturation: VDS = VGS − Vt, so ID = ½k·VDS²(1 + λVDS).
  const edge: string[] = [];
  for (let n = 0; n <= 80; n++) {
    const v = (vdd * n) / 80;
    const i = 0.5 * k * v * v * (1 + lambda * v);
    if (i > iMax) break;
    edge.push(`${n ? 'L' : 'M'}${px(v).toFixed(1)},${py(i).toFixed(1)}`);
  }
  const qx = px(r.vds);
  const qy = py(r.id);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
        <Path d={edge.join(' ')} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" fill="none" />
        {family.map((g) => {
          const { d, end } = curve(g);
          return (
            <G key={g}>
              <Path d={d} stroke={g === vgs ? c.accent : c.textMuted} strokeWidth={g === vgs ? 2.5 : 1.3} fill="none" />
              <SvgText x={end.clipped ? end.x + 4 : right - 2} y={end.clipped ? top + 10 : end.y - 5} fontSize={9} fill={c.text} textAnchor={end.clipped ? 'start' : 'end'}>
                {`VGS ${mosSig(g)}`}
              </SvgText>
            </G>
          );
        })}
        <Line x1={px(0)} y1={py(vdd / rd)} x2={px(vdd)} y2={py(0)} stroke={c.secondary} strokeWidth={2} />
        <Circle cx={qx} cy={qy} r={5} fill={c.accent} stroke={c.text} strokeWidth={1} />
        <SvgText x={qx + 7} y={qy - 6} fontSize={10} fill={c.text}>
          Q
        </SvgText>
        <SvgText x={right} y={h - 8} fontSize={10} fill={c.text} textAnchor="end">
          {`VDS (V), 0 to ${mosSig(vdd)}`}
        </SvgText>
        <SvgText x={4} y={top - 2} fontSize={9} fill={c.text}>
          ID (mA)
        </SvgText>
        <SvgText x={4} y={bottom} fontSize={9} fill={c.text}>
          0
        </SvgText>
        <SvgText x={left - 3} y={py(vdd / rd) + 3} fontSize={9} fill={c.text} textAnchor="end">
          {mosSig(vdd / rd)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function MosfetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [vt, setVt] = useState(e0.vt);
  const [k, setK] = useState(e0.k);
  const [lambda, setLambda] = useState(e0.lambda);
  const [vdd, setVdd] = useState(e0.vdd);
  const [rd, setRd] = useState(e0.rd);
  const [vgs, setVgs] = useState(e0.vgs);
  const [width, setWidth] = useState(320);
  const parsed = parseMosfet(vt, k, lambda, vdd, rd, vgs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MosResult>(() => solveMosfet(parseMosfet(e0.vt, e0.k, e0.lambda, e0.vdd, e0.rd, e0.vgs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMosfet(parsed.values));
  const r = last;
  const i = r.input;

  return (
    <Screen title="MOSFET operating point" subtitle="An n-channel enhancement MOSFET with a drain resistor: find the region, ID and VDS, and the small-signal gain in saturation." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={vt === e.vt && k === e.k && lambda === e.lambda && vdd === e.vdd && rd === e.rd && vgs === e.vgs}
                  onPress={() => {
                    setVt(e.vt);
                    setK(e.k);
                    setLambda(e.lambda);
                    setVdd(e.vdd);
                    setRd(e.rd);
                    setVgs(e.vgs);
                  }}
                  testID={`mos-example-${n}`}
                />
              ))}
            </Row>
            <Input label="Threshold voltage Vt (V)" value={vt} onChangeText={setVt} keyboardType="decimal-pad" testID="mos-vt" />
            <Input label="k = μnCox·W/L (mA/V²)" value={k} onChangeText={setK} keyboardType="decimal-pad" testID="mos-k" />
            <Input label="Channel-length modulation λ (1/V), 0 for ideal" value={lambda} onChangeText={setLambda} keyboardType="decimal-pad" testID="mos-lambda" />
            <Input label="Supply VDD (V)" value={vdd} onChangeText={setVdd} keyboardType="decimal-pad" testID="mos-vdd" />
            <Input label="Drain resistor RD (kΩ)" value={rd} onChangeText={setRd} keyboardType="decimal-pad" testID="mos-rd" />
            <Input label="Gate–source voltage VGS (V)" value={vgs} onChangeText={setVgs} keyboardType="decimal-pad" testID="mos-vgs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mos-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="caption" tone="muted" testID="mos-region">
              {REGION_LABEL[r.region]}
            </T>
            <T variant="h3" testID="mos-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mos-why">
              {r.why}
            </T>
            {r.region === 'saturation' ? (
              <T variant="small" testID="mos-small">
                {`gm = 2ID/Vov = 2 × ${mosSig(r.id)}/${mosSig(r.vov)} = ${mosSig(r.gm!)} mS. ${r.ro === null ? 'λ = 0, so ro is infinite and the gain is −gm·RD' : `ro = 1/(λID) = ${mosSig(r.ro)} kΩ, so the load is RD ∥ ro = ${mosSig((i.rd * r.ro) / (i.rd + r.ro))} kΩ and the gain is −gm(RD ∥ ro)`} = ${mosSig(r.gain!)}.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Output characteristics and load line</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`ID against VDS for a few gate voltages. The load line from ${mosSig(i.vdd)} V to ${mosSig(i.vdd / i.rd)} mA meets the VGS = ${mosSig(i.vgs)} V curve at ID = ${mosSig(r.id)} mA, VDS = ${mosSig(r.vds)} V, in ${r.region}.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Your VGS" />
              <LegendItem color={c.textMuted} mark="━" label="Nearby VGS" />
              <LegendItem color={c.warning} mark="┅" label="VDS = VGS − Vt edge" />
              <LegendItem color={c.secondary} mark="━" label="Load line" />
              <LegendItem color={c.accent} mark="●" label="Q-point" />
            </Row>
            <T variant="caption" tone="muted">
              {'Left of the dashed edge is triode, right of it is saturation.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Cutoff when VGS ≤ Vt. Otherwise compare VDS with the overdrive Vov = VGS − Vt: VDS ≥ Vov is saturation, ID = ½k·Vov², set by VGS alone; VDS < Vov is triode, ID = k(Vov·VDS − VDS²/2), and the device behaves like a resistor.'}</T>
            <T variant="small">{'Method: assume saturation, find VDS = VDD − ID·RD, then check VDS ≥ Vov. If the check fails, redo it with the triode equation. Amplifiers are biased in saturation; switches use cutoff and deep triode.'}</T>
            <T variant="small">{'Small signal in saturation: gm = k·Vov = 2ID/Vov, ro = 1/(λID), gain of the common-source stage −gm(RD ∥ ro).'}</T>
            <T variant="caption" tone="faint">
              {'Square-law (level 1) model with (1 + λVDS) in both regions, n-channel enhancement only, body effect and temperature ignored. Some books write ID = K(VGS − Vt)² with K = ½k; the answers are the same. Short-channel devices follow different laws.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mosfet" />
      </Stack>
    </Screen>
  );
}
