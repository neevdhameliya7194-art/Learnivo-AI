import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseMaintIndex, solveMaintIndex, type MaintIndexResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Mid-sized module', volume: '1500', complexity: '12', loc: '200' },
  { label: 'Small function', volume: '100', complexity: '2', loc: '10' },
  { label: 'Huge legacy module', volume: '50000', complexity: '80', loc: '3000' },
];

const sig = (v: number) => {
  const r = Number(v.toPrecision(4));
  return r < 0 ? `−${String(-r)}` : String(r);
};

/** A waterfall from 171 down by each term to MI, with the 85 and 65 band lines. */
function Waterfall({ r, width }: { r: MaintIndexResult; width: number }) {
  const { c } = useTheme();
  const natural = Math.max(280, Math.min(width, 560));
  const h = 220;
  const top = 14;
  const bottom = h - 34;
  const lo = Math.min(0, Math.floor(r.mi / 20) * 20);
  const hi = 180;
  const y = (v: number) => top + ((hi - v) / (hi - lo)) * (bottom - top);
  const left = 30;
  const colW = (natural - left - 8) / 5;
  const barW = colW * 0.6;
  const steps: { label: string; from: number; to: number; kind: 'start' | 'term' | 'end' }[] = [{ label: '171', from: 0, to: 171, kind: 'start' }];
  let level = 171;
  for (const t of r.terms) {
    steps.push({ label: t.label, from: level, to: level + t.value, kind: 'term' });
    level += t.value;
  }
  steps.push({ label: 'MI', from: 0, to: r.mi, kind: 'end' });
  return (
    <Svg width={natural} height={h} viewBox={`0 0 ${natural} ${h}`}>
      <G>
        {[85, 65, 0].map((v) => (
          <G key={v}>
            <Line x1={left} y1={y(v)} x2={natural - 4} y2={y(v)} stroke={v ? c.secondary : c.textMuted} strokeWidth={1} strokeDasharray={v ? '4 3' : undefined} />
            <SvgText x={left - 4} y={y(v) + 4} fontSize={9} fill={c.text} textAnchor="end">
              {v}
            </SvgText>
          </G>
        ))}
        {steps.map((s, i) => {
          const x = left + i * colW + (colW - barW) / 2;
          const y1 = y(Math.max(s.from, s.to));
          const y2 = y(Math.min(s.from, s.to));
          const color = s.kind === 'term' ? c.danger : c.accent;
          return (
            <G key={s.label}>
              <Rect x={x} y={y1} width={barW} height={Math.max(1, y2 - y1)} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1} />
              <SvgText x={x + barW / 2} y={y1 - 3} fontSize={9} fill={c.text} textAnchor="middle">
                {s.kind === 'term' ? sig(s.to - s.from) : sig(s.to)}
              </SvgText>
              <SvgText x={x + barW / 2} y={h - 18} fontSize={9} fill={c.text} textAnchor="middle">
                {s.label}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function MaintIndexLab() {
  const { c } = useTheme();
  const first = EXAMPLES[0]!;
  const [volume, setVolume] = useState(first.volume);
  const [complexity, setComplexity] = useState(first.complexity);
  const [loc, setLoc] = useState(first.loc);
  const [width, setWidth] = useState(320);
  const parsed = parseMaintIndex(volume, complexity, loc);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MaintIndexResult>(() => solveMaintIndex(parseMaintIndex(first.volume, first.complexity, first.loc).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMaintIndex(parsed.values));
  const r = last;
  const NAMES = { volume: 'the Halstead volume', complexity: 'the cyclomatic complexity', loc: 'the lines of code' } as const;
  const big = r.terms.reduce((a, b) => (b.value < a.value ? b : a));
  const biggest = { name: NAMES[big.key], value: big.value };
  const target = (v: number | null, goal: number) =>
    v === null ? `No length reaches ${goal}: volume and complexity alone already take MI below it.` : `MI stays at ${goal} or above up to about ${Math.floor(v)} lines, with the same volume and complexity.`;

  return (
    <Screen title="Maintainability index" subtitle="Combine Halstead volume, cyclomatic complexity and lines of code into one maintainability score, and see which metric costs the most." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={volume === e.volume && complexity === e.complexity && loc === e.loc}
                  onPress={() => {
                    setVolume(e.volume);
                    setComplexity(e.complexity);
                    setLoc(e.loc);
                  }}
                  testID={`mi-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, minWidth: 100 }}>
                <Input label="Halstead volume V" value={volume} onChangeText={setVolume} keyboardType="decimal-pad" testID="mi-volume" />
              </View>
              <View style={{ flexGrow: 1, minWidth: 100 }}>
                <Input label="Cyclomatic complexity G" value={complexity} onChangeText={setComplexity} keyboardType="number-pad" testID="mi-complexity" />
              </View>
              <View style={{ flexGrow: 1, minWidth: 100 }}>
                <Input label="Lines of code" value={loc} onChangeText={setLoc} keyboardType="number-pad" testID="mi-loc" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mi-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">From 171 down to MI</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Starting at 171, volume takes off ${sig(-r.terms[0]!.value)}, complexity ${sig(-r.terms[1]!.value)} and lines of code ${sig(-r.terms[2]!.value)}, leaving ${sig(r.mi)}.`}
            >
              <Waterfall r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Start (171) and MI" />
              <LegendItem color={c.danger} mark="■" label="Amount a metric takes off" />
              <LegendItem color={c.secondary} mark="- -" label="Band lines at 85 and 65" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs} testID="mi-targets">
            <T variant="h3">How short would it need to be?</T>
            <T variant="small">{target(r.locFor65, 65)}</T>
            <T variant="small">{target(r.locFor85, 85)}</T>
            <T variant="small">{`The biggest cost here is ${biggest.name}: ${sig(-biggest.value)} points.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'MI = 171 − 5.2 ln V − 0.23 G − 16.2 ln LOC, with natural logarithms. Higher is easier to maintain: 85 or more is highly maintainable, 65 to 85 moderate, below 65 difficult.'}</T>
            <T variant="small">{'Size dominates: doubling the lines of code costs 16.2 × ln 2 ≈ 11.2 points, and doubling the volume 5.2 × ln 2 ≈ 3.6. Each extra decision costs only 0.23. Splitting a big module raises the MI of each part.'}</T>
            <T variant="small">{"Visual Studio shows max(0, MI × 100 ÷ 171): green from 20, yellow 10 to 19, red below 10. A score can go negative on the raw scale."}</T>
            <T variant="caption" tone="faint">
              {'The three-metric form only. A comment bonus (+ 50 sin √(2.4 perCM)) exists, but sources disagree whether perCM is a percentage or a fraction, so it is left out. MI is a rough heuristic fitted to 1990s code: use it to compare modules and spot trends, not as a verdict on one file.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="maintindex" />
      </Stack>
    </Screen>
  );
}
