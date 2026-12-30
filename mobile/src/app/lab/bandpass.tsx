import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { BANDPASS_EXAMPLES, fmtBand, foldFrequency, parseBandpass, solveBandpass, type BandpassResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { lo: string; hi: string; fs: string; tone: string };

/** The frequency axis cut into zones of width fs/2, the band, and where it lands in zone 1. */
function Zones({ r, width }: { r: BandpassResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const { lo, hi, fs, tone } = r.input;
  const count = Math.max(2, Math.ceil(hi / r.half - 1e-9));
  const top = count * r.half;
  const [left, right, base, tall] = [8, 14, 112, 78];
  const x = (f: number) => left + (f / top) * (w - left - right);
  // The band is drawn as a ramp, so that a reversed copy can be seen.
  const h = (f: number) => tall * (0.35 + 0.65 * ((f - lo) / (hi - lo)));
  const cuts = [lo, ...r.folds, hi];
  const tick = Math.ceil(count / 6);
  return (
    <Svg width={w} height={146}>
      <G>
        {Array.from({ length: count }, (_, i) => (
          <G key={i}>
            <Rect x={x(i * r.half)} y={12} width={x((i + 1) * r.half) - x(i * r.half)} height={base - 12} fill={c.secondary} fillOpacity={i % 2 ? 0.12 : 0.03} />
            {i % tick === 0 || i === count ? (
              <SvgText x={x(i * r.half)} y={base + 16} fontSize={11} textAnchor={i === 0 ? 'start' : 'middle'} fill={c.textMuted}>
                {fmtBand(i * r.half)}
              </SvgText>
            ) : null}
          </G>
        ))}
        {cuts.slice(1).map((b, i) => {
          const a = cuts[i]!;
          const [p, q] = [foldFrequency(a, fs), foldFrequency(b, fs)];
          return (
            <G key={b}>
              <Polygon points={`${x(a)},${base} ${x(a)},${base - h(a)} ${x(b)},${base - h(b)} ${x(b)},${base}`} fill={c.textMuted} fillOpacity={0.18} stroke={c.textMuted} strokeWidth={1.5} />
              <Polygon points={`${x(p)},${base} ${x(p)},${base - h(a)} ${x(q)},${base - h(b)} ${x(q)},${base}`} fill={r.range ? c.accent : c.danger} fillOpacity={0.28} stroke={r.range ? c.accent : c.danger} strokeWidth={1.8} />
            </G>
          );
        })}
        {r.folds.map((f) => (
          <Line key={f} x1={x(f)} x2={x(f)} y1={12} y2={base} stroke={c.danger} strokeWidth={2} strokeDasharray="4 3" />
        ))}
        {[tone, r.toneAt].map((f, i) => (
          <Line key={i} x1={x(f)} x2={x(f)} y1={base - h(tone)} y2={base} stroke={c.warning} strokeWidth={2.5} />
        ))}
        <Line x1={left} x2={w - right} y1={base} y2={base} stroke={c.text} strokeWidth={1.2} />
        <SvgText x={w - 2} y={base + 28} fontSize={11} textAnchor="end" fill={c.textMuted}>
          MHz
        </SvgText>
      </G>
    </Svg>
  );
}

/** Every allowed range of sampling rate on one axis, with the chosen rate. */
function Rates({ r, width }: { r: BandpassResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const { hi, fs } = r.input;
  const top = Math.max(2.4 * hi, fs * 1.1);
  const [left, right] = [8, 14];
  const x = (f: number) => left + (Math.min(f, top) / top) * (w - left - right);
  return (
    <Svg width={w} height={74}>
      <G>
        <Rect x={left} y={24} width={w - left - right} height={22} fill={c.danger} fillOpacity={0.12} />
        {r.ranges.map((g) => (
          <Rect key={g.n} x={x(g.from)} y={24} width={Math.max(2, x(g.to) - x(g.from))} height={22} fill={c.accent} fillOpacity={0.6} />
        ))}
        <Line x1={x(fs)} x2={x(fs)} y1={18} y2={52} stroke={c.text} strokeWidth={2.5} />
        <SvgText x={Math.min(Math.max(x(fs), 44), w - 50)} y={13} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`fs = ${fmtBand(fs)}`}
        </SvgText>
        <SvgText x={left} y={66} fontSize={11} fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={x(2 * hi)} y={66} fontSize={11} textAnchor="middle" fill={c.textMuted}>
          {`2fH = ${fmtBand(2 * hi)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ lo: e.lo, hi: e.hi, fs: e.fs, tone: e.tone });
const START = pickFields(BANDPASS_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseBandpass(f);
  return v.values ? { r: solveBandpass(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'lo', label: 'Lower edge fL (MHz)' },
  { key: 'hi', label: 'Upper edge fH (MHz)' },
  { key: 'fs', label: 'Sampling rate fs (MHz)' },
  { key: 'tone', label: 'Test tone (MHz)' },
];

export default function BandpassLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BandpassResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { lo, hi, fs, tone } = r.input;
  const fm = fmtBand;

  return (
    <Screen title="Bandpass sampling" subtitle="Sample a radio band far below twice its highest frequency, without overlap." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BANDPASS_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`bp-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" autoCorrect={false} testID={`bp-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the band lands</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The band from ${fm(lo)} to ${fm(hi)} megahertz lands on ${fm(r.landLo)} to ${fm(r.landHi)} megahertz.`} style={{ alignItems: 'center' }}>
              <Zones r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="■" label="band on air" />
              <LegendItem color={r.range ? c.accent : c.danger} mark="■" label={r.range ? 'after sampling' : 'folded onto itself'} />
              <LegendItem color={c.warning} mark="|" label="test tone" />
            </Row>
            <T variant="small" testID="bp-step-1">{`1. Zones are fs/2 = ${fm(r.half)} MHz wide. Sampling folds every zone onto the first one.`}</T>
            <T variant="small" testID="bp-step-2">{r.range ? `2. The whole band lies in zone ${r.range.n}, so nothing overlaps. ${r.range.reversed ? 'Even zones land reversed.' : 'Odd zones keep their order.'}` : `2. A zone edge falls inside the band at ${r.folds.map(fm).join(', ')} MHz, so two parts of the band land on the same frequencies.`}</T>
            <T variant="small" testID="bp-step-3">{`3. The tone at ${fm(tone)} MHz appears at ${fm(r.toneAt)} MHz, its distance from the nearest multiple of ${fm(fs)} MHz.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rates that work</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${r.ranges.length} allowed ranges of sampling rate. The chosen rate is ${r.range ? 'inside one of them' : 'outside all of them'}.`} style={{ alignItems: 'center' }}>
              <Rates r={r} width={width} />
            </View>
            <T variant="small" testID="bp-count">{`Bandwidth B = ${fm(r.width)} MHz, and fH ÷ B = ${fm(hi / r.width)}, so n goes from 1 to ${r.nMax}. The lowest rate is ${fm(r.minRate)} MHz.`}</T>
            <MonoTable label="Allowed sampling rates" header={['n', 'from', 'to', 'band']} rows={r.ranges.map((g) => [String(g.n), fm(g.from), g.to === Infinity ? 'any' : fm(g.to), g.reversed ? 'reversed' : 'normal'])} testID="bp-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'2fH/n ≤ fs ≤ 2fL/(n − 1)\nn = 1, 2, … up to fH/B'}
            </T>
            <T variant="small">{'What matters is the bandwidth, not the highest frequency. The rate can never go below 2B, and reaches 2B only when fH is a whole multiple of B.'}</T>
            <T variant="small">{'A higher rate is not always safer: a rate between two allowed ranges spoils the band.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: a real signal, a perfect bandpass filter before the sampler and an exact clock. At the very end of a range the band touches its own copy, so real designs stay well inside.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bandpass" />
      </Stack>
    </Screen>
  );
}
