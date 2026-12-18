import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { bdPct, bdSig, parseBirthday, solveBirthday, type BirthdayResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '23 people, 365 days', n: '23', d: '365', target: '50' },
  { label: 'A class of 60', n: '60', d: '365', target: '99' },
  { label: 'Hash: 1000 keys, 1,000,000 slots', n: '1000', d: '1000000', target: '50' },
  { label: 'Last 2 digits of 10 phones', n: '10', d: '100', target: '50' },
];

/** P(at least one match) against group size, with the target line and the chosen group marked. */
function Curve({ r, width }: { r: BirthdayResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const h = 210;
  const left = 34;
  const pad = 16;
  const maxK = r.curve.at(-1)![0];
  const px = (k: number) => left + ((k - 1) / Math.max(1, maxK - 1)) * (w - left - pad);
  const py = (p: number) => h - 26 - p * (h - 26 - pad);
  const d = r.curve.map(([k, p], i) => `${i ? 'L' : 'M'}${px(k).toFixed(1)},${py(p).toFixed(1)}`).join(' ');
  const t = r.input.target / 100;
  const n = Math.min(r.input.n, maxK);
  return (
    <Svg width={w} height={h}>
      <G>
        {[0, 0.5, 1].map((p) => (
          <G key={p}>
            <Line x1={left} y1={py(p)} x2={w - pad} y2={py(p)} stroke={c.textMuted} strokeWidth={p === 0 ? 1 : 0.5} strokeOpacity={0.6} />
            <SvgText x={left - 4} y={py(p) + 4} fontSize={10} fill={c.text} textAnchor="end">
              {`${p * 100}%`}
            </SvgText>
          </G>
        ))}
        <Line x1={left} y1={py(t)} x2={w - pad} y2={py(t)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        <Line x1={px(r.needed)} y1={py(0)} x2={px(r.needed)} y2={py(t)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        <Path d={d} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Circle cx={px(n)} cy={py(r.input.n > maxK ? 1 : r.exact)} r={5} fill={c.secondary} stroke={c.text} strokeWidth={1} />
        <SvgText x={left} y={h - 8} fontSize={10} fill={c.text}>
          1
        </SvgText>
        <SvgText x={w - pad} y={h - 8} fontSize={10} fill={c.text} textAnchor="end">
          {`${maxK.toLocaleString('en-US')} people`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function BirthdayLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [d, setD] = useState(e0.d);
  const [target, setTarget] = useState(e0.target);
  const [width, setWidth] = useState(320);
  const parsed = parseBirthday(n, d, target);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BirthdayResult>(() => solveBirthday(parseBirthday(e0.n, e0.d, e0.target).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBirthday(parsed.values));
  const r = last;
  const days = r.input.d.toLocaleString('en-US');

  return (
    <Screen title="Birthday problem" subtitle="How soon do two people share a birthday, or two keys land in the same hash slot? The exact chance, the e^(−n²/2d) approximation and the group you need." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && d === e.d && target === e.target}
                  onPress={() => {
                    setN(e.n);
                    setD(e.d);
                    setTarget(e.target);
                  }}
                  testID={`bd-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Group size n (people or keys)" value={n} onChangeText={setN} keyboardType="number-pad" testID="bd-n" />
            <Input label="Equally likely days d (or hash slots)" value={d} onChangeText={setD} keyboardType="number-pad" testID="bd-d" />
            <Input label="Target chance of a match (%)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" testID="bd-target" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bd-approx">
              {`Approximation 1 − e^(−n(n − 1)/2d) = ${bdPct(r.approx)}. Expected pairs sharing a day: C(n, 2)/d = ${bdSig(r.pairs)}. Quick estimate of the group for ${bdSig(r.input.target)}%: √(2d ln(1/(1 − p))) = ${bdSig(r.neededApprox)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Chance of a match as the group grows</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The chance of a shared day rises with group size; it reaches ${bdSig(r.input.target)}% at ${r.needed} people. Your group of ${r.input.n} has ${bdPct(r.exact)}.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Exact P(at least one match)" />
              <LegendItem color={c.warning} mark="┅" label={`Target ${bdSig(r.input.target)}% and the group it needs`} />
              <LegendItem color={c.secondary} mark="●" label={`Your group of ${r.input.n.toLocaleString('en-US')}`} />
            </Row>
            <T variant="small" testID="bd-working">
              {r.input.n > r.input.d
                ? `There are more people (${r.input.n}) than days (${days}), so by the pigeonhole principle two must share: the chance is 100%.`
                : `P(all different) = (${days}/${days}) × ((${days} − 1)/${days}) × … × ((${days} − ${r.input.n - 1})/${days}) = ${bdSig(1 - r.exact)}, so P(at least one match) = 1 − ${bdSig(1 - r.exact)} = ${bdPct(r.exact)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'It is far likelier than intuition says because what matters is pairs, and n people make n(n − 1)/2 pairs. 23 people already make 253 pairs.'}</T>
            <T variant="small">{'A match becomes likely once n is about √d: about 1.18√d for 50%. With hashing, collisions appear long before the table is full, and a 64-bit hash gives about a 50% chance of some collision after roughly 5 billion items.'}</T>
            <T variant="small">{'Work with the complement: the chance that every day differs is a product of (1 − k/d), and 1 minus it is the chance of at least one match.'}</T>
            <T variant="caption" tone="faint">
              {'Assumes every day is equally likely and people are independent (no twins, no leap days). Real birthdays are slightly uneven, which only makes a match a little more likely.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="birthday" />
      </Stack>
    </Screen>
  );
}
