import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { ANOVA_ALPHAS, parseAnova, showAnova, solveAnova, type AnovaAlpha, type AnovaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const NAMES = ['A', 'B', 'C', 'D', 'E'];
type Ex = { label: string; groups: string[]; alpha: AnovaAlpha };
const EXAMPLES: Ex[] = [
  { label: 'Three teaching methods', groups: ['6 8 4 5 3 4', '8 12 9 11 6 8', '13 9 11 8 7 12', '', ''], alpha: 0.05 },
  { label: 'Four fertilisers', groups: ['20 22 19 21', '21 23 20 22', '19 21 22 20', '22 20 21 23', ''], alpha: 0.05 },
  { label: 'Two groups (same as t-test)', groups: ['12 15 11 14', '18 16 20 17 19', '', '', ''], alpha: 0.05 },
  { label: 'Unequal group sizes', groups: ['45 50 48', '55 60 52 58 57', '40 42 44 41', '', ''], alpha: 0.01 },
];

/** Every value as a dot on its group's row, each group mean as a bar and the grand mean as a dashed line. */
function DotPlot({ r, width }: { r: AnovaResult; width: number }) {
  const { c } = useTheme();
  const rowH = 36;
  const top = 10;
  const left = 30;
  const right = 70;
  const height = top + r.k * rowH + 30;
  const all = r.input.groups.flat();
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.06;
  lo -= pad;
  hi += pad;
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (width - left - right);
  const bottom = top + r.k * rowH;
  return (
    <Svg width={width} height={height}>
      <G>
        {r.input.groups.map((g, i) => {
          const y = top + i * rowH + rowH / 2;
          const seen = new Map<number, number>();
          return (
            <G key={r.input.names[i]}>
              <Line x1={left} y1={y} x2={width - right} y2={y} stroke={c.text} strokeOpacity={0.15} strokeWidth={1} />
              <SvgText x={12} y={y + 4} fontSize={13} fill={c.text} fontWeight="bold" textAnchor="middle">
                {r.input.names[i]}
              </SvgText>
              {g.map((v, j) => {
                const dup = seen.get(v) ?? 0;
                seen.set(v, dup + 1);
                const dy = dup === 0 ? 0 : (dup % 2 === 1 ? -1 : 1) * Math.ceil(dup / 2) * 6;
                return <Circle key={j} cx={x(v)} cy={y + dy} r={5} fill={c.accent} fillOpacity={0.45} stroke={c.accent} strokeWidth={1.5} />;
              })}
              <Line x1={x(r.means[i]!)} y1={y - 13} x2={x(r.means[i]!)} y2={y + 13} stroke={c.secondary} strokeWidth={3.5} />
              <SvgText x={width - right + 8} y={y + 4} fontSize={11} fill={c.text}>
                {`x̄ ${showAnova(r.means[i]!)}`}
              </SvgText>
            </G>
          );
        })}
        <Line x1={x(r.grand)} y1={top - 4} x2={x(r.grand)} y2={bottom + 4} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" />
        <Line x1={left} y1={bottom + 4} x2={width - right} y2={bottom + 4} stroke={c.text} strokeOpacity={0.5} strokeWidth={1} />
        {[Math.min(...all), r.grand, Math.max(...all)].map((v, i) => (
          <SvgText key={i} x={x(v)} y={bottom + 20} fontSize={10} fill={c.text} textAnchor="middle" fontWeight={i === 1 ? 'bold' : 'normal'}>
            {showAnova(v)}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function AnovaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [groups, setGroups] = useState<string[]>(e0.groups);
  const [alpha, setAlpha] = useState<AnovaAlpha>(e0.alpha);
  const [width, setWidth] = useState(320);
  const parsed = parseAnova(groups, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AnovaResult>(() => solveAnova(parseAnova(e0.groups, e0.alpha).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAnova(parsed.values));
  const r = last;

  return (
    <Screen title="One-way ANOVA" subtitle="Do two or more groups share the same mean? Sums of squares between and within groups, the ANOVA table, F, its critical value and the decision." back>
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
                  testID={`anova-example-${i}`}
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
                testID={`anova-group-${i}`}
              />
            ))}
            <T variant="smallStrong">Level of significance</T>
            <Row wrap gap={space.xs}>
              {ANOVA_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`anova-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="anova-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="anova-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`anova-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">ANOVA table</T>
            {[
              ['Source', 'SS', 'df', 'MS', 'F'],
              ['Between', showAnova(r.ssb), String(r.dfb), showAnova(r.msb), showAnova(r.f)],
              ['Within', showAnova(r.ssw), String(r.dfw), showAnova(r.msw), ''],
              ['Total', showAnova(r.sst), String(r.total - 1), '', ''],
            ].map((row, i) => (
              <Row key={row[0]} gap={space.xs} testID={i === 0 ? undefined : `anova-row-${i}`}>
                {row.map((cell, j) => (
                  <View key={j} style={{ flex: j === 0 ? 1.4 : 1 }}>
                    <T variant={i === 0 ? 'smallStrong' : 'small'}>{cell}</T>
                  </View>
                ))}
              </Row>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The groups</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Dot plot of ${r.k} groups. Group means ${r.input.names.map((n, i) => `${n} ${showAnova(r.means[i]!)}`).join(', ')}; grand mean ${showAnova(r.grand)}.`}
            >
              <DotPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="A value" />
              <LegendItem color={c.secondary} mark="┃" label="Group mean" />
              <LegendItem color={c.warning} mark="┆" label="Grand mean" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'SSB measures how far the group means are from the grand mean; SSW measures the spread inside the groups. SST = SSB + SSW.'}</T>
            <T variant="small">{'F = MSB/MSW compares the two. If the group means really are equal, F is near 1; a large F means the groups differ more than the spread inside them would explain.'}</T>
            <T variant="small">{'A significant F says at least one mean differs, not which one. With two groups, F is exactly the square of the pooled t statistic.'}</T>
            <T variant="caption" tone="faint">
              {'One factor only (no two-way ANOVA or interactions). The test assumes independent samples from normal populations with equal variances; those assumptions are not checked here, and no follow-up comparison (such as Tukey) is done. Critical values are computed, so they can differ from printed tables in the last digit.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="anova" />
      </Stack>
    </Screen>
  );
}
