import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { amHz, amSig, amWatts, parseAmMod, solveAmMod, type AmModMode, type AmModResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const MODES: { id: AmModMode; label: string }[] = [
  { id: 'amps', label: 'From Ac and Am' },
  { id: 'envelope', label: 'From the envelope (Vmax, Vmin)' },
];

const EXAMPLES: { label: string; mode: AmModMode; a: string; b: string; fc: string; fm: string; r: string }[] = [
  { label: 'Broadcast AM, μ = 0.5', mode: 'amps', a: '100', b: '50', fc: '1000', fm: '5', r: '50' },
  { label: 'Full modulation, μ = 1', mode: 'amps', a: '10', b: '10', fc: '500', fm: '10', r: '50' },
  { label: 'Scope trace 15 V and 5 V', mode: 'envelope', a: '15', b: '5', fc: '100', fm: '2', r: '10' },
  { label: 'Overmodulated, μ = 1.5', mode: 'amps', a: '10', b: '15', fc: '200', fm: '10', r: '50' },
];

/** A few message cycles of the AM wave with its envelope. The carrier is drawn slower than real. */
function Wave({ r, width }: { r: AmModResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 190;
  const { ac, fc, fm } = r.input;
  const cycles = 2;
  // Draw at most 16 carrier cycles per message cycle so the carrier stays visible on a phone.
  const ratio = Math.min(fc / fm, 16);
  const peak = Math.max(r.vmax, Math.abs(r.vmin), ac) * 1.08;
  const px = (t: number) => 10 + (t / cycles) * (w - 20);
  const py = (v: number) => h / 2 + 8 - (v / peak) * (h / 2 - 14);
  const n = 900;
  const env = (t: number) => ac * (1 + r.mu * Math.cos(2 * Math.PI * t));
  const pts = (f: (t: number) => number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * cycles;
      return `${i ? 'L' : 'M'}${px(t).toFixed(1)},${py(f(t)).toFixed(1)}`;
    }).join(' ');
  const wave = pts((t) => env(t) * Math.cos(2 * Math.PI * ratio * t));
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={10} y1={py(0)} x2={w - 10} y2={py(0)} stroke={c.textMuted} strokeWidth={0.6} />
        <Path d={wave} stroke={c.accent} strokeWidth={1.2} fill="none" />
        <Path d={pts(env)} stroke={c.warning} strokeWidth={2} fill="none" strokeDasharray="6 4" />
        <Path d={pts((t) => -env(t))} stroke={c.warning} strokeWidth={2} fill="none" strokeDasharray="6 4" />
        <SvgText x={12} y={12} fontSize={10} fill={c.text}>
          {`Envelope: Vmax = ${amSig(r.vmax)} V, Vmin = ${amSig(r.vmin)} V`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** The one-sided spectrum: carrier at fc and the two side frequencies fc ± fm. */
function Spectrum({ r, width }: { r: AmModResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 170;
  const base = h - 34;
  const top = 26;
  const scale = (v: number) => (v / r.input.ac) * (base - top);
  const xs = [w / 2 - w * 0.28, w / 2, w / 2 + w * 0.28];
  const lines: { x: number; amp: number; color: string; label: string }[] = [
    { x: xs[0]!, amp: r.sideAmp, color: c.secondary, label: amHz(r.lsb) },
    { x: xs[1]!, amp: r.input.ac, color: c.accent, label: amHz(r.input.fc) },
    { x: xs[2]!, amp: r.sideAmp, color: c.secondary, label: amHz(r.usb) },
  ];
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={10} y1={base} x2={w - 10} y2={base} stroke={c.textMuted} strokeWidth={0.8} />
        {lines.map((l) => (
          <G key={l.label}>
            <Line x1={l.x} y1={base} x2={l.x} y2={base - Math.max(scale(l.amp), 1)} stroke={l.color} strokeWidth={4} />
            <SvgText x={l.x} y={base - Math.max(scale(l.amp), 1) - 5} fontSize={10} fill={c.text} textAnchor="middle">
              {`${amSig(l.amp)} V`}
            </SvgText>
            <SvgText x={l.x} y={base + 14} fontSize={10} fill={c.text} textAnchor="middle">
              {l.label}
            </SvgText>
          </G>
        ))}
        <Line x1={xs[0]!} y1={base + 22} x2={xs[2]!} y2={base + 22} stroke={c.text} strokeWidth={1} />
        <SvgText x={w / 2} y={base + 32} fontSize={10} fill={c.text} textAnchor="middle">
          {`bandwidth 2fm = ${amHz(r.bandwidth)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function AmModLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<AmModMode>(e0.mode);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [fc, setFc] = useState(e0.fc);
  const [fm, setFm] = useState(e0.fm);
  const [res, setRes] = useState(e0.r);
  const [width, setWidth] = useState(320);
  const parsed = parseAmMod(mode, a, b, fc, fm, res);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AmModResult>(() => solveAmMod(parseAmMod(e0.mode, e0.a, e0.b, e0.fc, e0.fm, e0.r).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAmMod(parsed.values));
  const r = last;
  const i = r.input;
  const env = mode === 'envelope';

  return (
    <Screen title="Amplitude modulation" subtitle="A carrier whose amplitude follows a message tone: modulation index, envelope, side frequencies, bandwidth and how little of the power carries the message." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && a === e.a && b === e.b && fc === e.fc && fm === e.fm && res === e.r}
                  onPress={() => {
                    setMode(e.mode);
                    setA(e.a);
                    setB(e.b);
                    setFc(e.fc);
                    setFm(e.fm);
                    setRes(e.r);
                  }}
                  testID={`amm-example-${n}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`amm-mode-${m.id}`} />
              ))}
            </Row>
            <Input label={env ? 'Vmax, peak of the envelope (V)' : 'Carrier amplitude Ac (V)'} value={a} onChangeText={setA} keyboardType="decimal-pad" testID="amm-a" />
            <Input label={env ? 'Vmin, trough of the envelope (V)' : 'Message amplitude Am (V)'} value={b} onChangeText={setB} keyboardType="decimal-pad" testID="amm-b" />
            <Input label="Carrier frequency fc (kHz)" value={fc} onChangeText={setFc} keyboardType="decimal-pad" testID="amm-fc" />
            <Input label="Message frequency fm (kHz)" value={fm} onChangeText={setFm} keyboardType="decimal-pad" testID="amm-fm" />
            <Input label="Load resistance R (Ω)" value={res} onChangeText={setRes} keyboardType="decimal-pad" testID="amm-r" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="amm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="amm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="amm-working">
              {`${i.mode === 'envelope' ? `Ac = (Vmax + Vmin)/2 = ${amSig(i.ac)} V and Am = (Vmax − Vmin)/2 = ${amSig(i.am)} V, so ` : ''}μ = Am/Ac = ${amSig(i.am)}/${amSig(i.ac)} = ${amSig(r.mu)}. Pc = Ac²/(2R) = ${amSig(i.ac)}²/(2 × ${amSig(i.r)}) = ${amWatts(r.pc)}; each sideband μ²Pc/4 = ${amWatts(r.pSide)}; Pt = Pc(1 + μ²/2) = ${amWatts(r.pt)}. Efficiency μ²/(2 + μ²) = ${amSig(r.efficiency * 100)}%; the antenna current rises by √(1 + μ²/2) = ${amSig(r.currentRatio)} times.`}
            </T>
            {r.over ? (
              <T variant="small" tone="danger" testID="amm-over">
                {`μ is above 1, so the envelope Ac(1 + μ cos ωm t) goes negative (to ${amSig(r.vmin)} V): the carrier's phase flips, an envelope detector cuts the troughs off and the message comes out distorted, with extra side frequencies that widen the band.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The AM wave and its envelope</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Two message cycles of the AM wave; the envelope swings between ${amSig(r.vmax)} V and ${amSig(r.vmin)} V.`}
            >
              <Wave r={r} width={width} />
            </View>
            {i.fc / i.fm > 16 ? (
              <T variant="caption" tone="faint">
                {`The carrier is drawn with 16 cycles per message cycle; the real wave has ${amSig(i.fc / i.fm)}.`}
              </T>
            ) : null}
            <T variant="h3">Spectrum</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Carrier of ${amSig(i.ac)} V at ${amHz(i.fc)} with side frequencies of ${amSig(r.sideAmp)} V at ${amHz(r.lsb)} and ${amHz(r.usb)}.`}>
              <Spectrum r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Carrier" />
              <LegendItem color={c.warning} mark="┅" label="Envelope" />
              <LegendItem color={c.secondary} mark="┃" label="Side frequencies" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Other ways to send the same tone</T>
            <MonoTable
              label="Bandwidth and power of AM variants"
              header={['Type', 'Bandwidth', 'Power sent', 'Saving']}
              rows={[
                ['DSB-FC (AM)', amHz(r.bandwidth), amWatts(r.pt), '—'],
                ['DSB-SC', amHz(r.bandwidth), amWatts(2 * r.pSide), r.pt > 0 ? `${amSig((1 - (2 * r.pSide) / r.pt) * 100)}%` : '—'],
                ['SSB-SC', amHz(i.fm), amWatts(r.pSide), r.pt > 0 ? `${amSig((1 - r.pSide / r.pt) * 100)}%` : '—'],
              ]}
              testID="amm-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'s(t) = Ac[1 + μ cos ωm t] cos ωc t with μ = Am/Ac = (Vmax − Vmin)/(Vmax + Vmin). The spectrum is the carrier plus side frequencies at fc ± fm, each μAc/2 high, so the bandwidth is 2fm.'}</T>
            <T variant="small">{'Pt = Pc(1 + μ²/2) and It = Ic√(1 + μ²/2). Even at μ = 1 only one third of the power is in the sidebands; the carrier carries no information, which is why DSB-SC and SSB save power.'}</T>
            <T variant="small">{'Keep μ ≤ 1: above it the envelope crosses zero and a simple envelope detector distorts the message.'}</T>
            <T variant="caption" tone="faint">
              {'One sine message tone and an ideal linear modulator. Speech and music have many tones, so the band is twice the highest message frequency; with several tones, μ_total = √(μ1² + μ2² + …). Powers are into a resistive load.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ammod" />
      </Stack>
    </Screen>
  );
}
