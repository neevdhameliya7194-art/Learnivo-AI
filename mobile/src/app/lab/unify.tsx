import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseUnify, showTerm, unifyIsVariable, type UnifyResult, type UnifyTerm } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Terms', a: 'f(X, g(Y))', b: 'f(h(Y), g(a))' },
  { label: 'Type of map', a: '(A -> B) -> list(A) -> list(B)', b: '(int -> bool) -> C' },
  { label: 'Clash', a: 'f(X, g(X))', b: 'f(a, g(b))' },
  { label: 'Occurs check', a: 'f(X, Y)', b: 'f(g(Y), g(X))' },
];

interface Placed {
  t: UnifyTerm;
  x: number;
  depth: number;
  path: string;
  parent: Placed | null;
}

/** Leaves from left to right, every parent in the middle of its children. */
function place(root: UnifyTerm): { nodes: Placed[]; leaves: number; depth: number } {
  const nodes: Placed[] = [];
  let leaves = 0;
  let deepest = 0;
  const go = (t: UnifyTerm, depth: number, path: string, parent: Placed | null): Placed => {
    const me: Placed = { t, x: 0, depth, path, parent };
    nodes.push(me);
    deepest = Math.max(deepest, depth);
    const kids = t.args.map((k, i) => go(k, depth + 1, `${path}/${i}`, me));
    me.x = kids.length ? (kids[0]!.x + kids.at(-1)!.x) / 2 : leaves++;
    return me;
  };
  go(root, 0, '', null);
  return { nodes, leaves, depth: deepest };
}

const CELL = 58;
const LEVEL = 46;

function Tree({ term, path, bad, width }: { term: UnifyTerm; path: number[] | null; bad: boolean; width: number }) {
  const { c } = useTheme();
  const { nodes, leaves, depth } = place(term);
  const w = Math.max(width, leaves * CELL);
  const step = w / leaves;
  const h = depth * LEVEL + 40;
  const px = (n: Placed) => (n.x + 0.5) * step;
  const py = (n: Placed) => 20 + n.depth * LEVEL;
  // The pair can lie inside the value of a variable; then the variable itself is marked.
  const want = path ? path.map((i) => `/${i}`).join('') : null;
  const at = want === null ? null : nodes.filter((n) => want === n.path || want.startsWith(`${n.path}/`)).at(-1)?.path;
  return (
    <Svg width={w} height={h}>
      {nodes.map((n) => (n.parent ? <Line key={n.path} x1={px(n.parent)} y1={py(n.parent)} x2={px(n)} y2={py(n)} stroke={c.textMuted} strokeWidth={1.5} /> : null))}
      {nodes.map((n) => {
        const on = n.path === at;
        const color = unifyIsVariable(n.t) ? c.accent : c.secondary;
        const half = Math.max(15, n.t.name.length * 4 + 7);
        return (
          <G key={n.path}>
            <Rect x={px(n) - half} y={py(n) - 14} width={half * 2} height={28} rx={14} fill={c.card} />
            <Rect x={px(n) - half} y={py(n) - 14} width={half * 2} height={28} rx={14} fill={color} fillOpacity={0.16} stroke={on ? (bad ? c.danger : c.warning) : color} strokeWidth={on ? 4 : 1.5} />
            <SvgText x={px(n)} y={py(n) + 4.5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n.t.name}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function UnifyLab() {
  const { c } = useTheme();
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [width, setWidth] = useState(320);
  const parsed = parseUnify(a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<UnifyResult>(() => parseUnify(EXAMPLES[0]!.a, EXAMPLES[0]!.b).values!);
  if (parsed.values && JSON.stringify(parsed.values.input) !== JSON.stringify(r.input)) setR(parsed.values);
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const bad = step.rule === 'clash' || step.rule === 'occurs';
  const path = step.rule === 'done' ? null : step.path;

  return (
    <Screen title="Unification" subtitle="Find values for the variables that make two terms equal, as Prolog and compilers do." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`un-example-${i}`}
                />
              ))}
            </Row>
            <Input label="First term" value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} testID="un-a" />
            <Input label="Second term" value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} testID="un-b" />
            <T variant="caption" tone="muted">
              {'A capital letter starts a variable: X, Y, A. Small letters are fixed names: a, f(…), int. Type -> for a function type.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="un-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="un-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              <Stack gap={space.sm}>
                {[
                  { name: 'First term', term: r.input.a },
                  { name: 'Second term', term: r.input.b },
                ].map(({ name, term }) => (
                  <View key={name}>
                    <T variant="caption" tone="muted">
                      {name}
                    </T>
                    <ScrollView horizontal tabIndex={0}>
                      <View accessible accessibilityRole="image" accessibilityLabel={`${name} as a tree: ${showTerm(term)}`}>
                        <Tree term={term} path={path} bad={bad} width={width} />
                      </View>
                    </ScrollView>
                  </View>
                ))}
              </Stack>
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="variable" />
              <LegendItem color={c.secondary} mark="●" label="fixed name" />
              <LegendItem color={c.warning} mark="○" label="pair of this step" />
              <LegendItem color={c.danger} mark="○" label="cannot be equal" />
            </Row>
            <StepControls s={s} note={step.note} />
            <View>
              <T variant="smallStrong">Found so far</T>
              <T variant="mono" testID="un-found">
                {step.bindings.length ? step.bindings.map(([v, t]) => `${v} = ${t}`).join('\n') : 'nothing yet'}
              </T>
            </View>
            <View>
              <T variant="smallStrong">Still to do</T>
              <T variant="mono" testID="un-rest">
                {step.rest.length ? step.rest.join('\n') : 'no equation left'}
              </T>
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Same name and same number of arguments: compare the arguments in pairs. A variable on one side: it becomes the other side, everywhere. Two different fixed names: there is no solution.</T>
            <T variant="small">The occurs check stops X = f(X), which would need a term without an end. Many Prolog systems skip this check to save time.</T>
            <T variant="small">The answer is the most general one: every other solution comes from it by giving values to the variables that are left.</T>
            <T variant="small">{'Type inference: each use of a function gives an equation between types. For map with a function int → bool, the equations say that the rest is list(int) → list(bool).'}</T>
            <T variant="caption" tone="faint">
              Equations are taken from the left. Another order can name the left-over variables differently, but the solution is just as general. Only the unification step of type inference is shown, not how the equations are collected from a program, nor “let” types that are used in several ways.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="unify" />
      </Stack>
    </Screen>
  );
}
