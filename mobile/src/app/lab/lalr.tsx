import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseLalr, showLr1Item, showLrCell, solveLalr, type LalrResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'S → CC', grammar: 'S -> C C\nC -> c C | d' },
  { label: 'L = R (not SLR)', grammar: 'S -> L = R | R\nL -> * R | id\nR -> L' },
  { label: 'CLR but not LALR', grammar: 'S -> a A d | b B d | a B e | b A e\nA -> c\nB -> c' },
  { label: 'Ambiguous E + E', grammar: 'E -> E + E | E * E | id' },
];

const MAX_DRAWN = 40;

/** LR(1) item sets on the left, LALR(1) states on the right, a line from each set to the state it merges into. */
function Merge({ r }: { r: LalrResult }) {
  const { c } = useTheme();
  const n1 = r.lr1.length;
  const rowH = 22;
  const H = 30 + Math.max(n1, r.lalr.length) * rowH;
  const W = 300;
  const y1 = (i: number) => 34 + i * rowH;
  const y2 = (j: number) => 34 + j * rowH;
  // When the canonical table is clean, every LALR conflict was added by a merge.
  const bad = new Set(r.clrConflicts.length ? [] : r.lalrConflicts.map((x) => x.state));
  return (
    <Svg width={W} height={H}>
      <SvgText x={40} y={14} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        LR(1)
      </SvgText>
      <SvgText x={240} y={14} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        LALR(1)
      </SvgText>
      {r.lr1.map((st) => {
        const target = r.lalr[st.lalr]!;
        const merged = target.members.length > 1;
        const tone = bad.has(target.id) ? c.danger : merged ? c.secondary : c.textMuted;
        return <Line key={`l${st.id}`} x1={52} y1={y1(st.id)} x2={200} y2={y2(target.id)} stroke={tone} strokeWidth={merged ? 1.6 : 0.8} strokeOpacity={merged ? 0.9 : 0.5} />;
      })}
      {r.lr1.map((st) => (
        <G key={`a${st.id}`}>
          <Circle cx={46} cy={y1(st.id)} r={6} fill={r.lalr[st.lalr]!.members.length > 1 ? c.secondary : c.textMuted} fillOpacity={0.5} />
          <SvgText x={34} y={y1(st.id) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`I${st.id}`}
          </SvgText>
        </G>
      ))}
      {r.lalr.map((st) => (
        <G key={`b${st.id}`}>
          <Circle cx={206} cy={y2(st.id)} r={6} fill={bad.has(st.id) ? c.danger : st.members.length > 1 ? c.secondary : c.textMuted} fillOpacity={0.5} />
          <SvgText x={218} y={y2(st.id) + 4} fontSize={11} fontWeight={st.members.length > 1 ? '700' : '400'} fill={c.text}>
            {`I${st.label}`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

function ItemSets({ title, sets, r, testID }: { title: string; sets: { label: string; items: LalrResult['lr1'][number]['items'] }[]; r: LalrResult; testID: string }) {
  return (
    <Stack gap={space.xs}>
      <T variant="h3">{title}</T>
      <View testID={testID}>
        {sets.map((st) => (
          <T key={st.label} variant="mono">
            {`I${st.label}: ${st.items.map((it) => showLr1Item(r.productions, it)).join('  |  ')}`}
          </T>
        ))}
      </View>
    </Stack>
  );
}

export default function LalrLab() {
  const { c } = useTheme();
  const [grammar, setGrammar] = useState(EXAMPLES[0]!.grammar);
  const [view, setView] = useState<'lalr' | 'clr'>('lalr');
  const parsed = parseLalr(grammar);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ key: string; r: LalrResult }>(() => ({ key: EXAMPLES[0]!.grammar, r: solveLalr(parseLalr(EXAMPLES[0]!.grammar).values!) }));
  const key = parsed.values ? JSON.stringify(parsed.values.grammar) : null;
  if (parsed.values && key !== last.key) setLast({ key: key!, r: solveLalr(parsed.values) });
  const r = last.r;
  const lalrLabel = (s: number) => r.lalr[s]!.label;
  const header = ['State', ...r.terminals, ...r.nonterminals];
  const clrRows = r.lr1.map((st, s) => [String(st.id), ...r.terminals.map((t) => showLrCell(r.clrAction[s]![t], String)), ...r.nonterminals.map((x) => (r.clrGoto[s]?.[x] === undefined ? '' : String(r.clrGoto[s]![x])))]);
  const lalrRows = r.lalr.map((st, s) => [st.label, ...r.terminals.map((t) => showLrCell(r.lalrAction[s]![t], lalrLabel)), ...r.nonterminals.map((x) => (r.lalrGoto[s]?.[x] === undefined ? '' : lalrLabel(r.lalrGoto[s]![x]!)))]);
  const conflicts = view === 'lalr' ? r.lalrConflicts : r.clrConflicts;

  return (
    <Screen title="CLR(1) and LALR(1) parsing" subtitle="Build the canonical LR(1) item sets with lookaheads, merge the sets that share a core into LALR(1) states, and see which conflicts merging can add." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={grammar === e.grammar} onPress={() => setGrammar(e.grammar)} testID={`lr-example-${i}`} />
              ))}
            </Row>
            <Input label="Grammar, one nonterminal per line (the first is the start symbol)" value={grammar} onChangeText={setGrammar} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 110 }} testID="lr-grammar" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="lr-compare">
              {`SLR(1): ${r.slrStates} states, ${r.slrConflicts} conflict${r.slrConflicts === 1 ? '' : 's'}. LALR(1): ${r.lalr.length} states, ${r.lalrConflicts.length} conflict${r.lalrConflicts.length === 1 ? '' : 's'}. CLR(1): ${r.lr1.length} states, ${r.clrConflicts.length} conflict${r.clrConflicts.length === 1 ? '' : 's'}.`}
            </T>
            {r.lr1.length <= MAX_DRAWN ? (
              <ScrollView horizontal focusable>
                <View accessible accessibilityRole="image" accessibilityLabel={`${r.lr1.length} LR(1) item sets merging into ${r.lalr.length} LALR(1) states. ${r.lalr.filter((x) => x.members.length > 1).map((x) => `I${x.members.join(' and I')} merge`).join('; ') || 'Nothing merges'}.`}>
                  <Merge r={r} />
                </View>
              </ScrollView>
            ) : (
              <T variant="small" tone="muted">{`The merge picture is drawn for up to ${MAX_DRAWN} LR(1) sets.`}</T>
            )}
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="⟶" label="Same core: merged" />
              <LegendItem color={c.textMuted} mark="⟶" label="Kept as it is" />
              <LegendItem color={c.danger} mark="!" label="Merge that adds a conflict" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              <Chip label={`LALR(1) table (${r.lalr.length})`} selected={view === 'lalr'} onPress={() => setView('lalr')} testID="lr-view-lalr" />
              <Chip label={`CLR(1) table (${r.lr1.length})`} selected={view === 'clr'} onPress={() => setView('clr')} testID="lr-view-clr" />
            </Row>
            <MonoTable label={view === 'lalr' ? 'LALR(1) ACTION and GOTO table' : 'Canonical LR(1) ACTION and GOTO table'} header={header} rows={view === 'lalr' ? lalrRows : clrRows} testID="lr-table" />
            <T variant="caption" tone="muted">
              {`sN shifts and goes to state N, rN reduces by production N, acc accepts. Productions: ${r.productions.map((p, i) => `${i}. ${p.lhs} → ${p.rhs.join(' ') || 'ε'}`).join('; ')}.`}
            </T>
            {conflicts.length ? (
              conflicts.map((x, i) => (
                <T key={i} variant="small" tone="danger" testID={`lr-conflict-${i}`}>
                  {`${x.kind}: ${x.message}`}
                </T>
              ))
            ) : (
              <T variant="small" testID="lr-conflict-none">
                {`No conflicts in the ${view === 'lalr' ? 'LALR(1)' : 'CLR(1)'} table.`}
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <ItemSets title="LALR(1) states (merged lookaheads)" sets={r.lalr.map((x) => ({ label: x.label, items: x.items }))} r={r} testID="lr-lalr-sets" />
            <ItemSets title="Canonical LR(1) item sets" sets={r.lr1.map((x) => ({ label: String(x.id), items: x.items }))} r={r} testID="lr-lr1-sets" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Closure of [A → α • B β, a] adds [B → • γ, b] for every b in FIRST(β a). A complete item [A → α •, a] reduces only on a: that is what makes CLR(1) stronger than SLR(1), which reduces on all of FOLLOW(A).'}</T>
            <T variant="small">{'LALR(1) merges sets with the same core: as many states as SLR(1), and lookaheads almost as precise as CLR(1). Merging can add reduce/reduce conflicts but never shift/reduce ones. SLR(1) ⊂ LALR(1) ⊂ CLR(1) = LR(1).'}</T>
            <T variant="caption" tone="faint">
              {'State numbers follow the order the sets are found (symbols taken in the order they appear after the dot), so a textbook may number them differently. Tools such as yacc and bison build LALR(1) tables by faster methods, but the result is the same.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lalr" />
      </Stack>
    </Screen>
  );
}
