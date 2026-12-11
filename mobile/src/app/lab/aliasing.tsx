import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { ALIAS_UNITS, aliasSignal, parseAlias, showAlias, solveAlias, type AliasResult, type AliasUnit } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; freqs: string; fs: string; unit: AliasUnit };
const EXAMPLES: Ex[] = [
  { label: '3 and 7 Hz at 10 Hz', freqs: '3 7', fs: '10', unit: 'Hz' },
  { label: 'Same signal at 20 Hz', freqs: '3 7', fs: '20', unit: 'Hz' },
  { label: 'Wagon wheel: 23 Hz at 24 frames/s', freqs: '23', fs: '24', unit: 'Hz' },
  { label: 'Audio: 30 kHz at 44.1 kHz', freqs: '1 30', fs: '44.1', unit: 'kHz' },
  { label: 'Exactly at the Nyquist rate', freqs: '5', fs: '10', unit: 'Hz' },
];
const SAMPLES = 10;

/** The signal and its alias over ten sample periods, with the samples they share. */
function TimePlot({ r, width }: { r: AliasResult; width: number }) {
  const { c } = useTheme();
  const height = 170;
  const pad = { l: 10, r: 10, t: 12, b: 22 };
  const span = SAMPLES / r.input.fs;
  const x = (t: number) => pad.l + (t / span) * (width - pad.l - pad.r);
  const mid = (pad.t + height - pad.b) / 2;
  const amp = (height - pad.t - pad.b) / 2 - 4;
  const y = (v: number) => mid - v * amp;
  const n = Math.min(3000, Math.max(300, Math.ceil(40 * r.fmax * span)));
  const curve = (alias: boolean) => {
    const pts: string[] = [];
    for (let i = 0; i <= n; i++) {
      const t = (span * i) / n;
      pts.push(`${i === 0 ? 'M' : 'L'}${x(t).toFixed(1)},${y(aliasSignal(r, t, alias)).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  const anyAlias = r.components.some((cp) => cp.aliased);
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={pad.l} y1={mid} x2={width - pad.r} y2={mid} stroke={c.text} strokeOpacity={0.3} />
        <Path d={curve(false)} stroke={c.secondary} strokeWidth={1.2} fill="none" strokeOpacity={0.9} />
        {anyAlias ? <Path d={curve(true)} stroke={c.accent} strokeWidth={2.5} fill="none" /> : null}
        {Array.from({ length: SAMPLES + 1 }, (_, k) => {
          const t = k / r.input.fs;
          return (
            <G key={k}>
              <Line x1={x(t)} y1={mid} x2={x(t)} y2={y(aliasSignal(r, t, false))} stroke={c.warning} strokeWidth={1.5} />
              <Circle cx={x(t)} cy={y(aliasSignal(r, t, false))} r={4} fill={c.warning} />
            </G>
          );
        })}
        <SvgText x={pad.l} y={height - 6} fontSize={9} fill={c.text}>
          0
        </SvgText>
        <SvgText x={width - pad.r} y={height - 6} fontSize={9} fill={c.text} textAnchor="end">
          {`${SAMPLES} samples = ${showAlias(span)} ${r.input.unit === 'Hz' ? 's' : r.input.unit === 'kHz' ? 'ms' : 'µs'}`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** The frequency axis folded at fs/2: each input frequency and where it lands. */
function FoldPlot({ r, width }: { r: AliasResult; width: number }) {
  const { c } = useTheme();
  const height = 130;
  const pad = { l: 12, r: 16 };
  const base = 92;
  const fmax = Math.max(r.fmax, r.input.fs) * 1.08;
  const x = (f: number) => pad.l + (f / fmax) * (width - pad.l - pad.r);
  const marks: { f: number; label: string; strong: boolean }[] = [];
  for (let k = 1; k * r.input.fs / 2 <= fmax; k++) marks.push({ f: (k * r.input.fs) / 2, label: k === 1 ? 'fs/2' : k === 2 ? 'fs' : k % 2 === 0 ? `${k / 2}fs` : '', strong: k === 1 });
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={pad.l} y1={base} x2={width - pad.r} y2={base} stroke={c.text} strokeOpacity={0.5} />
        {marks.slice(0, 40).map((m) => (
          <G key={m.f}>
            <Line x1={x(m.f)} y1={22} x2={x(m.f)} y2={base + 4} stroke={m.strong ? c.danger : c.text} strokeOpacity={m.strong ? 1 : 0.3} strokeDasharray={m.strong ? undefined : '3 3'} strokeWidth={m.strong ? 2 : 1} />
            {m.label && marks.length <= 14 ? (
              <SvgText x={x(m.f)} y={base + 16} fontSize={9} fill={c.text} textAnchor="middle">
                {m.label}
              </SvgText>
            ) : null}
          </G>
        ))}
        <SvgText x={pad.l} y={base + 16} fontSize={9} fill={c.text}>
          0
        </SvgText>
        {r.components.map((cp, i) => {
          const h = 18 + ((i * 13) % 52);
          return (
            <G key={i}>
              {cp.aliased ? <Path d={`M${x(cp.f)},${base} Q${(x(cp.f) + x(cp.alias)) / 2},${base - h - 30} ${x(cp.alias)},${base}`} stroke={c.accent} strokeWidth={1.5} fill="none" strokeDasharray="4 3" /> : null}
              <Circle cx={x(cp.f)} cy={base} r={5} fill={c.secondary} />
              {cp.aliased ? <Circle cx={x(cp.alias)} cy={base} r={5} fill={c.accent} /> : null}
              <SvgText x={x(cp.f)} y={base + 28} fontSize={10} fill={c.text} textAnchor="middle" fontWeight="bold">
                {showAlias(cp.f)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function AliasingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [freqs, setFreqs] = useState(e0.freqs);
  const [fs, setFs] = useState(e0.fs);
  const [unit, setUnit] = useState<AliasUnit>(e0.unit);
  const [width, setWidth] = useState(320);
  const parsed = parseAlias(freqs, fs, unit);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AliasResult>(() => solveAlias(parseAlias(e0.freqs, e0.fs, e0.unit).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAlias(parsed.values));
  const r = last;
  const u = r.input.unit;

  return (
    <Screen title="Sampling and aliasing" subtitle="Sample a sum of cosines: the Nyquist rate, the frequency each component folds to, and the alias that passes through the very same samples." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={freqs === e.freqs && fs === e.fs && unit === e.unit}
                  onPress={() => {
                    setFreqs(e.freqs);
                    setFs(e.fs);
                    setUnit(e.unit);
                  }}
                  testID={`al-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {ALIAS_UNITS.map((x) => (
                <Chip key={x} label={x} selected={unit === x} onPress={() => setUnit(x)} testID={`al-unit-${x}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 2, flexBasis: 180 }}>
                <Input label={`Signal frequencies (${unit})`} value={freqs} onChangeText={setFreqs} autoCorrect={false} testID="al-freqs" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label={`Sampling frequency fs (${unit})`} value={fs} onChangeText={setFs} keyboardType="decimal-pad" testID="al-fs" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="al-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'The signal is x(t) = Σ cos(2πft), one cosine for each frequency. For a term like cos(400πt), the frequency is 400π/2π = 200.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="al-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.steps.map((s, i) => (
                <T key={i} variant="small" testID="al-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              <T variant="h3">Same samples, two signals</T>
            </View>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The signal over ${SAMPLES} sample periods with its samples marked${r.components.some((cp) => cp.aliased) ? `, and the slower alias signal at ${r.components.map((cp) => showAlias(cp.alias)).join(', ')} ${u} passing through the same samples` : '; there is no alias'}.`}
            >
              <TimePlot r={r} width={width} />
            </View>
            <T variant="h3">Folding at fs/2</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Frequency axis folded at fs/2 = ${showAlias(r.folding)} ${u}. ${r.components.map((cp) => `${showAlias(cp.f)} lands at ${showAlias(cp.alias)}`).join('; ')}.`}>
              <FoldPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label="Signal and its frequencies" />
              <LegendItem color={c.accent} mark="━" label="Alias seen after sampling" />
              <LegendItem color={c.warning} mark="●" label="Samples" />
              <LegendItem color={c.danger} mark="┃" label="Folding frequency fs/2" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Sampling theorem: a signal with no frequency above fmax is recovered from samples taken faster than the Nyquist rate 2·fmax. The folding frequency is fs/2.'}</T>
            <T variant="small">{'A frequency above fs/2 shows up at fa = |f − k·fs|, with k the nearest whole number to f/fs. Frequencies that land on the same fa are indistinguishable after sampling: that is why an anti-aliasing low-pass filter comes before the sampler.'}</T>
            <T variant="small">{'Exactly at 2·fmax is not enough in general: a sine at fs/2 can be sampled at its zeros. CDs sample at 44.1 kHz to keep 20 kHz audio, with room for the filter.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal impulse sampling of cosines, so the phase of an alias is not tracked (a folded sine changes sign). Band-pass (under-)sampling, quantisation and the reconstruction filter are not covered. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="aliasing" />
      </Stack>
    </Screen>
  );
}
