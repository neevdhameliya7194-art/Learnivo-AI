import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { KRUSKAL_ALPHAS, parseKruskal, showKruskal, solveKruskal, type KruskalAlpha, type KruskalResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const NAMES = ['A', 'B', 'C', 'D', 'E'];
type Ex = { label: string; groups: string[]; alpha: KruskalAlpha };
const EXAMPLES: Ex[] = [
  { label: 'Three fertilisers', groups: ['27 2 4 18 7 9', '20 8 14 36 21 22', '34 31 3 23 30 6', '', ''], alpha: 0.05 },
  { label: 'Four methods, with ties', groups: ['68 72 77 42 53', '72 53 63 53 48', '60 82 64 75 72', '48 61 57 64 50', ''], alpha: 0.05 },
  { label: 'Clear difference', groups: ['12.1 14.3 13.8 15.0 12.9 13.2', '16.4 17.1 15.9 18.2 16.8 17.5', '14.9 15.2 16.0 14.4 15.6 15.1', '', ''], alpha: 0.01 },
];

/** Every value placed at its rank, one row per group, with each group's mean rank and the overall mean (N + 1)/2. */
function RankPlot({ r, width }: { r: KruskalResult; width: number }) {
  const { c } = useTheme();
  const rowH = 30;
  const top = 14;
  const left = 30;
  const right = width - 12;
  const h = top + rowH * r.groups.length + 34;
  const N = r.total;
  const X = (rank: number) => left + ((rank - 0.5) / N) * (right - left);
  const mid = (N + 1) / 2;
  const axisY = top + rowH * r.groups.length;
  return (
    <Svg width={width} height={h}>
      <Line x1={X(mid)} y1={top - 6} x2={X(mid)} y2={axisY} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 3" />
      {r.groups.map((g, i) => {
        const y = top + rowH * i + rowH / 2;
        return (
          <G key={g.name}>
            <SvgText x={left - 10} y={y + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
              {g.name}
            </SvgText>
            <Line x1={left} y1={y} x2={right} y2={y} stroke={c.border} strokeWidth={1} />
            {g.ranks.map((rk, j) => (
              <Circle key={j} cx={X(rk)} cy={y} r={5} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1.5} />
            ))}
            <Line x1={X(g.meanRank)} y1={y - 11} x2={X(g.meanRank)} y2={y + 11} stroke={c.text} strokeWidth={2.5} />
          </G>
        );
      })}
      <Line x1={left} y1={axisY} x2={right} y2={axisY} stroke={c.text} strokeWidth={1} />
      <SvgText x={X(1)} y={axisY + 13} fontSize={10} textAnchor="middle" fill={c.text}>
        1
      </SvgText>
      <SvgText x={X(N)} y={axisY + 13} fontSize={10} textAnchor="middle" fill={c.text}>
        {String(N)}
      </SvgText>
      <SvgText x={X(mid)} y={axisY + 13} fontSize={10} textAnchor="middle" fill={c.text}>
        {showKruskal(mid)}
      </SvgText>
      <SvgText x={(left + right) / 2} y={axisY + 27} fontSize={10} textAnchor="middle" fill={c.text}>
        rank among all values
      </SvgText>
    </Svg>
  );
}

export default function KruskalLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [groups, setGroups] = useState<string[]>(e0.groups);
  const [alpha, setAlpha] = useState<KruskalAlpha>(e0.alpha);
  const [width, setWidth] = useState(320);
  const parsed = parseKruskal(groups, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KruskalResult>(() => solveKruskal(parseKruskal(e0.groups, e0.alpha).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKruskal(parsed.values));
  const r = last;

  return (
    <Screen title="Kruskal–Wallis H test" subtitle="Do two or more independent groups come from the same distribution? Rank every value together, add the ranks of each group, and compare H with chi-square: one-way ANOVA without assuming normal data." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={JSON.stringify(groups) === JSON.stringify(e.groups) && alpha === e.alpha}
                  onPress={() => {
                    setGroups(e.groups);
                    setAlpha(e.alpha);
                  }}
                  testID={`kw-example-${i}`}
                />
              ))}
            </Row>
            {NAMES.map((name, i) => (
              <Input
                key={name}
                label={`Group ${name}${i >= 2 ? ' (leave empty to leave out)' : ''}`}
                value={groups[i] ?? ''}
                onChangeText={(t) =>
                  setGroups((v) => {
                    const nv = [...v];
                    nv[i] = t;
                    return nv;
                  })
                }
                autoCorrect={false}
                keyboardType="numbers-and-punctuation"
                testID={`kw-group-${i}`}
              />
            ))}
            <T variant="smallStrong">Level of significance</T>
            <Row wrap gap={space.xs}>
              {KRUSKAL_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`kw-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="kw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="kw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="kw-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where each group’s values rank</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Ranks of all ${r.total} values by group. Mean ranks: ${r.groups.map((g) => `${g.name} ${showKruskal(g.meanRank)}`).join(', ')}; under the null hypothesis each is near ${showKruskal((r.total + 1) / 2)}.`}
            >
              <RankPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="A value at its rank" />
              <LegendItem color={c.text} mark="┃" label="Mean rank of the group" />
              <LegendItem color={c.secondary} mark="╌" label="Overall mean rank (N + 1)/2" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Rank all N values together. H = 12/(N(N + 1)) × ΣR²/n − 3(N + 1), where R is each group’s rank sum. With ties, divide by C = 1 − Σ(t³ − t)/(N³ − N). Compare H with χ² on k − 1 degrees of freedom; reject H₀ when H is larger.'}</T>
            <T variant="small">{'It uses only the order of the values, so it suits skewed data, outliers and ordinal scores where ANOVA’s normal assumption fails. With two groups it is the Mann–Whitney test in another form.'}</T>
            <T variant="caption" tone="faint">
              {'The groups must be independent. The chi-square approximation needs about 5 or more values per group; smaller samples need exact tables, which this lab does not include. A rejection says some group differs, not which one.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kruskal" />
      </Stack>
    </Screen>
  );
}
