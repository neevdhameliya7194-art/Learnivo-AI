import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtFm, parseFmMod, solveFmMod, type FmModResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { df: string; fm: string; fc: string; ac: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'FM radio: 75 kHz, 15 kHz tone', f: { df: '75', fm: '15', fc: '100000', ac: '10' } },
  { label: 'Narrowband: β = 0.2', f: { df: '1', fm: '5', fc: '1000', ac: '2' } },
  { label: 'β = 1', f: { df: '10', fm: '10', fc: '1000', ac: '5' } },
  { label: 'Carrier null: β = 2.405', f: { df: '2.405', fm: '1', fc: '500', ac: '1' } },
  { label: 'TV sound: 25 kHz, 5 kHz', f: { df: '25', fm: '5', fc: '5500', ac: '4' } },
];

const f4 = fmtFm;

/** Amplitude spectrum: one line per side frequency fc + n·fm, the Carson band shaded and the 1% band bracketed. */
function Spectrum({ r, width }: { r: FmModResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 210;
  const left = 12;
  const right = w - 12;
  const base = h - 40;
  const top = 22;
  const N = r.lines.length - 1;
  const X = (n: number) => left + ((n + N + 0.5) / (2 * N + 1)) * (right - left);
  const maxJ = Math.max(...r.lines.map((l) => Math.abs(l.j)));
  const Y = (j: number) => base - (Math.abs(j) / maxJ) * (base - top);
  const step = (right - left) / (2 * N + 1);
  const cs = Math.min(r.carsonPairs, N);
  const ns = r.nSig;
  return (
    <Svg width={w} height={h}>
      <Rect x={X(-cs) - step / 2} y={top - 12} width={X(cs) - X(-cs) + step} height={base - top + 12} fill={c.accent} fillOpacity={0.12} />
      <Line x1={left} y1={base} x2={right} y2={base} stroke={c.textMuted} strokeWidth={1} />
      {r.lines.flatMap((l) => (l.n === 0 ? [{ ...l, side: 0 }] : [{ ...l, side: -l.n }, { ...l, side: l.n }])).map((l) => {
        // J−n = (−1)^n Jn
        const j = l.side < 0 && l.n % 2 ? -l.j : l.j;
        const color = !l.significant ? c.textMuted : j >= 0 ? c.secondary : c.danger;
        return (
          <G key={`s-${l.side}`}>
            <Line x1={X(l.side)} y1={base} x2={X(l.side)} y2={Y(j)} stroke={color} strokeWidth={Math.max(2, Math.min(5, step * 0.4))} />
            {Math.abs(l.side) <= 12 && (N <= 8 || l.side % 2 === 0) ? (
              <SvgText x={X(l.side)} y={base + 12} fontSize={9} textAnchor="middle" fill={c.text}>
                {l.side === 0 ? 'fc' : `${l.side > 0 ? '+' : '−'}${Math.abs(l.side)}`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      <Line x1={X(-ns)} y1={base + 20} x2={X(ns)} y2={base + 20} stroke={c.warning} strokeWidth={2} />
      <Line x1={X(-ns)} y1={base + 15} x2={X(-ns)} y2={base + 25} stroke={c.warning} strokeWidth={2} />
      <Line x1={X(ns)} y1={base + 15} x2={X(ns)} y2={base + 25} stroke={c.warning} strokeWidth={2} />
      <SvgText x={(left + right) / 2} y={base + 34} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`1% band ${f4(r.bw1)} kHz`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={top - 2} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`Carson band ${f4(r.carson)} kHz`}
      </SvgText>
    </Svg>
  );
}

/** Two message cycles of the FM wave, drawn with a slower carrier so the bunching of cycles is visible. */
function Wave({ r, width }: { r: FmModResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 150;
  const mid = 62;
  const amp = 42;
  const left = 10;
  const right = w - 10;
  const cyc = 2;
  const ratio = 10; // drawn carrier cycles per message cycle
  const shownBeta = Math.min(r.beta, 4);
  const pts: string[] = [];
  const msg: string[] = [];
  const n = 600;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * cyc; // in message periods
    const x = left + (i / n) * (right - left);
    const y = mid - amp * Math.cos(2 * Math.PI * ratio * t + shownBeta * Math.sin(2 * Math.PI * t));
    pts.push(`${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    msg.push(`${i ? 'L' : 'M'} ${x.toFixed(1)} ${(h - 22 - 12 * Math.cos(2 * Math.PI * t)).toFixed(1)}`);
  }
  return (
    <Svg width={w} height={h}>
      <Path d={pts.join(' ')} fill="none" stroke={c.accent} strokeWidth={1.4} />
      <Path d={msg.join(' ')} fill="none" stroke={c.warning} strokeWidth={2} />
      <SvgText x={left} y={h - 2} fontSize={9} fill={c.text}>
        {`message (bottom) and FM wave, drawn with ${ratio} carrier cycles per message cycle${r.beta > 4 ? ' and β shown as 4' : ''}`}
      </SvgText>
    </Svg>
  );
}

export default function FmModLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseFmMod(f.df, f.fm, f.fc, f.ac);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FmModResult>(() => solveFmMod(parseFmMod(e0.f.df, e0.f.fm, e0.f.fc, e0.f.ac).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFmMod(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 120, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={testID} />
    </View>
  );
  const fc = r.input.fc;
  const fm = r.input.fm;

  return (
    <Screen title="Frequency modulation" subtitle="A tone-modulated FM wave: the modulation index, the Bessel-function side frequencies and their powers, and the bandwidth by Carson’s rule and by the 1% rule." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`fmm-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Peak deviation Δf (kHz)', 'df', 'fmm-df')}
              {field('Message fm (kHz)', 'fm', 'fmm-fm')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Carrier fc (kHz)', 'fc', 'fmm-fc')}
              {field('Carrier amplitude Ac (V)', 'ac', 'fmm-ac')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fmm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fmm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Spectrum</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Carrier at ${f4(fc)} kHz with amplitude ${f4(r.lines[0]!.amp)} V and side frequencies every ${f4(fm)} kHz: ${r.lines
                .slice(1, r.nSig + 1)
                .map((l) => `pair ${l.n} at ${f4(l.amp)} V`)
                .join(', ')}. Carson band ${f4(r.carson)} kHz, 1% band ${f4(r.bw1)} kHz.`}
              style={{ alignItems: 'center' }}
            >
              <Spectrum r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="|" label="Jn > 0" />
              <LegendItem color={c.danger} mark="|" label="Jn < 0 (phase reversed)" />
              <LegendItem color={c.textMuted} mark="|" label="|Jn| < 0.01" />
              <LegendItem color={c.accent} mark="▭" label="Carson band" />
              <LegendItem color={c.warning} mark="⊢⊣" label="1% band" />
            </Row>
            <T variant="small">{`Labels count side frequencies: +n sits at fc + n·fm = ${f4(fc)} + n·${f4(fm)} kHz.`}</T>
            <T variant="h3">The wave</T>
            <View accessible accessibilityRole="image" accessibilityLabel="The FM wave keeps a constant amplitude; its cycles bunch up where the message is high and spread out where it is low." style={{ alignItems: 'center' }}>
              <Wave r={r} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Side frequencies</T>
            <MonoTable
              label="Bessel side frequencies"
              header={['n', 'f (kHz)', 'Jn(β)', 'Amp (V)', 'Power %']}
              rows={r.lines.map((l) => [
                String(l.n),
                l.n === 0 ? f4(fc) : `${f4(fc)} ± ${f4(l.n * fm)}`,
                f4(l.j),
                f4(l.amp),
                f4(l.share * 100),
              ])}
              testID="fmm-table"
            />
            <T variant="small" testID="fmm-note">
              {r.narrowband
                ? 'With β this small, J1 is about β/2 and every later Jn is tiny: the spectrum looks like AM (carrier and one pair), but the lower side frequency is phase reversed.'
                : `${r.carsonPairs} pair${r.carsonPairs === 1 ? '' : 's'} sit inside Carson's band; the ${r.nSig}-pair 1% band is the stricter figure used for high-fidelity channels.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'β = Δf/fm. The deviation Δf follows the message amplitude; the side frequencies are spaced fm apart, so a louder tone widens the spectrum and a higher tone spreads the lines.'}</T>
            <T variant="small">{'The amplitude of an FM wave never changes, so its power Ac²/2 is fixed. Modulation only moves power from the carrier (J0²) into the side frequencies; at β = 2.405 the carrier disappears completely.'}</T>
            <T variant="small">{'Carson’s rule B ≈ 2(Δf + fm) holds about 98% or more of the power. The 1% rule counts every side frequency with |Jn| ≥ 0.01 and is wider for large β.'}</T>
            <T variant="caption" tone="faint">{'A single sine-wave message, ideal modulator and power into 1 Ω. Bessel values come from the power series and are accurate here for β up to 15. Pre-emphasis, FM noise, phase modulation and FM demodulators are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="fmmod" />
      </Stack>
    </Screen>
  );
}
