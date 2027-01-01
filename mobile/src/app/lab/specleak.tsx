import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { SPECLEAK_EXAMPLES, SPECLEAK_FLOOR, SPECLEAK_WINDOWS, fmtSpecLeak, specLeakDb, parseSpecLeak, solveSpecLeak, type SpecLeakFields, type SpecLeakResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const H = 214;
const LEFT = 38;
const TOP = 12;
const BASE = H - 38;
const py = (db: number) => TOP + (Math.min(0, db) / SPECLEAK_FLOOR) * (BASE - TOP);

/** Level of every bin; the two bins nearest to the tones stand out. */
function Spectrum({ r }: { r: SpecLeakResult }) {
  const { c } = useTheme();
  const wide = (W - LEFT - 6) / r.levels.length;
  const mid = (k: number) => LEFT + (k + 0.5) * wide;
  return (
    <Svg width={W} height={H}>
      <G>
        {[0, -40, -80, -120].map((v) => (
          <G key={v}>
            <Line x1={LEFT} y1={py(v)} x2={W - 6} y2={py(v)} stroke={c.textMuted} strokeOpacity={0.4} strokeWidth={1} />
            <SvgText x={LEFT - 5} y={py(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
              {String(v).replace('-', '−')}
            </SvgText>
          </G>
        ))}
        {r.levels.map((v, k) => {
          const col = k === r.bin1 ? c.accent : k === r.bin2 ? c.warning : c.secondary;
          const main = k === r.bin1 || k === r.bin2;
          return <Rect key={k} x={LEFT + k * wide + wide * 0.12} y={py(v)} width={wide * 0.76} height={Math.max(0, BASE - py(v))} fill={col} fillOpacity={main ? 1 : 0.45} />;
        })}
        {([[r.bin1, r.at1, '1'], [r.bin2, r.at2, '2']] as const).map(([k, , name]) => (
          <SvgText key={name} x={mid(k)} y={BASE + 15} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {name}
          </SvgText>
        ))}
        <SvgText x={LEFT} y={H - 5} fontSize={11} fill={c.text}>
          0 Hz
        </SvgText>
        <SvgText x={W - 6} y={H - 5} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtSpecLeak(r.input.rate / 2)} Hz`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = SPECLEAK_EXAMPLES[0]!.fields;

export default function SpecLeakLab() {
  const { c } = useTheme();
  const [t, setT] = useState<SpecLeakFields>(START);
  const parsed = parseSpecLeak(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SpecLeakResult>(() => solveSpecLeak(parseSpecLeak(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSpecLeak(parsed.values));
  const r = last;
  const f = fmtSpecLeak;

  return (
    <Screen title="Spectral leakage" subtitle="A strong tone can spill over the whole spectrum and hide a weak one. A window holds it back." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SPECLEAK_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`lkg-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Strong tone (Hz)" value={t.f1} onChangeText={(f1) => setT({ ...t, f1 })} keyboardType="decimal-pad" testID="lkg-f1" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Weak tone (Hz)" value={t.f2} onChangeText={(f2) => setT({ ...t, f2 })} keyboardType="decimal-pad" testID="lkg-f2" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Weak level (dB)" value={t.level} onChangeText={(level) => setT({ ...t, level })} testID="lkg-level" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Sampling (Hz)" value={t.rate} onChangeText={(rate) => setT({ ...t, rate })} keyboardType="decimal-pad" testID="lkg-rate" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {([32, 64, 128] as const).map((n) => (
                <Chip key={n} label={`${n} samples`} selected={t.n === n} onPress={() => setT({ ...t, n })} testID={`lkg-n-${n}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SPECLEAK_WINDOWS.map((w) => (
                <Chip key={w.id} label={w.label} selected={t.window === w.id} onPress={() => setT({ ...t, window: w.id })} testID={`lkg-${w.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lkg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="lkg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The spectrum, in dB</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Spectrum of both tones. The strong tone is nearest to bin ${r.bin1} and the weak one to bin ${r.bin2}. ${r.answer}`} style={{ alignItems: 'center' }}>
              <Spectrum r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="bin of the strong tone" />
              <LegendItem color={c.warning} mark="2" label="bin of the weak tone" />
              <LegendItem color={c.secondary} mark="■" label="other bins" />
            </Row>
            <T variant="small" testID="lkg-bins">{`Two bins are ${f(r.spacing)} Hz apart. The strong tone lies at bin ${f(r.at1)} and the weak one at bin ${f(r.at2)}. The strong tone reads ${specLeakDb(r.reading)} dB instead of 0.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Which window helps here?</T>
            <MonoTable label="Every window for these two tones, in dB" header={['window', 'reads', 'leak', 'weak tone']} rows={r.rows.map((q) => [q.label, q.reading.toFixed(1).replace('-', '−'), q.leak <= SPECLEAK_FLOOR ? 'none' : q.leak.toFixed(0).replace('-', '−'), q.leak <= SPECLEAK_FLOOR ? 'clear' : q.margin >= 6 ? 'clear' : q.margin >= 0 ? 'doubtful' : 'hidden'])} testID="lkg-table" />
            <T variant="small">{'"Reads" is the level shown for the strong tone, which should be 0. "Leak" is what it puts into the bin of the weak tone.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"bin of a tone = f · N / fs\nHann: w = 0.5 − 0.5 cos(2πi/N)"}
            </T>
            <T variant="small">{"The DFT treats the samples as if they repeated for ever. A tone that does not fit a whole number of times makes a jump where the copies meet, and a jump contains every frequency."}</T>
            <T variant="small">{"A window fades the samples in and out, so there is no jump. The leak far away falls by a great deal."}</T>
            <T variant="small">{"The price is a wider peak: 2 bins without a window, 4 with Hann or Hamming, 6 with Blackman. Two tones that are close together can then melt into one. Take more samples to separate them."}</T>
            <T variant="small">{"Adding zeros at the end draws more points on the same curve. It does not separate tones better; only a longer recording does."}</T>
            <T variant="caption" tone="faint">
              {"Two steady tones that both start at their peak; with other starting points the levels shift a little. No noise. The weak tone counts as clear when it is twice as high as the leak in its bin (6 dB), which is a rule chosen for this page."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="specleak" />
      </Stack>
    </Screen>
  );
}
