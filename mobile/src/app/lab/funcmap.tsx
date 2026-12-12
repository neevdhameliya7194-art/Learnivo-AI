import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseFuncMap, solveFuncMap, type FuncMapResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  a: string;
  b: string;
  f: string;
}

const EXAMPLES: Example[] = [
  { label: 'Bijection', a: '1 2 3', b: 'a b c', f: '1→b, 2→c, 3→a' },
  { label: 'One-one, not onto', a: '1 2 3', b: 'a b c d', f: '1→a, 2→c, 3→d' },
  { label: 'Onto, not one-one', a: '1 2 3 4', b: 'x y z', f: '1→x, 2→y, 3→z, 4→x' },
  { label: 'Not a function', a: '1 2 3', b: 'a b', f: '1→a, 1→b, 2→b' },
];

/** Arrow diagram: A on the left, B on the right, one arrow per pair. */
function Arrows({ r, width }: { r: FuncMapResult; width: number }) {
  const { c } = useTheme();
  const { domain, codomain } = r.input;
  const rows = Math.max(domain.length, codomain.length);
  const gap = 40;
  const top = 34;
  const h = top + rows * gap + 6;
  const xa = Math.max(40, width * 0.22);
  const xb = Math.min(width - 40, width * 0.78);
  const ya = (i: number) => top + 18 + i * gap + ((rows - domain.length) * gap) / 2;
  const yb = (i: number) => top + 18 + i * gap + ((rows - codomain.length) * gap) / 2;
  const rad = 15;
  const shared = new Set(r.collisions.map((k) => k.y));
  const many = new Set(r.manyImages.map((k) => k.x));
  const seen = new Set<string>();
  const arrows = r.input.pairs.filter(([x, y]) => {
    const key = `${x}→${y}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return (
    <Svg width={width} height={h}>
      <G>
        <SvgText x={xa} y={16} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
          A
        </SvgText>
        <SvgText x={xb} y={16} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
          B
        </SvgText>
        {arrows.map(([x, y]) => {
          const x1 = xa + rad;
          const y1 = ya(domain.indexOf(x));
          const x2 = xb - rad - 2;
          const y2 = yb(codomain.indexOf(y));
          const len = Math.hypot(x2 - x1, y2 - y1) || 1;
          const ux = (x2 - x1) / len;
          const uy = (y2 - y1) / len;
          const head = `${x2},${y2} ${x2 - 9 * ux - 4.5 * uy},${y2 - 9 * uy + 4.5 * ux} ${x2 - 9 * ux + 4.5 * uy},${y2 - 9 * uy - 4.5 * ux}`;
          const col = many.has(x) ? c.danger : shared.has(y) ? c.warning : c.accent;
          return (
            <G key={`${x}-${y}`}>
              <Line x1={x1} y1={y1} x2={x2 - 6 * ux} y2={y2 - 6 * uy} stroke={col} strokeWidth={2} strokeDasharray={many.has(x) ? '5 3' : undefined} />
              <Polygon points={head} fill={col} />
            </G>
          );
        })}
        {domain.map((x, i) => (
          <G key={`a-${x}`}>
            <Circle cx={xa} cy={ya(i)} r={rad} fill={r.noImage.includes(x) || many.has(x) ? c.danger : c.accent} fillOpacity={0.18} stroke={c.text} strokeOpacity={0.6} />
            <SvgText x={xa} y={ya(i) + 4} fontSize={12} fill={c.text} textAnchor="middle">
              {x}
            </SvgText>
          </G>
        ))}
        {codomain.map((y, i) => (
          <G key={`b-${y}`}>
            <Circle cx={xb} cy={yb(i)} r={rad} fill={r.missed.includes(y) ? c.card : shared.has(y) ? c.warning : c.secondary} fillOpacity={r.missed.includes(y) ? 1 : 0.2} stroke={c.text} strokeOpacity={0.6} strokeDasharray={r.missed.includes(y) ? '3 3' : undefined} />
            <SvgText x={xb} y={yb(i) + 4} fontSize={12} fill={c.text} textAnchor="middle">
              {y}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

export default function FuncMapLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [f, setF] = useState(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseFuncMap(a, b, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FuncMapResult>(() => solveFuncMap(parseFuncMap(e0.a, e0.b, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFuncMap(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setA(e.a);
    setB(e.b);
    setF(e.f);
  };
  const table = r.isFunction ? `Function: Yes. One-one: ${yesNo(r.oneOne)}. Onto: ${yesNo(r.onto)}. Bijective: ${yesNo(r.bijective)}.` : 'Function: No, so one-one and onto do not apply.';

  return (
    <Screen title="Functions: one-one, onto and inverse" subtitle="Draw f: A → B as arrows: is it a function, injective, surjective or bijective, what is its inverse, and how many such functions exist?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={a === e.a && b === e.b && f === e.f} onPress={() => apply(e)} testID={`fn-example-${i}`} />
              ))}
            </Row>
            <Input label="Domain A (elements separated by spaces)" value={a} onChangeText={setA} autoCapitalize="none" testID="fn-a" />
            <Input label="Codomain B" value={b} onChangeText={setB} autoCapitalize="none" testID="fn-b" />
            <Input label="f as arrows (1→a, 2→b or 1->a) or ordered pairs ((1, a), (2, b))" value={f} onChangeText={setF} autoCapitalize="none" autoCorrect={false} testID="fn-f" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" testID="fn-table">
              {table}
            </T>
            <Stack gap={space.xs} testID="fn-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Arrow diagram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Arrows from A = {${r.input.domain.join(', ')}} to B = {${r.input.codomain.join(', ')}}: ${r.input.pairs.map(([x, y]) => `${x} to ${y}`).join(', ')}.`}
            >
              <Arrows r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="Arrow of f" />
              <LegendItem color={c.warning} mark="→" label="Shares its image (not one-one)" />
              <LegendItem color={c.danger} mark="⇢" label="Extra image (not a function)" />
              <LegendItem color={c.textMuted} mark="◌" label="No preimage (not onto)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Function: exactly one arrow leaves every element of A. Elements of B may receive none, one or many.'}</T>
            <T variant="small">{'One-one: no element of B receives two arrows, which needs |A| ≤ |B|. Onto: every element of B receives at least one, which needs |A| ≥ |B|. Only a bijection has an inverse: reverse every arrow.'}</T>
            <T variant="small">{'Counting from |A| = m to |B| = n: n^m functions, n!/(n − m)! one-one, and Σ (−1)^k C(n, k)(n − k)^m onto by inclusion–exclusion.'}</T>
            <T variant="caption" tone="faint">
              {'Finite sets only, up to 8 elements each. Infinite sets such as ℝ → ℝ need a proof from the formula, not a picture.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="funcmap" />
      </Stack>
    </Screen>
  );
}
