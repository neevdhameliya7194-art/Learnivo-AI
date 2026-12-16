import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseAmbiguity, solveAmbiguity, type AmbiguityResult, type PTree } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'E + E | E * E', grammar: 'E -> E + E | E * E | id', text: 'id + id * id' },
  { label: 'Precedence levels', grammar: 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', text: 'id + id * id' },
  { label: 'Dangling else', grammar: 'S -> i E t S | i E t S e S | a\nE -> b', text: 'i b t i b t a e a' },
  { label: 'S → S S', grammar: 'S -> S S | a', text: 'a a a a' },
  { label: 'Not derivable', grammar: 'S -> a S b | a b', text: 'a a b' },
];

interface Placed {
  sym: string;
  x: number;
  y: number;
  /** Preorder number among nonterminal nodes (the order a leftmost derivation expands them). */
  order: number;
  parent?: Placed;
  leaf: boolean;
}

function place(tree: PTree, gap: number): { nodes: Placed[]; leaves: number; depth: number } {
  const nodes: Placed[] = [];
  let leaf = 0;
  let order = 0;
  let depth = 0;
  const walk = (t: PTree, d: number, parent?: Placed): number => {
    depth = Math.max(depth, d);
    const me: Placed = { sym: t.sym, x: 0, y: d, order: t.kids.length ? order++ : -1, parent, leaf: !t.kids.length };
    nodes.push(me);
    if (!t.kids.length) me.x = 12 + gap / 2 + leaf++ * gap;
    else {
      const xs = t.kids.map((k) => walk(k, d + 1, me));
      me.x = (xs[0]! + xs[xs.length - 1]!) / 2;
    }
    return me.x;
  };
  walk(tree, 0);
  return { nodes, leaves: leaf, depth };
}

function TreePicture({ tree, expanded, width }: { tree: PTree; expanded: number; width: number }) {
  const { c } = useTheme();
  const leaves = Math.max(1, tree.kids.length ? place(tree, 1).leaves : 1);
  const gap = Math.max(26, Math.min(52, (width - 24) / leaves));
  const { nodes, depth } = place(tree, gap);
  const rowH = 46;
  const yOf = (d: number) => 18 + d * rowH;
  const shown = (n: Placed) => !n.parent || n.parent.order < expanded;
  return (
    <Svg width={Math.max(width, 24 + leaves * gap)} height={yOf(depth) + 22}>
      {nodes.filter((n) => n.parent && shown(n)).map((n, i) => (
        <Line key={`l${i}`} x1={n.parent!.x} y1={yOf(n.parent!.y) + 10} x2={n.x} y2={yOf(n.y) - 10} stroke={n.parent!.order === expanded - 1 ? c.accent : c.textMuted} strokeWidth={n.parent!.order === expanded - 1 ? 2.5 : 1.2} />
      ))}
      {nodes.filter(shown).map((n, i) => {
        const pending = !n.leaf && n.order >= expanded;
        return (
          <G key={`n${i}`}>
            {n.leaf ? null : <Circle cx={n.x} cy={yOf(n.y)} r={12} fill={pending ? c.card : c.secondary} fillOpacity={pending ? 1 : 0.2} stroke={pending ? c.warning : c.secondary} strokeWidth={pending ? 2 : 1} strokeDasharray={pending ? '3,2' : undefined} />}
            <SvgText x={n.x} y={yOf(n.y) + 4} fontSize={12} fill={c.text} textAnchor="middle" fontWeight={n.leaf ? 'normal' : 'bold'}>
              {n.sym}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function AmbiguityLab() {
  const { c } = useTheme();
  const [grammar, setGrammar] = useState(EXAMPLES[0]!.grammar);
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [which, setWhich] = useState(0);
  const [width, setWidth] = useState(300);
  const parsed = parseAmbiguity(grammar, text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AmbiguityResult>(() => solveAmbiguity(parseAmbiguity(EXAMPLES[0]!.grammar, EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveAmbiguity(parsed.values));
    setWhich(0);
  }
  const r = last;
  const t = Math.min(which, Math.max(0, r.trees.length - 1));
  const tree = r.trees[t];
  const left = r.leftmost[t] ?? [];
  const s = useStepper(Math.max(1, left.length), `${JSON.stringify(r.input)}|${t}`);
  const form = left[s.index] ?? [];

  return (
    <Screen title="Derivations and ambiguity" subtitle="Count the parse trees of a string, and see each one grow through its leftmost derivation." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={grammar === e.grammar && text === e.text}
                  onPress={() => {
                    setGrammar(e.grammar);
                    setText(e.text);
                  }}
                  testID={`am-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Grammar, one nonterminal per line, such as E -> E + E | id (no ε)" value={grammar} onChangeText={setGrammar} autoCorrect={false} autoCapitalize="none" multiline testID="am-grammar" />
            <Input label="String to derive (up to 12 symbols)" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" testID="am-input" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="am-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="am-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        {tree ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">{r.trees.length > 1 ? 'Two different parse trees' : 'The parse tree'}</T>
              {r.trees.length > 1 ? (
                <Row wrap gap={space.xs}>
                  {r.trees.map((_, i) => (
                    <Chip key={i} label={`Tree ${i + 1}`} selected={t === i} onPress={() => setWhich(i)} testID={`am-tree-${i}`} />
                  ))}
                </Row>
              ) : null}
              <View
                onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                style={{ overflow: 'hidden' }}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`Parse tree ${t + 1}, leftmost derivation step ${s.index}: ${form.join(' ')}.`}
              >
                <TreePicture tree={tree} expanded={s.index} width={width} />
              </View>
              <Row wrap gap={space.sm}>
                <LegendItem color={c.accent} mark="—" label="just expanded" />
                <LegendItem color={c.warning} mark="◌" label="nonterminal not expanded yet" />
              </Row>
              <StepControls s={s} note={`${s.index}. ${s.index ? '⇒ ' : ''}${form.join(' ')}`} />
            </Stack>
          </Card>
        ) : null}

        {tree ? (
          <Card>
            <Stack gap={space.xs}>
              <T variant="h3">{`Derivations of tree ${t + 1}`}</T>
              <T variant="smallStrong">Leftmost (expand the leftmost nonterminal each time)</T>
              <T variant="small" style={{ fontFamily: 'monospace' }} testID="am-leftmost">
                {left.map((f) => f.join(' ')).join('\n⇒ ')}
              </T>
              <T variant="smallStrong">Rightmost (expand the rightmost nonterminal each time)</T>
              <T variant="small" style={{ fontFamily: 'monospace' }} testID="am-rightmost">
                {(r.rightmost[t] ?? []).map((f) => f.join(' ')).join('\n⇒ ')}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A grammar is ambiguous when some string has two different parse trees, which is the same as two different leftmost (or two rightmost) derivations. One string with two trees is enough to prove it.'}</T>
            <T variant="small">{'E → E + E | E * E | id gives a chain of n operators Catalan(n) trees: 1, 2, 5, 14… Precedence levels (E → E + T, T → T * F) remove the ambiguity; the dangling else is the classic case in real languages.'}</T>
            <T variant="caption" tone="faint">
              {'Exactly one tree for one string does not prove a grammar unambiguous: in general that question is undecidable. Grammars without ε-productions or unit cycles only; at most 12 input symbols. Counts are exact up to 1,000,000.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ambiguity" />
      </Stack>
    </Screen>
  );
}
