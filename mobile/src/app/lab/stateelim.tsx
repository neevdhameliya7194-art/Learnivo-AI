import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { STATEELIM_EXAMPLES, parseStateElim, solveStateElim, type ElimStage, type StateElimResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The generalised automaton at one stage: S on the left, F on the right, the other states on two arcs between. */
function StageGraph({ stage, next, startName, finalName, width }: { stage: ElimStage; next: string | null; startName: string; finalName: string; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 264;
  const cx = w / 2;
  const cy = h / 2 + 2;
  const rx = w / 2 - 34;
  const ry = h / 2 - 52;
  const mid = stage.states.filter((s) => s !== startName && s !== finalName);
  const topN = Math.ceil(mid.length / 2);
  const pos = new Map<string, { x: number; y: number }>();
  pos.set(startName, { x: cx - rx, y: cy });
  pos.set(finalName, { x: cx + rx, y: cy });
  mid.forEach((s, i) => {
    const onTop = i < topN;
    const n = onTop ? topN : mid.length - topN;
    const k = onTop ? i : i - topN;
    const t = Math.PI - (Math.PI * (k + 1)) / (n + 1);
    pos.set(s, { x: cx + rx * Math.cos(t), y: onTop ? cy - ry * Math.sin(t) : cy + ry * Math.sin(t) });
  });
  const R = 15;
  const both = (a: string, b: string) => stage.edges.some((e) => e.from === b && e.to === a);
  return (
    <Svg width={w} height={h}>
      {stage.edges.map((e) => {
        const p = pos.get(e.from)!;
        const q = pos.get(e.to)!;
        const label = short(e.label, 16);
        const lw = label.length * 5.6 + 8;
        if (e.from === e.to) {
          const up = p.y <= cy;
          const ly = up ? p.y - R - 18 : p.y + R + 18;
          return (
            <G key={`${e.from}-${e.to}`}>
              <Circle cx={p.x} cy={up ? p.y - R - 7 : p.y + R + 7} r={9} stroke={c.text} strokeOpacity={0.7} strokeWidth={1.3} fill="none" />
              <Rect x={p.x - lw / 2} y={ly - 9} width={lw} height={14} rx={3} fill={c.card} fillOpacity={0.92} />
              <SvgText x={p.x} y={ly + 2} fontSize={10} textAnchor="middle" fill={c.text}>
                {label}
              </SvgText>
            </G>
          );
        }
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        // Two edges between the same pair are drawn side by side.
        const off = both(e.from, e.to) ? 7 : 0;
        const ox = -uy * off;
        const oy = ux * off;
        const x1 = p.x + ux * R + ox;
        const y1 = p.y + uy * R + oy;
        const x2 = q.x - ux * (R + 2) + ox;
        const y2 = q.y - uy * (R + 2) + oy;
        const head = `M ${x2} ${y2} L ${x2 - ux * 8 - uy * 4} ${y2 - uy * 8 + ux * 4} L ${x2 - ux * 8 + uy * 4} ${y2 - uy * 8 - ux * 4} Z`;
        const mx = (x1 + x2) / 2 + ox * 1.6;
        const my = (y1 + y2) / 2 + oy * 1.6;
        return (
          <G key={`${e.from}-${e.to}`}>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.text} strokeOpacity={0.7} strokeWidth={1.3} />
            <Path d={head} fill={c.text} fillOpacity={0.8} />
            <Rect x={mx - lw / 2} y={my - 9} width={lw} height={14} rx={3} fill={c.card} fillOpacity={0.92} />
            <SvgText x={mx} y={my + 2} fontSize={10} textAnchor="middle" fill={c.text}>
              {label}
            </SvgText>
          </G>
        );
      })}
      {stage.states.map((s) => {
        const p = pos.get(s)!;
        const ends = s === startName || s === finalName;
        const going = s === next;
        return (
          <G key={s}>
            <Circle cx={p.x} cy={p.y} r={R} fill={ends ? c.secondary : c.accent} fillOpacity={0.22} stroke={going ? c.danger : ends ? c.secondary : c.accent} strokeWidth={going ? 2.5 : 1.8} strokeDasharray={going ? '4 3' : undefined} />
            <SvgText x={p.x} y={p.y + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {short(s, 5)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

const solve = (text: string, order: string, tests: string) => {
  const p = parseStateElim(text, order, tests);
  return p.values ? { r: solveStateElim(p.values) } : { error: p.error };
};

export default function StateElimLab() {
  const { c } = useTheme();
  const e0 = STATEELIM_EXAMPLES[0];
  const [text, setText] = useState<string>(e0.text);
  const [order, setOrder] = useState<string>(e0.order);
  const [tests, setTests] = useState<string>(e0.tests);
  const [width, setWidth] = useState(320);
  const now = solve(text, order, tests);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StateElimResult>(() => solve(e0.text, e0.order, e0.tests).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.stages.length, JSON.stringify(r.input));
  const stage = r.stages[s.index]!;
  const next = r.stages[s.index + 1]?.removed ?? null;
  const agree = r.tests.every((t) => t.automaton === t.regex);

  return (
    <Screen title="DFA to regular expression" subtitle="State elimination: add a new start and final state, then remove the other states one by one, turning every path through a removed state into a longer expression." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {STATEELIM_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && order === e.order && tests === e.tests}
                  onPress={() => {
                    setText(e.text);
                    setOrder(e.order);
                    setTests(e.tests);
                  }}
                  testID={`se-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Automaton: start and accept lines, then one move per line (q0 a -> q1; eps for ε)" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 150, fontFamily: 'monospace' }} testID="se-text" />
            <Input label="Order to remove the states (empty: fewest paths first)" value={order} onChangeText={setOrder} autoCapitalize="none" autoCorrect={false} testID="se-order" />
            <Input label="Test strings, separated by spaces (ε for the empty string)" value={tests} onChangeText={setTests} autoCapitalize="none" autoCorrect={false} testID="se-tests" />
            {now.error ? (
              <T variant="small" tone="danger" testID="se-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              A DFA, an NFA or an ε-NFA with up to 6 states and one-character symbols. In the expression, + is union and * is zero or more.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="se-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="se-order-used">
              {`States removed in the order ${r.order.join(', ')}${r.input.ordered ? ' (as typed)' : ' (fewest paths through each state first)'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{stage.removed ? `After removing ${stage.removed}` : 'The generalised automaton'}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Stage ${s.index + 1}: ${stage.edges.map((e) => `${e.from} to ${e.to} labelled ${e.label}`).join('; ')}.`}
            >
              <StageGraph stage={stage} next={next} startName={r.startName} finalName={r.finalName} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="○" label={`new ${r.startName} and ${r.finalName}`} />
              <LegendItem color={c.accent} mark="○" label="original state" />
              <LegendItem color={c.danger} mark="◌" label="removed next" />
            </Row>
            <StepControls s={s} note={stage.changes.join(' ')} />
            <MonoTable label="Edges at this stage" header={['From', 'To', 'Label']} rows={stage.edges.map((e) => [e.from, e.to, e.label])} testID="se-edges" />
          </Stack>
        </Card>

        {r.tests.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Check on test strings</T>
              <MonoTable
                label="Test strings against the automaton and the expression"
                header={['String', 'Automaton', 'Expression']}
                rows={r.tests.map((t) => [t.text || 'ε', t.automaton ? 'accepts' : 'rejects', t.regex ? 'matches' : 'no match'])}
                testID="se-check"
              />
              <T variant="small" testID="se-agree">
                {agree ? 'The expression and the automaton agree on every test string.' : 'The expression and the automaton disagree on a test string.'}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Removing state k: for every i with an edge into k and every j with an edge out of k, the label on i → j becomes R(i,j) + R(i,k) R(k,k)* R(k,j). Its own self-loop becomes the star in the middle.'}</T>
            <T variant="small">{'The new start and final states keep the start without incoming edges and give a single final state; the answer is the label on S → F at the end.'}</T>
            <T variant="small">{'Different removal orders give different-looking expressions for the same language. Removing states with few paths through them first usually keeps the expression short.'}</T>
            <T variant="caption" tone="faint">{'Only safe simplifications are made (∅ and ε rules, r + r = r, ε + r* = r*, (r*)* = r*), so the result can often be shortened further by hand. The test strings are checked against the automaton directly.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="stateelim" />
      </Stack>
    </Screen>
  );
}
