import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { REGGRAM_LIMITS, parseReggram, reggramBody, solveReggram, type ReggramResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Even number of a’s', grammar: 'S -> aA | bS | ε\nA -> aS | bA', text: 'abab' },
  { label: 'Second from the end is 1', grammar: 'S -> 0S | 1S | 1A\nA -> 0B | 1B\nB -> ε', text: '0110' },
  { label: 'Only a’s or only b’s', grammar: 'S -> A | B\nA -> aA | a\nB -> bB | b', text: 'aaa' },
  { label: 'Rejected: a’s then b’s', grammar: 'S -> aS | bA\nA -> bA | ε', text: 'aba' },
];

const RADIUS = 15;
/** How far an arc between states `span` places apart rises above (or drops below) the row of states. */
const rise = (span: number, above: boolean) => (above ? (span === 1 ? 26 : 34 + 22 * (span - 1)) : 4 + 22 * span);

/** States in a row; moves to the right arch above, moves to the left arch below, loops sit on top. */
function Automaton({ r, width }: { r: ReggramResult; width: number }) {
  const { c } = useTheme();
  const n = r.states.length;
  const gap = n > 1 ? Math.min(78, (width - 2 * RADIUS - 34) / (n - 1)) : 0;
  const x0 = 30 + RADIUS;
  const at = (s: string) => x0 + r.states.indexOf(s) * gap;
  // One arrow per pair of states, labelled with every symbol that makes the move.
  const arrows: { from: string; to: string; label: string }[] = [];
  for (const m of r.moves) {
    const old = arrows.find((a) => a.from === m.from && a.to === m.to);
    if (old) old.label += `, ${m.symbol}`;
    else arrows.push({ from: m.from, to: m.to, label: m.symbol });
  }
  const span = (a: { from: string; to: string }) => r.states.indexOf(a.to) - r.states.indexOf(a.from);
  const up = Math.max(RADIUS + 34, ...arrows.filter((a) => span(a) > 0).map((a) => rise(span(a), true) + RADIUS + 16));
  const down = Math.max(RADIUS + 8, ...arrows.filter((a) => span(a) < 0).map((a) => rise(-span(a), false) + RADIUS + 18));
  const y0 = up;
  const end = r.trace[r.trace.length - 1]!;
  return (
    <Svg width={width} height={up + down}>
      <Line x1={4} y1={y0} x2={at(r.start) - RADIUS - 7} y2={y0} stroke={c.textMuted} strokeWidth={1.5} />
      <Polygon points={`${at(r.start) - RADIUS},${y0} ${at(r.start) - RADIUS - 8},${y0 - 4.5} ${at(r.start) - RADIUS - 8},${y0 + 4.5}`} fill={c.textMuted} />
      {arrows.map((a) => {
        const s = span(a);
        if (s === 0) {
          const x = at(a.from);
          return (
            <G key={`${a.from}-${a.to}`}>
              <Path d={`M ${x - 7} ${y0 - RADIUS + 2} C ${x - 18} ${y0 - RADIUS - 22}, ${x + 18} ${y0 - RADIUS - 22}, ${x + 7} ${y0 - RADIUS + 2}`} fill="none" stroke={c.textMuted} strokeWidth={1.5} />
              <Polygon points={`${x + 6.5},${y0 - RADIUS + 1} ${x + 13.5},${y0 - RADIUS - 5} ${x + 4.5},${y0 - RADIUS - 8}`} fill={c.textMuted} />
              <SvgText x={x} y={y0 - RADIUS - 21} fontSize={12} fontWeight="600" textAnchor="middle" fill={c.text}>
                {a.label}
              </SvgText>
            </G>
          );
        }
        const above = s > 0;
        const dir = above ? -1 : 1;
        const h = rise(Math.abs(s), above);
        const x1 = at(a.from);
        const x2 = at(a.to);
        const mid = (x1 + x2) / 2;
        const ys = y0 + dir * RADIUS;
        const lean = Math.sign(x2 - x1) * 5;
        // The arrowhead follows the last stretch of the curve, from the control point to the end.
        const ang = Math.atan2(ys - (y0 + dir * (RADIUS + 2 * h)), x2 - lean - mid);
        const tip = { x: x2 - lean, y: ys };
        const wing = (da: number) => `${(tip.x - 8 * Math.cos(ang + da)).toFixed(1)},${(tip.y - 8 * Math.sin(ang + da)).toFixed(1)}`;
        return (
          <G key={`${a.from}-${a.to}`}>
            <Path d={`M ${x1 + lean} ${ys} Q ${mid} ${y0 + dir * (RADIUS + 2 * h)} ${tip.x} ${tip.y}`} fill="none" stroke={c.textMuted} strokeWidth={1.5} />
            <Polygon points={`${tip.x},${tip.y} ${wing(0.45)} ${wing(-0.45)}`} fill={c.textMuted} />
            <SvgText x={mid} y={y0 + dir * (RADIUS + h) + (above ? -5 : 15)} fontSize={12} fontWeight="600" textAnchor="middle" fill={c.text}>
              {a.label}
            </SvgText>
          </G>
        );
      })}
      {r.states.map((s) => {
        const here = end.includes(s);
        return (
          <G key={s}>
            <Circle cx={at(s)} cy={y0} r={RADIUS} fill={here ? c.accent : c.card} fillOpacity={here ? 0.18 : 1} stroke={here ? c.accent : c.textMuted} strokeWidth={here ? 2.5 : 1.5} />
            {r.accepting.includes(s) ? <Circle cx={at(s)} cy={y0} r={RADIUS - 4} fill="none" stroke={here ? c.accent : c.textMuted} strokeWidth={1.5} /> : null}
            <SvgText x={at(s)} y={y0 + 4.5} fontSize={s.length > 1 ? 11 : 13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {s}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function RegularGrammarLab() {
  const { c } = useTheme();
  const [grammar, setGrammar] = useState(EXAMPLES[0]!.grammar);
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parseReggram(grammar, text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ReggramResult>(() => solveReggram(parseReggram(EXAMPLES[0]!.grammar, EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveReggram(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setGrammar(e.grammar);
    setText(e.text);
  };
  const end = r.trace[r.trace.length - 1]!;
  const rule = (p: ReggramResult['input']['productions'][number]) =>
    p.terminal && p.next ? `move ${p.head} → ${p.next} on ${p.terminal}` : p.terminal ? `move ${p.head} → qf on ${p.terminal}` : p.next ? `ε-move ${p.head} → ${p.next}` : `${p.head} is accepting`;

  return (
    <Screen title="Right-linear grammar to NFA" subtitle="Every production of a regular grammar is one move of a machine" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={grammar === e.grammar && text === e.text} onPress={() => load(e)} testID={`rg-example-${i}`} />
              ))}
            </Row>
            <Input label={`Grammar, one non-terminal per line (up to ${REGGRAM_LIMITS.maxNonTerminals}); the first is the start symbol`} value={grammar} onChangeText={setGrammar} multiline autoCapitalize="none" autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 96 }} testID="rg-grammar" />
            <Input label="String to test (leave empty for ε)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="rg-text" />
            <T variant="caption" tone="muted">
              Bodies look like aB, a, B or ε (you can type eps). Separate them with |.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The NFA</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`NFA with states ${r.states.join(', ')}. Start state ${r.start}. Accepting: ${r.accepting.join(', ') || 'none'}. Moves: ${r.moves.map((m) => `${m.from} to ${m.to} on ${m.symbol}`).join('; ') || 'none'}. After the string the NFA is in ${end.join(', ') || 'no state'}.`}
            >
              <Automaton r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.textMuted} mark="→" label={`Start state: ${r.start}`} />
              <LegendItem color={c.textMuted} mark="◎" label={`Accepting (double ring): ${r.accepting.join(', ') || 'none'}`} />
              <LegendItem color={c.accent} mark="●" label={`After the string: ${end.join(', ') || 'no state left'}`} />
            </Row>
            <MonoTable label="Each production and the part of the NFA it gives" header={['Production', 'Gives']} rows={r.input.productions.map((p) => [`${p.head} → ${reggramBody(p)}`, rule(p)])} testID="rg-rules" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Reading the string</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`rg-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable label="Number of strings of each length in the language" header={['Length', ...r.counts.map((_, i) => String(i))]} rows={[['Strings', ...r.counts.map(String)]]} testID="rg-counts" />
            <T variant="caption" tone="muted">
              The second table counts the different strings of each length that the grammar generates.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'A → aB   move A → B on a\nA → a    move A → qf on a (qf is new, accepting)\nA → ε    A is accepting\nA → B    ε-move A → B'}
            </T>
            <T variant="small">{'Each non-terminal is a state that means “what is still to be generated”. A derivation S ⇒ aA ⇒ abB ⇒ … is the same thing as a path through the machine, so the grammar generates a string exactly when the NFA accepts it. That is why right-linear grammars describe exactly the regular languages (Type 3).'}</T>
            <T variant="small">{'The other direction works the same way: for a DFA, write A → aB for every move and A → ε for every accepting state.'}</T>
            <T variant="caption" tone="faint">
              {`Limits: bodies have at most one terminal followed by at most one non-terminal, so a body like abB must be split by hand (A → aX, X → bB). Left-linear grammars (A → Ba) are not handled; reverse them first. Up to ${REGGRAM_LIMITS.maxNonTerminals} non-terminals, ${REGGRAM_LIMITS.maxProductions} productions and strings of ${REGGRAM_LIMITS.maxString} symbols. The result is an NFA and is not minimised.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="reggram" />
      </Stack>
    </Screen>
  );
}
