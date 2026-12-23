import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { mixtureDensity, parseMixture, showPlate, solveMixture, type MixtureResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two groups', data: '1, 1.5, 2, 2.5, 6, 6.5, 7, 7.5, 8', means: '3, 5', spread: '1', rounds: '30' },
  { label: 'Heights, overlapping', data: '150 152 155 158 160 161 163 165 166 168 170 172 174 175 178 180 183 185', means: '155, 180', spread: '8', rounds: '50' },
  { label: 'Three groups', data: '1 2 2 3 9 10 10 11 19 20 20 21', means: '0, 12, 25', spread: '3', rounds: '30' },
  { label: 'One round only', data: '1 2 2 3 9 10 10 11', means: '9, 11', spread: '1', rounds: '1' },
  { label: 'Lonely point', data: '1 2 3 4 5 100', means: '3, 100', spread: '5', rounds: '30' },
];

/** The curves of the groups and their sum, and for every point a bar divided by its shares. */
function Drawing({ r, step, width }: { r: MixtureResult; step: number; width: number }) {
  const { c } = useTheme();
  const { data, means } = r.input;
  const now = r.frames[step]!;
  const colours = [c.accent, c.secondary, c.warning];
  // One scale for all steps, so that the movement can be seen.
  const all = [...data, ...means];
  const pad = (Math.max(...all) - Math.min(...all)) * 0.08;
  const [lo, hi] = [Math.min(...all) - pad, Math.max(...all) + pad];
  const [left, top, h] = [8, 10, 140];
  const w = width - 2 * left;
  const X = (x: number) => left + ((x - lo) / (hi - lo)) * w;
  const spots = [...Array.from({ length: 241 }, (_, i) => lo + (i / 240) * (hi - lo)), ...now.groups.flatMap((g) => [-2, -1, -0.5, 0, 0.5, 1, 2].map((z) => g.mean + z * g.sd))].filter((x) => x >= lo && x <= hi).sort((a, b) => a - b);
  const total = (x: number) => now.groups.reduce((a, g) => a + mixtureDensity(x, g), 0);
  const tallest = Math.max(...spots.map(total));
  const Y = (d: number) => top + h * (1 - d / tallest);
  const curve = (fn: (x: number) => number) => spots.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(fn(x)).toFixed(1)}`).join('');
  const bar = 44;
  const barTop = top + h + 8;
  const thick = Math.max(4, Math.min(9, (w / data.length) * 0.5));
  return (
    <Svg width={width} height={barTop + bar + 38}>
      <Path d={curve(total)} stroke={c.text} strokeWidth={1.5} fill="none" />
      {now.groups.map((g, k) => (
        <G key={k}>
          <Path d={curve((x) => mixtureDensity(x, g))} stroke={colours[k]} strokeWidth={3} fill="none" />
          <Line x1={X(g.mean)} y1={top} x2={X(g.mean)} y2={top + h} stroke={colours[k]} strokeWidth={1.5} strokeDasharray="4 4" />
        </G>
      ))}
      <Line x1={left} y1={top + h} x2={left + w} y2={top + h} stroke={c.textMuted} strokeWidth={1.5} />
      {data.map((x, i) => {
        const shares = now.shares[i]!;
        return (
          <G key={i}>
            {shares.map((s, k) => (
              <Rect key={k} x={X(x) - thick / 2} y={barTop + bar * shares.slice(0, k).reduce((a, b) => a + b, 0)} width={thick} height={bar * s} fill={colours[k]} />
            ))}
          </G>
        );
      })}
      {[Math.min(...data), Math.max(...data)].map((x, i) => (
        <SvgText key={i} x={X(x)} y={barTop + bar + 15} fontSize={11} textAnchor="middle" fill={c.text}>
          {showPlate(x)}
        </SvgText>
      ))}
      <SvgText x={width / 2} y={barTop + bar + 32} fontSize={11} textAnchor="middle" fill={c.text}>
        each bar is a point, divided by its shares
      </SvgText>
    </Svg>
  );
}

export default function MixtureLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseMixture(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MixtureResult>(() => solveMixture(parseMixture(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMixture(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const field = (key: 'means' | 'spread' | 'rounds', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} autoCorrect={false} autoCapitalize="none" testID={`gm-${key}`} />
    </View>
  );

  return (
    <Screen title="Gaussian mixture: soft clustering" subtitle="A point may belong a little to one group and mostly to another." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`gm-example-${i}`} />
              ))}
            </Row>
            <Input label="Numbers" value={f.data} onChangeText={(data) => setF({ ...f, data })} autoCorrect={false} autoCapitalize="none" testID="gm-data" />
            <Row gap={space.sm}>
              {field('means', 'Starting centres')}
            </Row>
            <Row gap={space.sm}>
              {field('spread', 'Starting spread')}
              {field('rounds', 'Most rounds')}
            </Row>
            <T variant="caption" tone="faint">
              Two centres look for two groups, three for three. The groups start with equal weights.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${now.groups.map((g, k) => `Group ${k + 1}: weight ${showPlate(g.weight)}, centre ${showPlate(g.mean)}, spread ${showPlate(g.sd)}.`).join(' ')} Under the curves each of the ${r.input.data.length} points has a bar divided by its shares.`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="group 1" />
              <LegendItem color={c.secondary} mark="2" label="group 2" />
              <LegendItem color={c.warning} mark="3" label="group 3, if any" />
              <LegendItem color={c.text} mark="─" label="sum of the curves" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="gm-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'E: share = wₖ·curveₖ(x) ÷ sum over all groups\nM: wₖ, centre, spread from the shares'}
            </T>
            <T variant="small">k-means puts each point wholly into one group. A mixture gives shares, so a point in the middle counts a little for both sides.</T>
            <T variant="small">The log-likelihood never falls from one round to the next. But EM can end on a lower peak, so try several starts and keep the best.</T>
            <T variant="small">A group that closes in on a single point makes the likelihood grow without limit. Real programs hold the spread above a small value.</T>
            <T variant="caption" tone="faint">
              Numbers on one line only; with more columns, each group has a covariance matrix instead of one spread. You choose how many groups there are. The spread never goes below a hundredth of the range of the data.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mixture" />
      </Stack>
    </Screen>
  );
}
