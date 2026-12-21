import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseChaining, solveChaining, type ChainingResult, type ProofNode } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Russell–Norvig KB', kb: 'P -> Q\nL & M -> P\nB & L -> M\nA & P -> L\nA & B -> L\nA\nB', query: 'Q' },
  { label: 'Not entailed', kb: 'A & C -> D\nD -> E\nB -> F\nA\nB', query: 'E' },
  { label: 'Diagnosis rules', kb: 'Fever & Cough -> Flu\nFlu -> Rest\nRash & Fever -> Measles\nMeasles -> Isolate\nRest & Isolate -> StayHome\nFever\nCough\nRash', query: 'StayHome' },
];

interface Placed {
  node: ProofNode;
  x: number;
  depth: number;
  /** A derived symbol already drawn elsewhere in the tree: shown once, then as a leaf. */
  again: boolean;
}

/** The proof tree backward chaining found: each symbol over the premises of the rule that proved it. */
function ProofTree({ proof, r }: { proof: ProofNode; r: ChainingResult }) {
  const { c } = useTheme();
  const placed: Placed[] = [];
  const edges: [Placed, Placed][] = [];
  let next = 0;
  const drawn = new Set<string>();
  const place = (node: ProofNode, depth: number): Placed => {
    const again = node.rule >= 0 && drawn.has(node.symbol);
    drawn.add(node.symbol);
    const kids = again ? [] : node.children.map((k) => place(k, depth + 1));
    const x = kids.length ? kids.reduce((s, k) => s + k.x, 0) / kids.length : next++;
    const me = { node, x, depth, again };
    placed.push(me);
    for (const k of kids) edges.push([me, k]);
    return me;
  };
  place(proof, 0);
  const maxDepth = Math.max(...placed.map((p) => p.depth));
  const colW = 86;
  const rowH = 62;
  const W = Math.max(1, next) * colW + 10;
  const H = (maxDepth + 1) * rowH + 10;
  const px = (p: Placed) => 5 + p.x * colW + colW / 2;
  const py = (p: Placed) => 10 + p.depth * rowH + 16;
  return (
    <Svg width={W} height={H}>
      {edges.map(([a, b], i) => (
        <Line key={i} x1={px(a)} y1={py(a) + 16} x2={px(b)} y2={py(b) - 16} stroke={c.textMuted} strokeWidth={1.2} />
      ))}
      {placed.map((p, i) => {
        const fact = p.node.rule < 0;
        const tone = fact ? c.accent : c.secondary;
        const w = Math.max(p.again ? 70 : 44, p.node.symbol.length * 8 + 16);
        return (
          <G key={i}>
            <Rect x={px(p) - w / 2} y={py(p) - 16} width={w} height={32} rx={8} fill={tone} fillOpacity={0.2} stroke={tone} strokeWidth={p.node.symbol === r.input.query ? 2.5 : 1.2} />
            <SvgText x={px(p)} y={py(p) - 1} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {p.node.symbol}
            </SvgText>
            <SvgText x={px(p)} y={py(p) + 11} fontSize={9} textAnchor="middle" fill={c.text}>
              {fact ? 'fact' : p.again ? 'proved above' : `rule ${p.node.rule + 1}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ChainingLab() {
  const { c } = useTheme();
  const [kb, setKb] = useState(EXAMPLES[0]!.kb);
  const [query, setQuery] = useState(EXAMPLES[0]!.query);
  const parsed = parseChaining(kb, query);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChainingResult>(() => solveChaining(parseChaining(EXAMPLES[0]!.kb, EXAMPLES[0]!.query).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveChaining(parsed.values));
  const r = last;
  const s = useStepper(r.fc.length, JSON.stringify(r.input));
  const step = r.fc[s.index];
  const knownNow = r.known.slice(0, r.fc.slice(0, s.index + 1).filter((x) => !x.note.endsWith('already known; nothing to do.')).length);

  return (
    <Screen title="Forward and backward chaining" subtitle="Inference in a Horn knowledge base: forward chaining fires rules from the facts, backward chaining works back from the query." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kb === e.kb && query === e.query}
                  onPress={() => {
                    setKb(e.kb);
                    setQuery(e.query);
                  }}
                  testID={`ch-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Knowledge base: facts (A) and Horn rules (A & B -> C), one per line" value={kb} onChangeText={setKb} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 140 }} testID="ch-kb" />
            <Input label="Query (one symbol)" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} testID="ch-query" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ch-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ch-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.proof ? (
              <ScrollView horizontal focusable>
                <View accessible accessibilityRole="image" accessibilityLabel={`Proof tree for ${r.input.query}: ${r.bc.filter((x) => x.text.includes('proved by')).map((x) => x.text).join(' ')}`}>
                  <ProofTree proof={r.proof} r={r} />
                </View>
              </ScrollView>
            ) : (
              <T variant="small" testID="ch-noproof">{`No proof tree: ${r.input.query} cannot be derived${r.missing.length ? `; nothing gives ${r.missing.join(', ')}` : ''}.`}</T>
            )}
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="A" label="Fact" />
              <LegendItem color={c.secondary} mark="→" label="Proved by a rule" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Forward chaining</T>
            <T variant="small" testID="ch-known">{`Known: ${knownNow.join(', ') || 'nothing yet'}`}</T>
            <T variant="small" tone="muted" testID="ch-agenda">{`Agenda: ${step?.agenda.join(', ') || 'empty'}`}</T>
            {step ? <StepControls s={s} note={`Pop ${s.index + 1}: ${step.note}`} /> : <T variant="small">No facts, so forward chaining has nothing to start from.</T>}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Backward chaining</T>
            {r.bc.map((x, i) => (
              <T key={i} variant="small" tone={x.ok === false ? 'danger' : undefined} style={{ paddingLeft: x.depth * 14 }} testID={`ch-bc-${i}`}>
                {x.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Forward chaining is data-driven: it keeps a count of unknown premises per rule and fires a rule when the count reaches 0. It derives everything that follows, in time linear in the size of the KB.'}</T>
            <T variant="small">{'Backward chaining is goal-driven: it only touches what the query needs, but must avoid loops (a goal already on the path) and can retry work. Both are sound and complete for Horn clauses.'}</T>
            <T variant="caption" tone="faint">
              {'Only Horn clauses: each rule has premises joined by AND and one positive conclusion; no OR, no negation, no variables. Rules are numbered in the order written (facts are not numbered), and backward chaining tries them in that order.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chaining" />
      </Stack>
    </Screen>
  );
}
