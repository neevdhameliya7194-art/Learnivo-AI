import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { CLIPPER_INFO, CLIPPER_KINDS, fmtClipper, parseClipper, solveClipper, type ClipperKind, type ClipperResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { kind: ClipperKind; vm: string; vd: string; vref: string; vref2: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Silicon diode clips at 0.7 V', f: { kind: 'above', vm: '10', vd: '0.7', vref: '0', vref2: '' } },
  { label: 'Biased: cut below −3.7 V', f: { kind: 'below', vm: '10', vd: '0.7', vref: '-3', vref2: '' } },
  { label: 'Two-level clipper', f: { kind: 'both', vm: '12', vd: '0.7', vref: '5', vref2: '-3' } },
  { label: 'Positive clamper', f: { kind: 'posclamp', vm: '10', vd: '0.7', vref: '0', vref2: '' } },
  { label: 'Negative clamper, 2 V bias', f: { kind: 'negclamp', vm: '10', vd: '0.7', vref: '2', vref2: '' } },
];

const f4 = fmtClipper;
const parse = (f: Fields) => parseClipper(f.kind, f.vm, f.vd, f.vref, f.vref2);

/** Two cycles of vin (dashed) and vout (solid), the clipping levels, and shading where a diode conducts. */
function Waves({ r, width }: { r: ClipperResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 230;
  const left = 46;
  const right = 10;
  const top = 14;
  const bottom = h - 26;
  const vm = r.input.vm;
  const hi = Math.max(vm, r.max) * 1.08;
  const lo = Math.min(-vm, r.min) * 1.08;
  const x = (deg: number) => left + (deg / 720) * (w - left - right);
  const y = (v: number) => top + ((hi - v) / (hi - lo)) * (bottom - top);
  const pts = [...r.samples, ...r.samples.slice(1).map(([d, a, b]) => [d + 360, a, b] as [number, number, number])];
  const path = (i: 1 | 2) => pts.map((p, k) => `${k ? 'L' : 'M'} ${x(p[0]).toFixed(1)} ${y(p[i]).toFixed(1)}`).join(' ');
  const levels: { v: number; label: string }[] = [];
  if (r.upper !== null && r.upper < hi) levels.push({ v: r.upper, label: `${f4(r.upper)} V` });
  if (r.lower !== null && r.lower > lo) levels.push({ v: r.lower, label: `${f4(r.lower)} V` });
  // Stretches where a diode conducts (vout differs from vin), merged into solid bands.
  const bands: [number, number][] = [];
  if (r.shift === null) {
    for (const [d, a, b] of pts) {
      if (Math.abs(a - b) < 1e-9) continue;
      const lo2 = Math.max(0, d - 1.5);
      const hi2 = Math.min(720, d + 1.5);
      const lastBand = bands[bands.length - 1];
      if (lastBand && lo2 <= lastBand[1] + 1e-9) lastBand[1] = hi2;
      else bands.push([lo2, hi2]);
    }
  }
  // Axis values: 0, the highest and the lowest output, skipping any that would print on top of another.
  const ticks: number[] = [];
  for (const v of [0, r.max, r.min]) if (ticks.every((t) => Math.abs(y(t) - y(v)) >= 12)) ticks.push(v);
  return (
    <Svg width={w} height={h}>
      {bands.map(([a, b]) => (
        <Rect key={`s${a}`} x={x(a)} y={top} width={x(b) - x(a)} height={bottom - top} fill={c.accent} fillOpacity={0.12} />
      ))}
      <Line x1={left} y1={y(0)} x2={w - right} y2={y(0)} stroke={c.text} strokeOpacity={0.5} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.text} strokeOpacity={0.5} />
      {ticks.map((v) => (
        <SvgText key={`t${v}`} x={left - 4} y={y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {f4(v)}
        </SvgText>
      ))}
      {levels.map((l) => (
        <G key={l.label}>
          <Line x1={left} y1={y(l.v)} x2={w - right} y2={y(l.v)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="6 4" />
        </G>
      ))}
      {r.shift !== null ? <Line x1={left} y1={y(r.shift)} x2={w - right} y2={y(r.shift)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="2 4" /> : null}
      <Path d={path(1)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" fill="none" />
      <Path d={path(2)} stroke={c.accent} strokeWidth={2.5} fill="none" />
      {[0, 180, 360, 540, 720].map((d) => (
        <SvgText key={`d${d}`} x={x(d)} y={h - 8} fontSize={10} textAnchor="middle" fill={c.text}>
          {`${d}°`}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function ClipperLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(EXAMPLES[0]!.f);
  const [width, setWidth] = useState(320);
  const set = (k: keyof Fields) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const parsed = parse(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ClipperResult>(() => solveClipper(parse(EXAMPLES[0]!.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveClipper(parsed.values));
  const r = last;
  const info = CLIPPER_INFO[r.input.kind];
  const clamp = r.shift !== null;

  return (
    <Screen title="Diode clippers and clampers" subtitle="Feed a sine wave through a diode circuit: see where it is clipped or how far it is shifted, with real diode drops and bias batteries." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`cl-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Circuit</T>
            <Row wrap gap={space.xs}>
              {CLIPPER_KINDS.map((k) => (
                <Chip key={k} label={CLIPPER_INFO[k].short} selected={f.kind === k} onPress={() => setF((o) => ({ ...o, kind: k }))} testID={`cl-kind-${k}`} />
              ))}
            </Row>
            <Input label="Peak input Vm (V): vin = Vm·sin ωt" value={f.vm} onChangeText={set('vm')} keyboardType="decimal-pad" testID="cl-vm" />
            <Input label="Diode drop Vγ (V): 0 ideal, 0.3 germanium, 0.7 silicon" value={f.vd} onChangeText={set('vd')} keyboardType="decimal-pad" testID="cl-vd" />
            <Input label={f.kind === 'both' ? 'Upper battery V1 (V)' : 'Bias battery Vref (V), 0 for none'} value={f.vref} onChangeText={set('vref')} keyboardType="numbers-and-punctuation" testID="cl-vref" />
            {f.kind === 'both' ? <Input label="Lower battery V2 (V)" value={f.vref2} onChangeText={set('vref2')} keyboardType="numbers-and-punctuation" testID="cl-vref2" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="cl-rule">
              {`${info.name}. ${info.rule}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Input and output, two cycles</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Waveforms: vin is a ${f4(r.input.vm)} volt sine; vout runs from ${f4(r.min)} to ${f4(r.max)} volts.`}
            >
              <Waves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="┅" label="vin" />
              <LegendItem color={c.accent} mark="━" label="vout" />
              {clamp ? <LegendItem color={c.secondary} mark="┈" label={`average of vout (${f4(r.shift!)} V)`} /> : <LegendItem color={c.danger} mark="┅" label="clipping level" />}
              {clamp ? null : <LegendItem color={c.accent} mark="▒" label="a diode conducts" />}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={s} variant="small" testID={`cl-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable
              label="Output values"
              header={['Quantity', 'Value']}
              rows={[
                ['Highest vout', `${f4(r.max)} V`],
                ['Lowest vout', `${f4(r.min)} V`],
                ['Peak to peak', `${f4(r.pp)} V`],
                ['Average (DC)', `${f4(r.avg)} V`],
                ...(clamp ? [['Capacitor voltage', `${f4(Math.abs(r.shift!))} V`]] : [['Diode conducts', `${f4(r.conducting! * 100)}% of a cycle`]]),
              ]}
              testID="cl-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A clipper cuts off the part of the wave beyond a level: series or shunt, the level is the bias battery plus or minus the diode drop. A clamper keeps the shape and adds a DC level: the capacitor charges to the peak once, then holds it.'}</T>
            <T variant="small">{'Peak to peak: a clipper reduces it, a clamper never changes it. Positive clamper: the lowest point sits at Vref − Vγ. Negative clamper: the highest point sits at Vref + Vγ.'}</T>
            <T variant="small">{'Quick check: put vin = +Vm and vin = −Vm through the circuit rule to get the two extremes of vout.'}</T>
            <T variant="caption" tone="faint">{'The diode is a fixed drop Vγ with no resistance; real diodes round the corners and leak a little. Clampers are shown in steady state with RC much longer than the period, after the first cycle charges the capacitor.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="clipper" />
      </Stack>
    </Screen>
  );
}
