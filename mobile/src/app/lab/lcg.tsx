import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseLcg, showU, solveLcg, type LcgResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Full period', a: '5', c: '3', m: '16', seed: '7' },
  { label: 'Short period', a: '9', c: '4', m: '32', seed: '1' },
  { label: 'Hidden stripes', a: '5', c: '1', m: '1024', seed: '0' },
  { label: 'Better spread', a: '621', c: '1', m: '1024', seed: '0' },
  { label: 'c = 0, prime m', a: '3', c: '0', m: '31', seed: '1' },
];

/** Every pair of neighbours (u now, u next) of one round as a point in the unit square. */
function Pairs({ r, index, width }: { r: LcgResult; index: number; width: number }) {
  const { c } = useTheme();
  const { m, a } = r.input;
  const size = Math.min(width - 50, 290);
  const left = (width - size) / 2 + 12;
  const x = (v: number) => left + (v / m) * size;
  const y = (v: number) => 10 + size - (v / m) * size;
  const next = (v: number) => (a * v + r.input.c) % m;
  const dot = r.xs.length > 300 ? 1.7 : r.xs.length > 60 ? 2.6 : 4;
  const now = r.xs[index]!;
  return (
    <Svg width={width} height={size + 44}>
      <Rect x={left} y={10} width={size} height={size} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
      {r.xs.map((v) => (
        <Circle key={v} cx={x(v)} cy={y(next(v))} r={dot} fill={c.accent} />
      ))}
      <Line x1={x(now)} y1={10 + size} x2={x(now)} y2={y(next(now))} stroke={c.warning} strokeWidth={2} strokeDasharray="5,4" />
      <Line x1={left} y1={y(next(now))} x2={x(now)} y2={y(next(now))} stroke={c.warning} strokeWidth={2} strokeDasharray="5,4" />
      <Circle cx={x(now)} cy={y(next(now))} r={6.5} fill={c.warning} stroke={c.text} strokeWidth={1.5} />
      {[0, 1].map((v) => (
        <SvgText key={v} x={left - 11} y={v ? 20 : 10 + size} fontSize={12} textAnchor="end" fill={c.text}>
          {String(v)}
        </SvgText>
      ))}
      <SvgText x={left + size / 2} y={size + 30} fontSize={12} textAnchor="middle" fill={c.text}>
        one number u (0 to 1) →
      </SvgText>
      <SvgText x={left - 8} y={10 + size / 2} fontSize={12} textAnchor="end" fill={c.text}>
        next
      </SvgText>
    </Svg>
  );
}

export default function LcgLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseLcg(f.a, f.c, f.m, f.seed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveLcg(parseLcg(e0.a, e0.c, e0.m, e0.seed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveLcg(parsed.values));
  const s = useStepper(r.notes.length, JSON.stringify(r.input));
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="number-pad" testID={`lc-${key}`} />
    </View>
  );
  const shown = r.xs.slice(0, 24);

  return (
    <Screen title="Pseudo-random numbers" subtitle="A linear congruential generator: how long until it repeats, and how random does it look?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`lc-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('a', 'Multiplier a')}
              {field('c', 'Increment c')}
            </Row>
            <Row gap={space.sm}>
              {field('m', 'Modulus m')}
              {field('seed', 'Seed x0')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.xs.length} points in a square. Each one shows a number and the number that follows it.`}
            >
              <Pairs r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="a number and the next one" />
              <LegendItem color={c.warning} mark="●" label="this step" />
            </Row>
            <StepControls s={s} note={r.notes[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.input.c > 0 ? 'Is the period full? (Hull–Dobell)' : 'How long can the period be?'}</T>
            {r.checks.map((k) => (
              <T key={k.text} variant="small" testID="lc-check">
                {`${k.ok ? '✓' : '✗'} ${k.text}`}
              </T>
            ))}
            <MonoTable label="The first numbers" header={['n', 'x', 'u = x/m']} rows={shown.map((v, i) => [String(i), String(v), showU(v, r.input.m)])} testID="lc-table" />
            {r.xs.length > shown.length ? (
              <T variant="caption" tone="faint">
                {`The first ${shown.length} of ${r.xs.length} different numbers.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'x ← (a·x + c) mod m,   u = x / m\nperiod ≤ m'}
            </T>
            <T variant="small">Such numbers are called pseudo-random: they look random, but the same seed always gives the same list. This is useful, because a simulation can be repeated.</T>
            <T variant="small">A full period is not enough. Pairs of neighbours always lie on parallel lines. With a poor multiplier there are only a few lines, far apart.</T>
            <T variant="small">With u you can make other distributions. For an exponential waiting time with rate λ, use −ln(1 − u) ÷ λ.</T>
            <T variant="small">Never use this for passwords or keys. A few numbers are enough to work out all the others.</T>
            <T variant="caption" tone="faint">
              Moduli up to 4096, so that every number can be drawn. Real generators of this kind use m near 2³¹ or larger, and most programs today use better methods. The page does not test randomness beyond the picture of pairs.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lcg" />
      </Stack>
    </Screen>
  );
}
