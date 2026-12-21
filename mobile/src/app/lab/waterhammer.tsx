import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { hammerRise, parseWaterHammer, showHammer, solveWaterHammer, type HammerPipe, type WaterHammerResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; pipe: HammerPipe; v: string; l: string; d: string; t: string; e: string; k: string; tc: string }[] = [
  { label: 'Steel main, sudden shut', pipe: 'elastic', v: '2', l: '2000', d: '500', t: '10', e: '196.2', k: '1.962', tc: '0' },
  { label: 'Closed in 10 s', pipe: 'rigid', v: '1.4', l: '1000', d: '300', t: '10', e: '200', k: '2.2', tc: '10' },
  { label: 'PVC line, 1 s', pipe: 'elastic', v: '1.5', l: '400', d: '110', t: '5.3', e: '3', k: '2.2', tc: '1' },
  { label: 'Rigid pipe, 2 s', pipe: 'rigid', v: '3', l: '1200', d: '400', t: '12', e: '200', k: '2.2', tc: '2' },
];

const PIPES: { pipe: HammerPipe; label: string }[] = [
  { pipe: 'rigid', label: 'Rigid pipe' },
  { pipe: 'elastic', label: 'Elastic pipe' },
];

const mpa = (pa: number) => showHammer(pa / 1e6);

/** The reservoir, pipe and valve with the pressure wave, and the pressure rise against closing time. */
function HammerPicture({ r, width }: { r: WaterHammerResult; width: number }) {
  const { c } = useTheme();
  const { l, tc } = r.input;
  // Pipe sketch.
  const resX = 16;
  const resW = 46;
  const pipeL = resX + resW;
  const pipeR = width - 40;
  const pipeY = 60;
  const waveX = pipeR - (pipeR - pipeL) * 0.4;
  // Rise against closing time: from 0 to 4 × the critical time (or past the chosen time).
  const tMax = Math.max(4 * r.critical, tc * 1.25);
  const top = 130;
  const plotH = 120;
  const left = 48;
  const plotW = width - left - 16;
  const yOf = (p: number) => top + plotH - (p / r.joukowsky) * plotH;
  const xOf = (t: number) => left + (t / tMax) * plotW;
  const pts: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = (tMax * i) / 80;
    pts.push(`${xOf(t).toFixed(1)},${yOf(hammerRise(r.input, r.c, Math.max(t, 1e-9))).toFixed(1)}`);
  }
  const cx = xOf(r.critical);
  const mx = xOf(tc);
  const my = yOf(r.dp);
  return (
    <Svg width={width} height={top + plotH + 34}>
      <G>
        <Rect x={resX} y={14} width={resW} height={pipeY + 14 - 14} fill={c.accent} fillOpacity={0.3} stroke={c.text} strokeWidth={1.5} />
        <SvgText x={resX + resW / 2} y={10} fontSize={10} textAnchor="middle" fill={c.text}>
          reservoir
        </SvgText>
        <Rect x={pipeL} y={pipeY - 8} width={waveX - pipeL} height={16} fill={c.accent} fillOpacity={0.3} />
        <Rect x={waveX} y={pipeY - 10} width={pipeR - waveX} height={20} fill={c.danger} fillOpacity={0.25} />
        <Line x1={pipeL} y1={pipeY - 8} x2={waveX} y2={pipeY - 8} stroke={c.text} strokeWidth={1.5} />
        <Line x1={pipeL} y1={pipeY + 8} x2={waveX} y2={pipeY + 8} stroke={c.text} strokeWidth={1.5} />
        <Line x1={waveX} y1={pipeY - 10} x2={pipeR} y2={pipeY - 10} stroke={c.text} strokeWidth={1.5} />
        <Line x1={waveX} y1={pipeY + 10} x2={pipeR} y2={pipeY + 10} stroke={c.text} strokeWidth={1.5} />
        <Line x1={waveX} y1={pipeY - 16} x2={waveX} y2={pipeY + 16} stroke={c.danger} strokeWidth={2} strokeDasharray="4 3" />
        <Polygon points={`${waveX - 14},${pipeY - 22} ${waveX - 24},${pipeY - 26} ${waveX - 24},${pipeY - 18}`} fill={c.danger} />
        <Line x1={waveX - 2} y1={pipeY - 22} x2={waveX - 24} y2={pipeY - 22} stroke={c.danger} strokeWidth={2} />
        <SvgText x={waveX - 28} y={pipeY - 19} fontSize={10} textAnchor="end" fill={c.text}>
          {`wave at c = ${showHammer(r.c)} m/s`}
        </SvgText>
        <Polygon points={`${pipeR},${pipeY - 12} ${pipeR + 16},${pipeY + 12} ${pipeR + 16},${pipeY - 12} ${pipeR},${pipeY + 12}`} fill={c.secondary} fillOpacity={0.35} stroke={c.text} strokeWidth={1.5} />
        <SvgText x={pipeR + 8} y={pipeY + 26} fontSize={10} textAnchor="middle" fill={c.text}>
          valve
        </SvgText>
        <SvgText x={pipeR - 4} y={pipeY + 4} fontSize={10} fontWeight="700" textAnchor="end" fill={c.text}>
          {`+${mpa(r.dp)} MPa`}
        </SvgText>
        <SvgText x={(pipeL + pipeR) / 2} y={pipeY + 32} fontSize={10} textAnchor="middle" fill={c.text}>
          {`L = ${showHammer(l)} m, round trip 2L/c = ${showHammer(r.critical)} s`}
        </SvgText>
      </G>
      <G>
        <Rect x={left} y={top} width={cx - left} height={plotH} fill={c.danger} fillOpacity={0.08} />
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={top + plotH} x2={left + plotW} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Line x1={cx} y1={top} x2={cx} y2={top + plotH} stroke={c.danger} strokeWidth={1} strokeDasharray="4 3" />
        <Polyline points={pts.join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Circle cx={mx} cy={my} r={4.5} fill={c.warning} />
        <SvgText x={left - 4} y={top + 8} fontSize={9} textAnchor="end" fill={c.text}>
          {mpa(r.joukowsky)}
        </SvgText>
        <SvgText x={left - 4} y={top + plotH} fontSize={9} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + 4} y={top - 6} fontSize={10} fill={c.text}>
          pressure rise Δp (MPa)
        </SvgText>
        <SvgText x={cx + 4} y={top + 14} fontSize={10} fill={c.text}>
          {`2L/c = ${showHammer(r.critical)} s`}
        </SvgText>
        <SvgText x={left + 4} y={top + plotH - 6} fontSize={10} fill={c.text}>
          rapid
        </SvgText>
        <SvgText x={left + plotW} y={top + plotH - 6} fontSize={10} textAnchor="end" fill={c.text}>
          gradual
        </SvgText>
        <SvgText x={left + plotW} y={top + plotH + 14} fontSize={10} textAnchor="end" fill={c.text}>
          {`closing time t_c (s), up to ${showHammer(tMax)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function WaterHammerLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [pipe, setPipe] = useState<HammerPipe>(e0.pipe);
  const [v, setV] = useState(e0.v);
  const [l, setL] = useState(e0.l);
  const [d, setD] = useState(e0.d);
  const [t, setT] = useState(e0.t);
  const [e, setE] = useState(e0.e);
  const [k, setK] = useState(e0.k);
  const [tc, setTc] = useState(e0.tc);
  const [width, setWidth] = useState(320);
  const parsed = parseWaterHammer(pipe, v, l, d, t, e, k, tc);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WaterHammerResult>(() => solveWaterHammer(parseWaterHammer(e0.pipe, e0.v, e0.l, e0.d, e0.t, e0.e, e0.k, e0.tc).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWaterHammer(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (x: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Water hammer" subtitle="The pressure surge when a valve at the end of a long pipe is shut, quickly or slowly." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={pipe === x.pipe && v === x.v && l === x.l && d === x.d && t === x.t && e === x.e && k === x.k && tc === x.tc}
                  onPress={() => {
                    setPipe(x.pipe);
                    setV(x.v);
                    setL(x.l);
                    setD(x.d);
                    setT(x.t);
                    setE(x.e);
                    setK(x.k);
                    setTc(x.tc);
                  }}
                  testID={`wh-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {PIPES.map((p) => (
                <Chip key={p.pipe} label={p.label} selected={pipe === p.pipe} onPress={() => setPipe(p.pipe)} testID={`wh-pipe-${p.pipe}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Flow velocity V (m/s)', v, setV, 'wh-v')}
              {field('Pipe length L (m)', l, setL, 'wh-l')}
              {field('Closing time t_c (s), 0 = instant', tc, setTc, 'wh-tc')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Diameter D (mm)', d, setD, 'wh-d')}
              {field('Wall thickness t (mm)', t, setT, 'wh-t')}
              {pipe === 'elastic' ? field('Pipe E (GPa)', e, setE, 'wh-e') : null}
              {field('Water K (GPa)', k, setK, 'wh-k')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="wh-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The surge and the closing time</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A pipe ${showHammer(r.input.l)} metres long from a reservoir to a valve, with a pressure wave travelling back at ${showHammer(r.c)} metres per second. Below, the pressure rise against closing time: ${mpa(r.joukowsky)} megapascals for any closure within ${showHammer(r.critical)} seconds, then falling. This closure gives ${mpa(r.dp)} megapascals.`}
            >
              <HammerPicture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="┅" label="Pressure wave and the rapid-closure zone" />
              <LegendItem color={c.secondary} mark="━" label="Rise against closing time" />
              <LegendItem color={c.warning} mark="●" label="This closure" />
            </Row>
            <T variant="caption" tone="faint">
              Shutting the valve any faster than the round trip 2L/c gives no extra surge: the full ρcV arrives before the relief wave gets back.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Stopping the water suddenly sends a pressure wave up the pipe at c, the speed of sound in the water–pipe system. Joukowsky: Δp = ρcV, about 1.5 MPa for every 1 m/s of velocity in a stiff pipe.'}</T>
            <T variant="small">{'The wave reflects at the reservoir and returns as relief after 2L/c. Closing within that time counts as rapid and gives the full ρcV; closing slower lets the relief arrive, and the rise falls to about ρLV/t_c.'}</T>
            <T variant="small">{'A flexible pipe stretches and slows the wave: c = √(K/ρ ÷ (1 + KD/(Et))). That lowers the surge, which is why plastic pipes suffer less than steel for the same flow.'}</T>
            <T variant="caption" tone="faint">
              {'Water at ρ = 1000 kg/m³; friction, cavitation and the valve’s real closing curve are ignored; the gradual-closure formula assumes the column slows uniformly (other books use 2ρLV/t_c, a safer upper bound); thin wall, pipe free to stretch; g = 9.81 m/s².'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="waterhammer" />
      </Stack>
    </Screen>
  );
}
