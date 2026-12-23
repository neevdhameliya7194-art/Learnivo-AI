import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { type BrzoMachine, type BrzoResult, parseBrzo, showSetOf, solveBrzo } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Six states to three', text: 'start: A; accept: C D E\nA 0 -> B; A 1 -> C\nB 0 -> A; B 1 -> D\nC 0 -> E; C 1 -> F\nD 0 -> E; D 1 -> F\nE 0 -> E; E 1 -> F\nF 0 1 -> F', word: '001' },
  { label: 'NFA: ends with ab', text: 'start: p; accept: r\np a -> p q\np b -> p\nq b -> r', word: 'abab' },
  { label: 'Reversed is harder', text: 'start: a; accept: d\na 0 1 -> b\nb 0 1 -> c\nc 1 -> d\nd 0 1 -> d', word: '0010' },
];

/** States on a circle; a double ring accepts, a short arrow from outside starts. */
function Machine({ m, width }: { m: BrzoMachine; width: number }) {
  const { c } = useTheme();
  const [w, h, R] = [Math.min(width, 440), 290, 17];
  const [cx, cy] = [w / 2, h / 2];
  const [rx, ry] = [w / 2 - 56, h / 2 - 58];
  const n = m.states.length;
  const pos = new Map(
    m.states.map((s, i) => {
      const t = Math.PI + (2 * Math.PI * i) / n;
      return [s, n === 1 ? { x: cx, y: cy, ox: 0, oy: -1 } : { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t), ox: Math.cos(t), oy: Math.sin(t) }] as const;
    }),
  );
  const arrows = new Map<string, { from: string; to: string; syms: string[] }>();
  for (const e of m.edges) {
    const k = `${e.from} ${e.to}`;
    const old = arrows.get(k);
    if (old) old.syms.push(e.sym);
    else arrows.set(k, { from: e.from, to: e.to, syms: [e.sym] });
  }
  const list = [...arrows.values()];
  return (
    <Svg width={w} height={h}>
      {list.map((e) => {
        const [p, q] = [pos.get(e.from)!, pos.get(e.to)!];
        const label = e.syms.join(',');
        const lw = label.length * 7 + 6;
        if (e.from === e.to) {
          // Loops point away from the middle.
          const [lx, ly] = [p.x + p.ox * (R + 9), p.y + p.oy * (R + 9)];
          const [tx, ty] = [p.x + p.ox * (R + 27), p.y + p.oy * (R + 27)];
          return (
            <G key={`${e.from} ${e.to}`}>
              <Circle cx={lx} cy={ly} r={10} stroke={c.textMuted} strokeWidth={1.8} fill="none" />
              <SvgText x={tx} y={ty + 4} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {label}
              </SvgText>
            </G>
          );
        }
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const [ux, uy] = [(q.x - p.x) / len, (q.y - p.y) / len];
        const off = arrows.has(`${e.to} ${e.from}`) ? 8 : 0;
        const [sx, sy] = [-uy * off, ux * off];
        const [x1, y1] = [p.x + ux * R + sx, p.y + uy * R + sy];
        const [x2, y2] = [q.x - ux * (R + 3) + sx, q.y - uy * (R + 3) + sy];
        // The label sits nearer to the start of the arrow, so that crossing arrows keep theirs apart.
        const [mx, my] = [x1 + (x2 - x1) * 0.36 + sx * 0.6, y1 + (y2 - y1) * 0.36 + sy * 0.6];
        return (
          <G key={`${e.from} ${e.to}`}>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.textMuted} strokeWidth={1.8} />
            <Path d={`M${x2},${y2} L${x2 - ux * 10 - uy * 5},${y2 - uy * 10 + ux * 5} L${x2 - ux * 10 + uy * 5},${y2 - uy * 10 - ux * 5} Z`} fill={c.textMuted} />
            <Rect x={mx - lw / 2} y={my - 9} width={lw} height={17} rx={4} fill={c.card} />
            <SvgText x={mx} y={my + 4} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {label}
            </SvgText>
          </G>
        );
      })}
      {m.states.map((s, i) => {
        const p = pos.get(s)!;
        const [starts, accepts] = [m.starts.includes(s), m.accept.includes(s)];
        // The start arrow comes in beside the loop, turned a little from the outward direction.
        const turn = 0.75;
        const [ax, ay] = [p.ox * Math.cos(turn) - p.oy * Math.sin(turn), p.ox * Math.sin(turn) + p.oy * Math.cos(turn)];
        const [x2, y2] = [p.x + ax * (R + 3), p.y + ay * (R + 3)];
        return (
          <G key={i}>
            <Circle cx={p.x} cy={p.y} r={R} fill={c.card} />
            <Circle cx={p.x} cy={p.y} r={R} fill={accepts ? c.accent : c.cardAlt} fillOpacity={accepts ? 0.25 : 1} stroke={accepts ? c.accent : c.textMuted} strokeWidth={2} />
            {accepts ? <Circle cx={p.x} cy={p.y} r={R - 4} fill="none" stroke={c.accent} strokeWidth={1.8} /> : null}
            {starts ? (
              <G>
                <Line x1={p.x + ax * (R + 26)} y1={p.y + ay * (R + 26)} x2={x2} y2={y2} stroke={c.warning} strokeWidth={3} />
                <Path d={`M${x2},${y2} L${x2 + ax * 10 - ay * 6},${y2 + ay * 10 + ax * 6} L${x2 + ax * 10 + ay * 6},${y2 + ay * 10 - ax * 6} Z`} fill={c.warning} />
              </G>
            ) : null}
            <SvgText x={p.x} y={p.y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {s}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function BrzoLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [word, setWord] = useState(EXAMPLES[0]!.word);
  const [width, setWidth] = useState(320);
  const parsed = parseBrzo(text, word);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BrzoResult>(() => solveBrzo(parseBrzo(EXAMPLES[0]!.text, EXAMPLES[0]!.word).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBrzo(parsed.values));
  const r = last;
  const s = useStepper(r.stages.length, JSON.stringify(r.input.automaton));
  const stage = r.stages[s.index]!;
  const m = stage.machine;

  return (
    <Screen title="Reverse it twice" subtitle="Brzozowski’s surprising way to the smallest DFA: turn the arrows round, use sets of states, and do both again." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && word === e.word}
                  onPress={() => {
                    setText(e.text);
                    setWord(e.word);
                  }}
                  testID={`bz-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Your DFA or NFA" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} testID="bz-text" />
            <Input label="Test word" value={word} onChangeText={setWord} autoCapitalize="none" autoCorrect={false} testID="bz-word" />
            <T variant="caption" tone="faint">
              One arrow is written A 0 -&gt; B. Use a new line or ; between arrows. eps is an arrow without a symbol.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bz-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bz-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="bodyStrong" testID="bz-stage">
              {`${s.index + 1}. ${stage.title}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${stage.title}. Start: ${m.starts.join(', ') || 'none'}. Accepting: ${m.accept.join(', ') || 'none'}. ${m.edges.map((e) => `${e.from} to ${e.to} on ${e.sym}`).join(', ')}.`}
            >
              {m.states.length <= 9 ? <Machine m={m} width={width} /> : <T variant="small">{`${m.states.length} states are too many for a clear drawing. The table below shows them all.`}</T>}
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="→" label="can start here" />
              <LegendItem color={c.accent} mark="◎" label="accepts" />
            </Row>
            <StepControls s={s} note={stage.note} />
            {stage.sets ? (
              <MonoTable
                label={`${stage.title}: every set of states`}
                header={['State', 'Stands for', ...m.alphabet]}
                rows={stage.sets.map((q, i) => [`${i === 0 ? '→' : ''}${q.accepting ? '*' : ''}${q.name}`, showSetOf(q.members), ...q.next])}
                testID="bz-table"
              />
            ) : null}
            <T variant="small" testID="bz-wordline">
              {r.wordLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'smallest DFA = det(rev(det(rev(M))))'}
            </T>
            <T variant="small">Reversing: turn every arrow round, start where the machine accepted, and accept where it started. So the reversed words of a regular language are regular too.</T>
            <T variant="small">Why it works: in stage 3 every state can be reached, each by some word, and that word leads nowhere else. Read backwards, two different sets of such states must differ on one of those words. So no two states of stage 5 do the same job.</T>
            <T variant="small">Stage 3 can be much larger than your machine. “The third symbol is 1” is easy, but “the third symbol from the end is 1” needs 8 states.</T>
            <T variant="caption" tone="faint">
              The empty set ∅ is kept as a state from which nothing is accepted, so every state has a move for every symbol. Books that leave this state out count one less. In the worst case the number of sets doubles with every state; here at most 16 are shown.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="brzo" />
      </Stack>
    </Screen>
  );
}
