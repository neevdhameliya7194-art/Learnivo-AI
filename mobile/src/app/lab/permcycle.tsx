import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parsePermCycle, permCyclesOf, permCycleText, solvePermCycle, type PermCycleResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One-line form', s: '3 1 2 5 4', t: '(1 2)(3 5)', k: '100' },
  { label: 'Three cycles', s: '(1 4 6)(2 7)(3 8 9 5)', t: '', k: '6' },
  { label: 'Two swaps, two orders', s: '(1 2)', t: '(2 3)', k: '-1' },
  { label: 'Pentagon: turn and flip', s: '(1 2 3 4 5)', t: '(2 5)(3 4)', k: '3' },
];

type View4 = 'sigma' | 'inverse' | 'power' | 'product';

/** Every cycle as a ring of numbers with arrows; fixed points stand alone. */
function Rings({ perm, width }: { perm: number[]; width: number }) {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary, c.warning, c.danger, c.text];
  const dot = 13;
  const cycles = permCyclesOf(perm).sort((a, b) => b.length - a.length);
  const radius = (n: number) => (n === 1 ? 0 : n === 2 ? 26 : Math.max(30, (n * 38) / (2 * Math.PI)));
  // Flow the rings into rows that fit the width.
  const placed: { cycle: number[]; x: number; row: number; R: number }[] = [];
  const rowSize: number[] = [];
  let x = 0;
  for (const cycle of cycles) {
    const R = radius(cycle.length);
    const w = 2 * (R + dot) + 12;
    if (x > 0 && x + w > width) x = 0;
    if (x === 0) rowSize.push(0);
    const row = rowSize.length - 1;
    rowSize[row] = Math.max(rowSize[row]!, 2 * (R + dot) + 14);
    placed.push({ cycle, x: x + w / 2, row, R });
    x += w;
  }
  const rowY = rowSize.map((h, i) => rowSize.slice(0, i).reduce((a, b) => a + b, 0) + h / 2);
  const height = rowSize.reduce((a, b) => a + b, 0) + 4;
  return (
    <Svg width={width} height={height}>
      {placed.map(({ cycle, x: cx, row, R }, k) => {
        const cy = rowY[row]!;
        const n = cycle.length;
        const color = n === 1 ? c.text : colors[k % colors.length]!;
        const at = (a: number, rad = R) => ({ x: cx + rad * Math.cos(a - Math.PI / 2), y: cy + rad * Math.sin(a - Math.PI / 2) });
        const step = (2 * Math.PI) / n;
        const trim = R ? (dot + 3) / R : 0;
        return (
          <G key={cycle[0]}>
            {n > 1
              ? cycle.map((v, i) => {
                  const a0 = i * step + trim;
                  const a1 = (i + 1) * step - trim - 5 / R;
                  const p = at(a0);
                  const q = at(a1);
                  const tip = at(a1 + 6 / R);
                  const s1 = at(a1, R - 4.5);
                  const s2 = at(a1, R + 4.5);
                  return (
                    <G key={v}>
                      <Path d={`M ${p.x} ${p.y} A ${R} ${R} 0 0 1 ${q.x} ${q.y}`} fill="none" stroke={color} strokeWidth={2} />
                      <Polygon points={`${tip.x},${tip.y} ${s1.x},${s1.y} ${s2.x},${s2.y}`} fill={color} />
                    </G>
                  );
                })
              : null}
            {cycle.map((v, i) => {
              const p = at(i * step);
              return (
                <G key={v}>
                  <Circle cx={p.x} cy={p.y} r={dot} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={1.6} strokeDasharray={n === 1 ? '3 3' : undefined} />
                  <SvgText x={p.x} y={p.y + 4.5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {String(v)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

export default function PermCycleLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [s, setS] = useState(e0.s);
  const [t, setT] = useState(e0.t);
  const [k, setK] = useState(e0.k);
  const [show, setShow] = useState<View4>('sigma');
  const [width, setWidth] = useState(320);
  const parsed = parsePermCycle(s, t, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PermCycleResult>(() => solvePermCycle(parsePermCycle(e0.s, e0.t, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePermCycle(parsed.values));
  const r = last;
  const powerName = `σ^${r.input.power < 0 ? `(−${-r.input.power})` : r.input.power}`;
  const views: { id: View4; label: string; perm: number[] }[] = [
    { id: 'sigma', label: 'σ', perm: r.input.sigma },
    { id: 'inverse', label: 'σ⁻¹', perm: r.inverse },
    { id: 'power', label: powerName, perm: r.powered },
    ...(r.sigmaTau ? [{ id: 'product' as const, label: 'στ', perm: r.sigmaTau }] : []),
  ];
  const view = views.find((v) => v.id === show) ?? views[0]!;

  return (
    <Screen title="Permutations and cycles" subtitle="Follow each number round its cycle, and the order, sign and inverse fall out." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={s === x.s && t === x.t && k === x.k}
                  onPress={() => {
                    setS(x.s);
                    setT(x.t);
                    setK(x.k);
                  }}
                  testID={`permc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="σ: where 1, 2, 3… go, or cycles like (1 3 2)(4 5), numbers up to 10" value={s} onChangeText={setS} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="permc-sigma" />
            <Input label="τ, for products (leave empty to skip)" value={t} onChangeText={setT} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="permc-tau" />
            <Input label="Power of σ to work out" value={k} onChangeText={setK} keyboardType="numbers-and-punctuation" testID="permc-power" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="permc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="permc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="permc-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The cycles</T>
            <Row wrap gap={space.xs}>
              {views.map((v) => (
                <Chip key={v.id} label={v.label} selected={view.id === v.id} onPress={() => setShow(v.id)} testID={`permc-show-${v.id}`} />
              ))}
            </Row>
            <T variant="smallStrong" testID="permc-shown" accessibilityLiveRegion="polite">
              {`${view.label} = ${permCycleText(view.perm)}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Cycles of the permutation: ${view.perm.map((x, i) => `${i + 1} goes to ${x}`).join(', ')}.`}
            >
              <Rings perm={view.perm} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="↷" label="Each arrow: this number goes to the next" />
              <LegendItem color={c.text} mark="◌" label="Fixed point" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Disjoint cycles commute, so the order of σ is the least common multiple of their lengths.'}</T>
            <T variant="small">{'A cycle of length k needs k − 1 swaps. An even-length cycle is therefore odd, and an odd-length cycle is even. Exactly half of the n! permutations are even; they form the alternating group Aₙ.'}</T>
            <T variant="small">{'To invert, turn every arrow round: write each cycle backwards.'}</T>
            <T variant="caption" tone="faint">
              {'Here στ means first τ, then σ, like f(g(x)). Some books multiply from left to right, which swaps the answers for στ and τσ. Numbers go up to 10.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="permcycle" />
      </Stack>
    </Screen>
  );
}
