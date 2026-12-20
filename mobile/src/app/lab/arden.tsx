import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { ARDEN_EXAMPLES, parseArden, showArdenEq, solveArden, type ArdenResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The automaton with its states on a circle; solved states are filled, the one being solved is dashed. */
function Diagram({ r, at, width }: { r: ArdenResult; at: number; width: number }) {
  const { c } = useTheme();
  const a = r.input.automaton;
  const w = Math.min(Math.max(width, 280), 440);
  const h = 250;
  const cx = w / 2;
  const cy = h / 2;
  const rad = Math.min(w / 2 - 50, h / 2 - 48);
  const n = a.states.length;
  const pos = new Map<string, { x: number; y: number }>();
  a.states.forEach((s, i) => {
    const t = n === 1 ? Math.PI : Math.PI + (2 * Math.PI * i) / n;
    pos.set(s, { x: cx + rad * Math.cos(t), y: cy + rad * Math.sin(t) * 0.85 });
  });
  const R = 16;
  const edges = new Map<string, string[]>();
  for (const s of a.states)
    for (const [sym, ts] of Object.entries(a.delta[s] ?? {}))
      for (const t of ts) {
        const k = `${s}\u0000${t}`;
        edges.set(k, [...(edges.get(k) ?? []), sym]);
      }
  const solvedNow = r.stages[at]!.solved;
  const solved = new Set(r.stages.slice(1, at + 1).map((st) => st.solved!));
  const startP = pos.get(a.start)!;
  return (
    <Svg width={w} height={h}>
      {[...edges.entries()].map(([k, syms]) => {
        const [from, to] = k.split('\u0000') as [string, string];
        const p = pos.get(from)!;
        const q = pos.get(to)!;
        const label = syms.join(', ');
        const lw = label.length * 6 + 8;
        if (from === to) {
          const up = p.y <= cy;
          const ly = up ? p.y - R - 20 : p.y + R + 22;
          return (
            <G key={k}>
              <Circle cx={p.x} cy={up ? p.y - R - 7 : p.y + R + 7} r={9} stroke={c.text} strokeOpacity={0.7} strokeWidth={1.3} fill="none" />
              <Rect x={p.x - lw / 2} y={ly - 9} width={lw} height={14} rx={3} fill={c.card} fillOpacity={0.92} />
              <SvgText x={p.x} y={ly + 2} fontSize={11} textAnchor="middle" fill={c.text}>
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
        const off = edges.has(`${to}\u0000${from}`) ? 7 : 0;
        const ox = -uy * off;
        const oy = ux * off;
        const x1 = p.x + ux * R + ox;
        const y1 = p.y + uy * R + oy;
        const x2 = q.x - ux * (R + 2) + ox;
        const y2 = q.y - uy * (R + 2) + oy;
        const head = `M ${x2} ${y2} L ${x2 - ux * 8 - uy * 4} ${y2 - uy * 8 + ux * 4} L ${x2 - ux * 8 + uy * 4} ${y2 - uy * 8 - ux * 4} Z`;
        const mx = (x1 + x2) / 2 + ox * 1.8;
        const my = (y1 + y2) / 2 + oy * 1.8;
        return (
          <G key={k}>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.text} strokeOpacity={0.7} strokeWidth={1.3} />
            <Path d={head} fill={c.text} fillOpacity={0.8} />
            <Rect x={mx - lw / 2} y={my - 9} width={lw} height={14} rx={3} fill={c.card} fillOpacity={0.92} />
            <SvgText x={mx} y={my + 2} fontSize={11} textAnchor="middle" fill={c.text}>
              {label}
            </SvgText>
          </G>
        );
      })}
      <Line x1={startP.x - R - 22} y1={startP.y} x2={startP.x - R - 3} y2={startP.y} stroke={c.secondary} strokeWidth={2} />
      <Path d={`M ${startP.x - R - 2} ${startP.y} l -8 -4 l 0 8 z`} fill={c.secondary} />
      {a.states.map((s) => {
        const p = pos.get(s)!;
        const now = s === solvedNow;
        const done = solved.has(s);
        return (
          <G key={s}>
            <Circle cx={p.x} cy={p.y} r={R} fill={c.accent} fillOpacity={done ? 0.35 : 0.06} stroke={now ? c.danger : c.accent} strokeWidth={now ? 2.5 : 1.8} strokeDasharray={now ? '4 3' : undefined} />
            {a.accept.includes(s) ? <Circle cx={p.x} cy={p.y} r={R - 4} fill="none" stroke={c.accent} strokeWidth={1.5} /> : null}
            <SvgText x={p.x} y={p.y + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {s.length > 4 ? `${s.slice(0, 3)}…` : s}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ArdenLab() {
  const { c } = useTheme();
  const e0 = ARDEN_EXAMPLES[0];
  const [text, setText] = useState<string>(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseArden(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ArdenResult>(() => solveArden(parseArden(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveArden(parsed.values));
  const r = last;
  const s = useStepper(r.stages.length, JSON.stringify(r.input));
  const stage = r.stages[s.index]!;
  const note = stage.solved === null ? stage.arden : [stage.arden, ...stage.substitutions].join(' ');

  return (
    <Screen
      title="Arden's theorem"
      subtitle="Turn a finite automaton into a regular expression by algebra: write one equation per state, solve R = Q + RP as R = QP*, and substitute until every state is a plain expression."
      back
    >
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ARDEN_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`ar-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Automaton: start, accept, then one move per line (state symbol -> states). No ε-moves; up to 5 states."
              value={text}
              onChangeText={setText}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 150 }}
              testID="ar-text"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ar-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ar-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ar-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Solve the equations one state at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Automaton with states ${r.input.automaton.states.join(', ')}, start ${r.input.automaton.start}, accepting ${r.input.automaton.accept.join(', ') || 'none'}. ${stage.solved ? `Solving ${stage.solved}.` : 'The starting equations.'}`}
            >
              <Diagram r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="→" label="Start state" />
              <LegendItem color={c.accent} mark="◎" label="Accepting state" />
              <LegendItem color={c.accent} mark="●" label="Already solved" />
              <LegendItem color={c.danger} mark="◌" label="Being solved now" />
            </Row>
            <StepControls s={s} note={note} />
            <T variant="smallStrong">{stage.solved === null ? 'The equations' : `The equations after solving ${stage.solved}`}</T>
            <Stack gap={space.xs}>
              {stage.equations.map((eq) => (
                <T key={eq.state} variant="mono" testID="ar-eq">
                  {showArdenEq(eq)}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{"Arden's theorem: if P does not contain ε, the equation R = Q + RP has exactly one solution, R = QP*. Each state's equation collects the arrows into it: q = Σ p·a, with ε added for the start state."}</T>
            <T variant="small">{'Solve a state with Arden’s rule when it appears on its own right-hand side, then substitute it everywhere else. The expression for a state describes the strings that lead from the start to it; the answer is the sum over the accepting states.'}</T>
            <T variant="caption" tone="faint">
              {'Different solving orders give different-looking but equivalent expressions; this lab solves the states in the order they first appear and only uses safe simplifications (∅, ε, r + r = r), so a shorter form may exist. ε-moves must be removed first.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="arden" />
      </Stack>
    </Screen>
  );
}
