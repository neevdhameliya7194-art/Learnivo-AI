import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { convolve, parseSequence } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Moving sum', x: '1 2 3', xs: '0', h: '1 1 1', hs: '0' },
  { label: 'Starts before n = 0', x: '1 2 3 4', xs: '-1', h: '2 -1 1', hs: '-1' },
  { label: 'Difference', x: '2 4 4 1', xs: '0', h: '1 -1', hs: '0' },
  { label: 'Delayed impulse', x: '3 -1 2', xs: '0', h: '0 0 1', hs: '0' },
] as const;
const START = EXAMPLES[0];
const whole = (text: string): number | null => {
  const t = text.trim().replace(/[−–]/g, '-');
  return t === '' ? 0 : /^-?\d{1,3}$/.test(t) ? Number(t) : null;
};

interface Shown {
  x: number[];
  xs: number;
  h: number[];
  hs: number;
}

export default function ConvolutionLab() {
  const [xText, setX] = useState<string>(START.x);
  const [xsText, setXs] = useState<string>(START.xs);
  const [hText, setH] = useState<string>(START.h);
  const [hsText, setHs] = useState<string>(START.hs);
  const px = useMemo(() => parseSequence(xText, 'x[n]'), [xText]);
  const ph = useMemo(() => parseSequence(hText, 'h[n]'), [hText]);
  const xs = whole(xsText);
  const hs = whole(hsText);
  const startError = (v: number | null) => (v === null ? 'Type a whole number such as 0 or -1.' : null);
  const fresh: Shown | null = px.values && ph.values && xs !== null && hs !== null ? { x: px.values, xs, h: ph.values, hs } : null;
  // The last valid pair stays on screen while a mistake is being corrected.
  const [shown, setShown] = useState<Shown>({ x: [1, 2, 3], xs: 0, h: [1, 1, 1], hs: 0 });
  if (fresh && JSON.stringify(fresh) !== JSON.stringify(shown)) setShown(fresh);
  const r = useMemo(() => convolve(shown.x, shown.xs, shown.h, shown.hs), [shown]);

  return (
    <Screen title="Discrete convolution" subtitle="y[n] = x[n] * h[n], with every product shown and the position of n = 0 kept track of." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={xText === e.x && xsText === e.xs && hText === e.h && hsText === e.hs}
                  onPress={() => {
                    setX(e.x);
                    setXs(e.xs);
                    setH(e.h);
                    setHs(e.hs);
                  }}
                  testID={`conv-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 2, minWidth: 170 }}>
                <Input label="x[n] samples" value={xText} onChangeText={setX} autoCapitalize="none" autoCorrect={false} keyboardType="numbers-and-punctuation" error={px.error} testID="conv-x" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="x starts at n =" value={xsText} onChangeText={setXs} keyboardType="numbers-and-punctuation" error={startError(xs)} testID="conv-xs" />
              </View>
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 2, minWidth: 170 }}>
                <Input label="h[n] samples" value={hText} onChangeText={setH} autoCapitalize="none" autoCorrect={false} keyboardType="numbers-and-punctuation" error={ph.error} testID="conv-h" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="h starts at n =" value={hsText} onChangeText={setHs} keyboardType="numbers-and-punctuation" error={startError(hs)} testID="conv-hs" />
              </View>
            </Row>
            <T variant="caption" tone="faint">
              Separate samples with spaces or commas. If the arrow in your question is under the second sample, that sequence starts at n = −1. Up to 16 samples each.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="conv-y" accessibilityLiveRegion="polite">
              y[n] = {r.sequence}
            </T>
            {r.checks.map((c) => (
              <T key={c} variant="small" testID="conv-check">
                {c}
              </T>
            ))}
            <T variant="caption" tone="faint">
              The arrow ↑ marks the sample at n = 0, when it is inside the sequence.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Each output sample</T>
            {r.steps.map((s) => (
              <T key={s} variant="mono" testID="conv-step">
                {s}
              </T>
            ))}
            <T variant="caption" tone="faint">
              y[n] adds every product x[k] × h[n − k] whose two indices add up to n.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Multiplication table</T>
            <MonoTable rows={r.table} label="Products of every sample of h (down the side) with every sample of x (along the top). Adding along each diagonal gives one output sample" divider={1} testID="conv-table" />
            <T variant="caption" tone="faint">
              x runs along the top and h down the side. Add along each diagonal that rises to the right to get y, starting from the top-left corner.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="conv" />
      </Stack>
    </Screen>
  );
}
