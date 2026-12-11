import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parsePoset, solvePoset, type PosetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; set: string; a: string; b: string };
const EXAMPLES: Ex[] = [
  { label: 'Divisors of 30', set: 'D30', a: '6', b: '10' },
  { label: 'Divisors of 24', set: 'D24', a: '4', b: '6' },
  { label: 'No join', set: '1 2 3 12 18', a: '2', b: '3' },
  { label: 'No bottom', set: '2 4 5 10 20 25', a: '4', b: '5' },
];

/** The Hasse diagram: one row per level, bottom to top, with a longest chain and the chosen elements marked. */
function Hasse({ r, width }: { r: PosetResult; width: number }) {
  const { c } = useTheme();
  const { els, a, b } = r.input;
  const top = Math.max(...r.levels);
  const rowH = 62;
  const height = rowH * top + 48;
  const pos = new Map<number, { x: number; y: number }>();
  for (let lv = 0; lv <= top; lv++) {
    const row = els.filter((_, i) => r.levels[i] === lv);
    row.forEach((v, k) => pos.set(v, { x: (width * (k + 1)) / (row.length + 1), y: height - 24 - lv * rowH }));
  }
  const inChain = (x: number, y: number) => r.chain.some((v, i) => i > 0 && r.chain[i - 1] === x && v === y);
  return (
    <Svg width={width} height={height}>
      {r.covers.map(([x, y]) => {
        const p = pos.get(x)!;
        const q = pos.get(y)!;
        const chain = inChain(x, y);
        return <Line key={`${x}-${y}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={chain ? c.accent : c.text} strokeOpacity={chain ? 1 : 0.45} strokeWidth={chain ? 3 : 1.5} />;
      })}
      {els.map((v) => {
        const p = pos.get(v)!;
        const chosen = v === a || v === b;
        const bound = v === r.lub || v === r.glb;
        return (
          <G key={v}>
            <Circle cx={p.x} cy={p.y} r={16} fill={chosen ? c.accent : c.card} fillOpacity={chosen ? 0.3 : 1} stroke={bound ? c.secondary : c.text} strokeWidth={bound ? 3.5 : 1.2} />
            <SvgText x={p.x} y={p.y + 4} fontSize={v >= 1000 ? 9 : 11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(v)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function PosetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parsePoset(v.set, v.a, v.b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PosetResult>(() => solvePoset(parsePoset(e0.set, e0.a, e0.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePoset(parsed.values));
  const r = last;
  const { els, a, b } = r.input;

  return (
    <Screen title="Posets and Hasse diagrams" subtitle="Numbers ordered by divisibility: the Hasse diagram, minimal and maximal elements, joins and meets, and whether the poset is a lattice." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`ps-example-${i}`} />
              ))}
            </Row>
            <Input label="Elements (whole numbers), or Dn for the divisors of n" value={v.set} onChangeText={set('set')} autoCorrect={false} autoCapitalize="characters" testID="ps-set" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Element a" value={v.a} onChangeText={set('a')} keyboardType="number-pad" testID="ps-a" />
              </View>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Element b" value={v.b} onChangeText={set('b')} keyboardType="number-pad" testID="ps-b" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ps-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ps-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ps-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The Hasse diagram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Hasse diagram, smaller elements lower down. Edges: ${r.covers.map(([x, y]) => `${x} to ${y}`).join(', ')}. Longest chain ${r.chain.join(', ')}.`}
            >
              <Hasse r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label={`a = ${a} and b = ${b}`} />
              <LegendItem color={c.secondary} mark="○" label="Their join and meet" />
              <LegendItem color={c.accent} mark="━" label="A longest chain" />
            </Row>
            <MonoTable
              label="Each element: its level, what it covers and what covers it"
              header={['x', 'level', 'covers', 'covered by']}
              rows={els.map((x, i) => [
                String(x),
                String(r.levels[i]),
                r.covers.filter(([, y]) => y === x).map(([l]) => l).join(' ') || '—',
                r.covers.filter(([l]) => l === x).map(([, y]) => y).join(' ') || '—',
              ])}
              testID="ps-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A Hasse diagram leaves out loops and every edge implied by transitivity: draw x below y with a line only when y covers x (nothing lies between them).'}</T>
            <T variant="small">{'Join a ∨ b is the least upper bound and meet a ∧ b the greatest lower bound. A lattice needs both for every pair. In Dn they are the lcm and the gcd, so every Dn is a lattice.'}</T>
            <T variant="small">{'Minimal and maximal elements can be several; a least or greatest element, when it exists, is unique.'}</T>
            <T variant="caption" tone="faint">
              {'Divisibility order only, on 2 to 16 whole numbers up to 10000. Other orders (subsets, words) and the complement and distributive checks for lattices are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="poset" />
      </Stack>
    </Screen>
  );
}
