import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSyncGen, sig4, solveSyncGen, type SyncGenResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  phases: '1' | '3';
  kva: string;
  vl: string;
  ra: string;
  source: 'xs' | 'test';
  xs: string;
  voc: string;
  isc: string;
  pf: string;
  kind: 'lag' | 'lead';
  load: string;
}

const EXAMPLES: Example[] = [
  { label: '1600 kVA, 0.8 lagging', phases: '3', kva: '1600', vl: '13500', ra: '1.5', source: 'xs', xs: '30', voc: '', isc: '', pf: '0.8', kind: 'lag', load: '1' },
  { label: 'Same, 0.8 leading', phases: '3', kva: '1600', vl: '13500', ra: '1.5', source: 'xs', xs: '30', voc: '', isc: '', pf: '0.8', kind: 'lead', load: '1' },
  { label: 'From OC and SC tests', phases: '1', kva: '50', vl: '500', ra: '0.2', source: 'test', xs: '', voc: '450', isc: '200', pf: '0.8', kind: 'lag', load: '1' },
  { label: 'Half load, unity pf', phases: '3', kva: '500', vl: '3300', ra: '0.6', source: 'xs', xs: '6', voc: '', isc: '', pf: '1', kind: 'lag', load: '0.5' },
];

/** Arrow from (x1, y1) to (x2, y2) with a small head. */
function Arrow({ x1, y1, x2, y2, color, width }: { x1: number; y1: number; x2: number; y2: number; color: string; width: number }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const h = Math.min(9, len / 2);
  return (
    <G>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} />
      {len > 2 ? (
        <G>
          <Line x1={x2} y1={y2} x2={x2 - h * Math.cos(a - 0.4)} y2={y2 - h * Math.sin(a - 0.4)} stroke={color} strokeWidth={width} />
          <Line x1={x2} y1={y2} x2={x2 - h * Math.cos(a + 0.4)} y2={y2 - h * Math.sin(a + 0.4)} stroke={color} strokeWidth={width} />
        </G>
      ) : null}
    </G>
  );
}

/** Phasor diagram per phase: V on the axis, I at φ, then I·Ra parallel to I and I·Xs at 90° ahead of it, closing on E. */
function Phasors({ r, width }: { r: SyncGenResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 420);
  const h = 250;
  const phi = Math.acos(r.input.pf) * (r.input.kind === 'lag' ? 1 : -1);
  const ux = Math.cos(phi);
  const uy = -Math.sin(phi); // current direction in maths axes (y up)
  const p1 = { x: r.v, y: 0 };
  const p2 = { x: r.v + r.i * r.input.ra * ux, y: r.i * r.input.ra * uy };
  const p3 = { x: r.er, y: r.ei };
  const xs = [0, p1.x, p2.x, p3.x];
  const ys = [0, p1.y, p2.y, p3.y, -0.45 * r.v * Math.sin(Math.abs(phi)) - 1, 0.45 * r.v * Math.sin(Math.abs(phi)) + 1];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = 26;
  const sc = Math.min((w - 2 * pad - 40) / (maxX - minX || 1), (h - 2 * pad) / (maxY - minY || 1));
  const X = (x: number) => pad + (x - minX) * sc;
  const Y = (y: number) => h - pad - (y - minY) * sc;
  // Current drawn at half the length of V, only to show its direction.
  const iLen = 0.45 * r.v;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={X(0)} y1={Y(0)} x2={X(maxX)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
        <Arrow x1={X(0)} y1={Y(0)} x2={X(p1.x)} y2={Y(0)} color={c.text} width={2.5} />
        <SvgText x={X(p1.x / 2)} y={Y(0) + 16} fontSize={11} fill={c.text} textAnchor="middle">
          {`V = ${sig4(r.v)}`}
        </SvgText>
        <Arrow x1={X(0)} y1={Y(0)} x2={X(iLen * ux)} y2={Y(iLen * uy)} color={c.warning} width={2} />
        <SvgText x={X(iLen * ux) + 4} y={Y(iLen * uy) + (uy < 0 ? 14 : -4)} fontSize={11} fill={c.text}>
          I
        </SvgText>
        <Arrow x1={X(p1.x)} y1={Y(p1.y)} x2={X(p2.x)} y2={Y(p2.y)} color={c.danger} width={2.5} />
        <Arrow x1={X(p2.x)} y1={Y(p2.y)} x2={X(p3.x)} y2={Y(p3.y)} color={c.secondary} width={2.5} />
        <SvgText x={X(p3.x) + 6} y={Y((p2.y + p3.y) / 2) + 4} fontSize={11} fill={c.text}>
          {`I·Xs = ${sig4(r.i * r.xs)}`}
        </SvgText>
        <Arrow x1={X(0)} y1={Y(0)} x2={X(p3.x)} y2={Y(p3.y)} color={c.accent} width={3} />
        <SvgText x={X(p3.x / 2) - 6} y={Y(p3.y / 2) - 8} fontSize={11} fontWeight="700" fill={c.text} textAnchor="end">
          {`E = ${sig4(r.e)}`}
        </SvgText>
        <SvgText x={X(0)} y={14} fontSize={10} fill={c.text}>
          {`φ = ${sig4((Math.abs(phi) * 180) / Math.PI)}°${phi > 0 ? ' lagging' : phi < 0 ? ' leading' : ''}, δ = ${sig4(r.delta)}°`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** Regulation at the same load across power factors, leading on the left to lagging on the right. */
function RegBars({ r, width }: { r: SyncGenResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 420);
  const h = 170;
  const top = 14;
  const bottom = 34;
  const n = r.curve.length;
  const regs = r.curve.map((p) => p.reg);
  const hi = Math.max(0, ...regs);
  const lo = Math.min(0, ...regs);
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (h - top - bottom);
  const bw = (w - 8) / n;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={4} y1={y(0)} x2={w - 4} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
        {r.curve.map((p, k) => {
          const x = 4 + k * bw;
          const here = p.kind === 'unity' ? r.input.pf === 1 : p.kind === r.input.kind && Math.abs(p.pf - r.input.pf) < 1e-9;
          const col = p.reg >= 0 ? c.secondary : c.accent;
          return (
            <G key={`${p.kind}-${p.pf}`}>
              <Rect x={x + bw * 0.15} y={Math.min(y(p.reg), y(0))} width={bw * 0.7} height={Math.max(1, Math.abs(y(p.reg) - y(0)))} fill={col} fillOpacity={here ? 0.9 : 0.4} stroke={here ? c.text : 'none'} strokeWidth={1.5} />
              <SvgText x={x + bw / 2} y={h - bottom + 14} fontSize={9} fill={c.text} textAnchor="middle">
                {p.kind === 'unity' ? '1' : sig4(p.pf)}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={4} y={h - 4} fontSize={9} fill={c.text}>
          ← leading
        </SvgText>
        <SvgText x={w - 4} y={h - 4} fontSize={9} fill={c.text} textAnchor="end">
          lagging →
        </SvgText>
      </G>
    </Svg>
  );
}

export default function SyncGenLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [phases, setPhases] = useState<'1' | '3'>(e0.phases);
  const [kva, setKva] = useState(e0.kva);
  const [vl, setVl] = useState(e0.vl);
  const [ra, setRa] = useState(e0.ra);
  const [source, setSource] = useState<'xs' | 'test'>(e0.source);
  const [xs, setXs] = useState(e0.xs);
  const [voc, setVoc] = useState(e0.voc);
  const [isc, setIsc] = useState(e0.isc);
  const [pf, setPf] = useState(e0.pf);
  const [kind, setKind] = useState<'lag' | 'lead'>(e0.kind);
  const [load, setLoad] = useState(e0.load);
  const [width, setWidth] = useState(320);
  const parsed = parseSyncGen(phases, kva, vl, ra, source, xs, voc, isc, pf, kind, load);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SyncGenResult>(() => solveSyncGen(parseSyncGen(e0.phases, e0.kva, e0.vl, e0.ra, e0.source, e0.xs, e0.voc, e0.isc, e0.pf, e0.kind, e0.load).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSyncGen(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setPhases(e.phases);
    setKva(e.kva);
    setVl(e.vl);
    setRa(e.ra);
    setSource(e.source);
    setXs(e.xs);
    setVoc(e.voc);
    setIsc(e.isc);
    setPf(e.pf);
    setKind(e.kind);
    setLoad(e.load);
  };
  const isEx = (e: Example) =>
    phases === e.phases && kva === e.kva && vl === e.vl && ra === e.ra && source === e.source && (source === 'xs' ? xs === e.xs : voc === e.voc && isc === e.isc) && pf === e.pf && kind === e.kind && load === e.load;
  const zero = r.zeroPf === null ? 'No leading power factor brings the regulation to zero at this load.' : `Zero regulation at this load needs a power factor of ${sig4(r.zeroPf)} leading.`;

  return (
    <Screen title="Alternator regulation: EMF method" subtitle="How far the terminal voltage of a synchronous generator rises when full load is thrown off, from the synchronous impedance and a phasor diagram." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={isEx(e)} onPress={() => apply(e)} testID={`sg-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Single-phase" selected={phases === '1'} onPress={() => setPhases('1')} testID="sg-phase-1" />
              <Chip label="Three-phase, star" selected={phases === '3'} onPress={() => setPhases('3')} testID="sg-phase-3" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Rating (kVA)" value={kva} onChangeText={setKva} keyboardType="decimal-pad" testID="sg-kva" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label={phases === '3' ? 'Rated line voltage (V)' : 'Rated voltage (V)'} value={vl} onChangeText={setVl} keyboardType="decimal-pad" testID="sg-vl" />
              </View>
            </Row>
            <Input label="Armature resistance Ra (Ω per phase)" value={ra} onChangeText={setRa} keyboardType="decimal-pad" testID="sg-ra" />
            <Row wrap gap={space.xs}>
              <Chip label="Xs given" selected={source === 'xs'} onPress={() => setSource('xs')} testID="sg-source-xs" />
              <Chip label="From OC and SC tests" selected={source === 'test'} onPress={() => setSource('test')} testID="sg-source-test" />
            </Row>
            {source === 'xs' ? (
              <Input label="Synchronous reactance Xs (Ω per phase)" value={xs} onChangeText={setXs} keyboardType="decimal-pad" testID="sg-xs" />
            ) : (
              <Row gap={space.sm}>
                <View style={{ flex: 1 }}>
                  <Input label={phases === '3' ? 'Open-circuit line voltage (V)' : 'Open-circuit voltage (V)'} value={voc} onChangeText={setVoc} keyboardType="decimal-pad" testID="sg-voc" />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Short-circuit current, same field (A)" value={isc} onChangeText={setIsc} keyboardType="decimal-pad" testID="sg-isc" />
                </View>
              </Row>
            )}
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Power factor" value={pf} onChangeText={setPf} keyboardType="decimal-pad" testID="sg-pf" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Load (× full load)" value={load} onChangeText={setLoad} keyboardType="decimal-pad" testID="sg-load" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Lagging" selected={kind === 'lag'} onPress={() => setKind('lag')} testID="sg-kind-lag" />
              <Chip label="Leading" selected={kind === 'lead'} onPress={() => setKind('lead')} testID="sg-kind-lead" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="sg-steps">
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
            <T variant="h3">Phasor diagram (per phase)</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Phasor diagram: V ${sig4(r.v)} volts on the reference axis, current ${sig4(r.i)} amps at ${sig4(r.input.pf)} power factor, I Ra ${sig4(r.i * r.input.ra)} volts parallel to I, I Xs ${sig4(r.i * r.xs)} volts at right angles, and E ${sig4(r.e)} volts at load angle ${sig4(r.delta)} degrees.`}
            >
              <Phasors r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="→" label="Terminal voltage V" />
              <LegendItem color={c.warning} mark="→" label="Current I (direction only)" />
              <LegendItem color={c.danger} mark="→" label={`I·Ra = ${sig4(r.i * r.input.ra)} V`} />
              <LegendItem color={c.secondary} mark="→" label="I·Xs, 90° ahead of I" />
              <LegendItem color={c.accent} mark="→" label="EMF E" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Regulation and power factor</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Regulation at this load from 0.6 leading, ${sig4(r.curve[0]!.reg)} per cent, to 0.6 lagging, ${sig4(r.curve.at(-1)!.reg)} per cent.`}>
              <RegBars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▮" label="Voltage rises when load is removed" />
              <LegendItem color={c.accent} mark="▮" label="Voltage falls (negative regulation)" />
            </Row>
            <T variant="small" testID="sg-zero">
              {zero}
            </T>
            <MonoTable
              label="Regulation at this load for each power factor"
              header={['pf', 'E per phase (V)', 'Regulation (%)']}
              rows={r.curve.map((p) => [p.kind === 'unity' ? 'unity' : `${sig4(p.pf)} ${p.kind === 'lag' ? 'lag' : 'lead'}`, sig4(p.e), sig4(p.reg)])}
              testID="sg-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Regulation = (E − V) ÷ V × 100, where E is the no-load EMF at the same field current and speed. E = V + I(Ra + jXs) per phase.'}</T>
            <T variant="small">{'Lagging loads give positive regulation (the voltage rises when load is thrown off); a leading load can make it zero or negative, because the armature reaction then strengthens the field.'}</T>
            <T variant="small">{'From tests: Zs = open-circuit phase voltage ÷ short-circuit current at the same field current, and Xs = √(Zs² − Ra²).'}</T>
            <T variant="caption" tone="faint">
              {'The EMF method assumes an unsaturated, linear machine and so overestimates the regulation; the MMF, ZPF (Potier) and ASA methods allow for saturation. Three-phase machines are taken as star connected, Ra is the effective (AC) resistance, and leakage and armature reaction are lumped into Xs.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="syncgen" />
      </Stack>
    </Screen>
  );
}
