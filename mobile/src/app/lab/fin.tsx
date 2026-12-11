import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { FIN_TIPS, parseFin, showFin, solveFin, type FinResult, type FinShape, type FinTip } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  shape: FinShape;
  tip: FinTip;
  d: string;
  w: string;
  L: string;
  k: string;
  h: string;
  tb: string;
  tinf: string;
}

const EXAMPLES: Example[] = [
  { label: 'Aluminium pin fin', shape: 'pin', tip: 'adiabatic', d: '5', w: '50', L: '80', k: '200', h: '15', tb: '100', tinf: '25' },
  { label: 'Plate fin, convective tip', shape: 'plate', tip: 'convective', d: '2', w: '100', L: '40', k: '180', h: '50', tb: '150', tinf: '30' },
  { label: 'Long copper rod', shape: 'pin', tip: 'infinite', d: '5', w: '50', L: '300', k: '398', h: '100', tb: '100', tinf: '25' },
];

const START = EXAMPLES[0]!;
const first = () => solveFin(parseFin(START.shape, START.tip, START.d, START.w, START.L, START.k, START.h, START.tb, START.tinf).values!);

/** The fin, shaded by temperature, above its temperature profile (and the infinitely long fin's). */
function Diagram({ r, width }: { r: FinResult; width: number }) {
  const { c } = useTheme();
  const left = 44;
  const right = width - 14;
  const top = 74;
  const h = 250;
  const bottom = h - 28;
  const { tb, tinf, L } = r.input;
  const lo = Math.min(tb, tinf);
  const hi = Math.max(tb, tinf);
  const X = (x: number) => left + (x / L) * (right - left);
  const Y = (t: number) => top + ((hi - t) / (hi - lo)) * (bottom - top);
  const pts = (p: { x: number; t: number }[]) => p.map((q) => `${X(q.x).toFixed(1)},${Y(q.t).toFixed(1)}`).join(' ');
  const segs = r.profile.slice(1);
  const share = (t: number) => (t - tinf) / (tb - tinf);
  return (
    <Svg width={width} height={h}>
      <G>
        <Rect x={left - 16} y={8} width={16} height={48} fill={c.textFaint} fillOpacity={0.35} stroke={c.textFaint} strokeWidth={1} />
        {segs.map((p, i) => (
          <Rect key={i} x={X(r.profile[i]!.x)} y={24} width={Math.max(0.5, X(p.x) - X(r.profile[i]!.x)) + 0.4} height={16} fill={c.accent} fillOpacity={0.12 + 0.75 * Math.max(0, Math.min(1, share(p.t)))} />
        ))}
        <Rect x={left} y={24} width={right - left} height={16} fill="none" stroke={c.accent} strokeWidth={1.5} />
        <SvgText x={left - 8} y={68} fill={c.text} fontSize={11} textAnchor="middle">
          base
        </SvgText>
        <SvgText x={right} y={68} fill={c.text} fontSize={11} textAnchor="end">
          {r.input.tip === 'infinite' ? 'goes on' : 'tip'}
        </SvgText>
      </G>
      <G>
        <Line x1={left} y1={Y(tinf)} x2={right} y2={Y(tinf)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="2 3" />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textFaint} strokeWidth={1} />
        <SvgText x={left - 4} y={Y(tb) + 4} fill={c.text} fontSize={11} textAnchor="end">
          {showFin(tb)}
        </SvgText>
        <SvgText x={left - 4} y={Y(tinf) + 4} fill={c.text} fontSize={11} textAnchor="end">
          {showFin(tinf)}
        </SvgText>
        {r.input.tip !== 'infinite' ? <Polyline points={pts(r.infinite)} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" /> : null}
        <Polyline points={pts(r.profile)} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
        <SvgText x={left} y={h - 8} fill={c.text} fontSize={11}>
          x = 0
        </SvgText>
        <SvgText x={right} y={h - 8} fill={c.text} fontSize={11} textAnchor="end">
          {`x = ${showFin(L * 1000)} mm`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function FinLab() {
  const { c } = useTheme();
  const [shape, setShape] = useState<FinShape>(START.shape);
  const [tip, setTip] = useState<FinTip>(START.tip);
  const [d, setD] = useState(START.d);
  const [w, setW] = useState(START.w);
  const [L, setL] = useState(START.L);
  const [k, setK] = useState(START.k);
  const [h, setH] = useState(START.h);
  const [tb, setTb] = useState(START.tb);
  const [tinf, setTinf] = useState(START.tinf);
  const [width, setWidth] = useState(320);
  const parsed = parseFin(shape, tip, d, w, L, k, h, tb, tinf);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FinResult>(first);
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFin(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 96 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );
  const pick = (e: Example) => {
    setShape(e.shape);
    setTip(e.tip);
    setD(e.d);
    setW(e.w);
    setL(e.L);
    setK(e.k);
    setH(e.h);
    setTb(e.tb);
    setTinf(e.tinf);
  };
  const isOn = (e: Example) => e.shape === shape && e.tip === tip && e.d === d && (shape === 'pin' || e.w === w) && e.L === L && e.k === k && e.h === h && e.tb === tb && e.tinf === tinf;

  return (
    <Screen title="Fins" subtitle="Heat transfer from a pin or plate fin: m, heat flow, fin efficiency, effectiveness and the temperature along the fin for each tip condition." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={isOn(e)} onPress={() => pick(e)} testID={`fin-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Pin fin (round)" selected={shape === 'pin'} onPress={() => setShape('pin')} testID="fin-shape-pin" />
              <Chip label="Plate fin (rectangular)" selected={shape === 'plate'} onPress={() => setShape('plate')} testID="fin-shape-plate" />
            </Row>
            <Row wrap gap={space.xs}>
              {FIN_TIPS.map((t) => (
                <Chip key={t.id} label={t.name} selected={tip === t.id} onPress={() => setTip(t.id)} testID={`fin-tip-${t.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field(shape === 'pin' ? 'Diameter D (mm)' : 'Thickness t (mm)', d, setD, 'fin-d')}
              {shape === 'plate' ? field('Width w (mm)', w, setW, 'fin-w') : null}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Length L (mm)', L, setL, 'fin-l')}
              {field('k, W/(m·K)', k, setK, 'fin-k')}
              {field('h, W/(m²·K)', h, setH, 'fin-h')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Base Tb (°C)', tb, setTb, 'fin-tb')}
              {field('Air T∞ (°C)', tinf, setTinf, 'fin-tinf')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fin-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fin-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="fin-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Temperature along the fin</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The fin shaded by temperature, and its temperature from ${showFin(r.input.tb)} °C at the base${r.tTip === null ? '' : ` to ${showFin(r.tTip)} °C at the tip`}, approaching the air at ${showFin(r.input.tinf)} °C.`}
            >
              <Diagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="This fin" />
              {r.input.tip !== 'infinite' ? <LegendItem color={c.secondary} mark="- -" label="Infinitely long fin" /> : null}
              <LegendItem color={c.textFaint} mark="···" label="Air temperature" />
            </Row>
            <T variant="small" tone="muted" testID="fin-compare">
              {r.input.tip === 'infinite'
                ? `Over the first ${showFin(r.input.L * 1000)} mm the temperature falls to ${showFin(r.infinite.at(-1)!.t)} °C.`
                : `An infinitely long fin of the same section would give ${showFin(Math.abs(r.M))} W; this one gives ${showFin((r.q / r.M) * 100)}% of that.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'m = √(hP ÷ kAc) sets how fast the fin cools along its length. With an insulated tip q = √(hPkAc)·θb·tanh(mL) and the fin efficiency is tanh(mL) ÷ mL.'}</T>
            <T variant="small">{'Once mL passes about 2.65 a longer fin adds almost nothing (it is within 1% of an infinitely long one). The corrected length Lc = L + Ac/P lets the simpler insulated-tip formula stand in for a convective tip.'}</T>
            <T variant="small">{'Fins pay off when effectiveness is well above 2: thin fins of a good conductor in air (low h). With high h or poor conductors they can be useless.'}</T>
            <T variant="caption" tone="faint">
              {'Steady one-dimensional conduction, uniform cross-section, constant k and h, no radiation, no contact resistance at the base. Tapered and annular fins are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fin" />
      </Stack>
    </Screen>
  );
}
