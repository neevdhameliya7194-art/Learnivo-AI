import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { GA_FITNESS, parseGenetic, showGenetic, solveGenetic, type GeneticFields, type GeneticResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; f: GeneticFields }[] = [
  { label: 'Classic x² example', f: { population: '01101 11000 01000 10011', fitness: 'square', randoms: '0.1 0.5 0.3 0.9', sites: '4 2' } },
  { label: 'Peak in the middle', f: { population: '00111 11000 10110 01001', fitness: 'peak', randoms: '0.2 0.7 0.45 0.9', sites: '3 2' } },
  { label: 'Count the 1s, 8 bits', f: { population: '10100110 01110001 11000011 00011100 10011011 01010101', fitness: 'ones', randoms: '0.05 0.3 0.55 0.62 0.8 0.95', sites: '4 2 6' } },
];

/** The roulette wheel: one slice per string in proportion to its fitness, and a pointer for each spin. */
function Wheel({ r, size }: { r: GeneticResult; size: number }) {
  const { c } = useTheme();
  const R = size / 2 - 22;
  const cx = size / 2;
  const cy = size / 2;
  const at = (frac: number, rad: number) => {
    const a = 2 * Math.PI * frac - Math.PI / 2;
    return { x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) };
  };
  return (
    <Svg width={size} height={size}>
      {r.rows.map((row, i) => {
        const from = i === 0 ? 0 : r.rows[i - 1]!.cumulative;
        if (row.p <= 0) return null;
        const fill = i % 2 === 0 ? c.accent : c.secondary;
        const mid = at((from + row.cumulative) / 2, R * 0.62);
        const label =
          row.p > 0.035 ? (
            <SvgText x={mid.x} y={mid.y + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {String(i + 1)}
            </SvgText>
          ) : null;
        if (row.p >= 1 - 1e-12)
          return (
            <G key={i}>
              <Circle cx={cx} cy={cy} r={R} fill={fill} fillOpacity={0.3} stroke={c.text} strokeOpacity={0.6} />
              {label}
            </G>
          );
        const p0 = at(from, R);
        const p1 = at(row.cumulative, R);
        const large = row.p > 0.5 ? 1 : 0;
        return (
          <G key={i}>
            <Path d={`M ${cx} ${cy} L ${p0.x} ${p0.y} A ${R} ${R} 0 ${large} 1 ${p1.x} ${p1.y} Z`} fill={fill} fillOpacity={0.3} stroke={c.text} strokeOpacity={0.6} />
            {label}
          </G>
        );
      })}
      {r.picks.map((p, k) => {
        const tip = at(p.r, R + 4);
        const lab = at(p.r, R + 14);
        return (
          <G key={`p${k}`}>
            <Line x1={cx} y1={cy} x2={tip.x} y2={tip.y} stroke={c.danger} strokeWidth={2} />
            <SvgText x={lab.x} y={lab.y + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {`r${k + 1}`}
            </SvgText>
          </G>
        );
      })}
      <Circle cx={cx} cy={cy} r={4} fill={c.danger} />
    </Svg>
  );
}

export default function GeneticLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<GeneticFields>(e0.f);
  const [width, setWidth] = useState(300);
  const parsed = parseGenetic(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GeneticResult>(() => solveGenetic(parseGenetic(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGenetic(parsed.values));
  const r = last;
  const fit = GA_FITNESS.find((x) => x.id === r.input.fitness)!;

  return (
    <Screen title="Genetic algorithm" subtitle="One generation by hand: score each binary string, spin a roulette wheel to pick parents, cross them over and see whether the population got fitter." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`ga-example-${i}`} />
              ))}
            </Row>
            <Input label="Population: binary strings of equal length" value={f.population} onChangeText={(t) => setF((v) => ({ ...v, population: t }))} autoCapitalize="none" autoCorrect={false} testID="ga-population" />
            <T variant="smallStrong">Fitness</T>
            <Row wrap gap={space.xs}>
              {GA_FITNESS.map((x) => (
                <Chip key={x.id} label={x.label} selected={f.fitness === x.id} onPress={() => setF((v) => ({ ...v, fitness: x.id }))} testID={`ga-fit-${x.id}`} />
              ))}
            </Row>
            <Input label="Roulette spins: one number from 0 to under 1 per string" value={f.randoms} onChangeText={(t) => setF((v) => ({ ...v, randoms: t }))} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="ga-randoms" />
            <Input label="Crossover site for each pair (bits kept from the first parent)" value={f.sites} onChangeText={(t) => setF((v) => ({ ...v, sites: t }))} keyboardType="numbers-and-punctuation" testID="ga-sites" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ga-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ga-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ga-totals">{`Fitness ${fit.formula}. Total ${showGenetic(r.before.sum)} → ${showGenetic(r.after.sum)}. New population: ${r.next.map((x) => x.bits).join(' ')}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">1. Fitness and the roulette wheel</T>
            <MonoTable
              label="Initial population with fitness and selection probability"
              header={['#', 'String', 'x', 'f(x)', 'p', 'Expected', 'Picked']}
              rows={r.rows.map((x, i) => [String(i + 1), x.bits, String(x.x), showGenetic(x.f), showGenetic(x.p), showGenetic(x.expected), String(x.picked)])}
              testID="ga-table"
            />
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Roulette wheel with ${r.rows.length} slices in proportion to fitness. Spins picked strings ${r.picks.map((p) => p.index + 1).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <Wheel r={r} size={Math.min(width, 280)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Slice = fitness share (numbered by string)" />
              <LegendItem color={c.danger} mark="—" label="Spin r: picks the slice it points into" />
            </Row>
            <T variant="small" testID="ga-picks">{`Mating pool: ${r.picks.map((p, k) => `r${k + 1} = ${p.r} → ${p.bits}`).join('; ')}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">2. Crossover and the new population</T>
            <MonoTable
              label="Crossover of each pair"
              header={['Pair', 'Parents', 'Site', 'Children']}
              rows={r.pairs.map((p, k) => [String(k + 1), `${p.parents[0].slice(0, p.site)}|${p.parents[0].slice(p.site)} ${p.parents[1].slice(0, p.site)}|${p.parents[1].slice(p.site)}`, String(p.site), `${p.children[0]} ${p.children[1]}`])}
              testID="ga-pairs"
            />
            <MonoTable
              label="New population"
              header={['String', 'x', 'f(x)']}
              rows={[...r.next.map((x) => [x.bits, String(x.x), showGenetic(x.f)]), ['Sum', '', showGenetic(r.after.sum)], ['Average', '', showGenetic(r.after.avg)], ['Best', '', showGenetic(r.after.max)]]}
              testID="ga-next"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Selection probability pᵢ = fᵢ/Σf, so fitter strings get bigger slices; the expected count fᵢ/f̄ says how many copies each should get on average.'}</T>
            <T variant="small">{'Selection copies good strings but invents nothing; crossover mixes their building blocks into new strings; mutation (not shown) flips the odd bit so lost bits can come back.'}</T>
            <T variant="small">{'One generation can make things worse by bad luck. A GA works over many generations, with fitness rising on average, not at every step.'}</T>
            <T variant="caption" tone="faint">
              {'You type the random numbers, so the run is repeatable. Fitness must not be negative. Single-point crossover on pairs 1–2, 3–4, …, every pair crossed (crossover probability 1), no mutation or elitism.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="genetic" />
      </Stack>
    </Screen>
  );
}
