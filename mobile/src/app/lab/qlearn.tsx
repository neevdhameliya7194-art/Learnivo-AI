import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { MDP_ARROW, MDP_MOVES, parseQLearn, qLearnBest, sig4, solveQLearn, type QLearnResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const CLASSIC = '. . . +1\n. # . −1\nS . . .';
const EXAMPLES: { label: string; grid: string; gamma: string; step: string; alpha: string; epsilon: string; episodes: string; seed: string }[] = [
  { label: 'Classic 4 × 3', grid: CLASSIC, gamma: '0.9', step: '−0.04', alpha: '0.5', epsilon: '0.2', episodes: '100', seed: '1' },
  { label: 'Cliff walk', grid: '. . . . .\nS −10 −10 −10 +10', gamma: '0.95', step: '−1', alpha: '0.5', epsilon: '0.1', episodes: '200', seed: '3' },
  { label: 'Only 5 episodes', grid: CLASSIC, gamma: '0.9', step: '−0.04', alpha: '0.5', epsilon: '0.2', episodes: '5', seed: '1' },
  { label: 'No exploring (ε = 0)', grid: '. . . +1\n. # . .\nS . . +0.5', gamma: '0.9', step: '−0.04', alpha: '0.5', epsilon: '0', episodes: '50', seed: '1' },
];

/** The grid after one episode: the greedy arrow and max Q in each cell, and that episode's path. */
function Grid({ r, at, width }: { r: QLearnResult; at: number; width: number }) {
  const { c } = useTheme();
  const { grid, start } = r.input;
  const H = grid.length;
  const W = grid[0]!.length;
  const cell = Math.min(72, Math.floor((Math.min(width, 420) - 2) / W));
  const ep = r.episodes[at]!;
  const pts = ep.path.map(([i, j]) => `${1 + (j + 0.5) * cell},${1 + (i + 0.5) * cell}`).join(' ');
  return (
    <Svg width={cell * W + 2} height={cell * H + 2}>
      <G>
        {grid.map((row, i) =>
          row.map((k, j) => {
            const x = 1 + j * cell;
            const y = 1 + i * cell;
            const qs = ep.q[i]![j]!;
            const tint = k.kind === 'wall' ? c.text : k.kind === 'exit' ? (k.reward >= 0 ? c.accent : c.danger) : null;
            return (
              <G key={`${i}-${j}`}>
                {tint ? <Rect x={x} y={y} width={cell} height={cell} fill={tint} fillOpacity={k.kind === 'wall' ? 0.45 : 0.18} /> : null}
                <Rect x={x} y={y} width={cell} height={cell} fill="none" stroke={c.text} strokeOpacity={0.3} strokeWidth={1} />
                {i === start[0] && j === start[1] ? (
                  <SvgText x={x + 4} y={y + 12} fontSize={10} fontWeight="700" fill={c.text}>
                    S
                  </SvgText>
                ) : null}
                {k.kind === 'exit' ? (
                  <SvgText x={x + cell / 2} y={y + cell / 2 + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {`${k.reward > 0 ? '+' : ''}${sig4(k.reward)}`}
                  </SvgText>
                ) : null}
                {k.kind === 'empty' ? (
                  <G>
                    <SvgText x={x + cell / 2} y={y + cell / 2 - 2} fontSize={cell < 50 ? 12 : 15} textAnchor="middle" fill={c.text}>
                      {qs.every((v) => v === 0) ? '·' : MDP_ARROW[MDP_MOVES[qLearnBest(qs)]!]}
                    </SvgText>
                    <SvgText x={x + cell / 2} y={y + cell / 2 + 13} fontSize={cell < 50 ? 8 : 10} textAnchor="middle" fill={c.text}>
                      {Math.max(...qs).toFixed(2).replace('-', '−')}
                    </SvgText>
                  </G>
                ) : null}
              </G>
            );
          }),
        )}
        <Polyline points={pts} fill="none" stroke={c.secondary} strokeWidth={2.5} strokeOpacity={0.8} strokeDasharray="5 3" />
        <Circle cx={1 + (ep.path.at(-1)![1] + 0.5) * cell} cy={1 + (ep.path.at(-1)![0] + 0.5) * cell} r={5} fill={c.secondary} />
      </G>
    </Svg>
  );
}

/** Moves taken in each episode: falls as the agent learns. */
function Curve({ r, at, width }: { r: QLearnResult; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 120;
  const left = 30;
  const n = r.episodes.length;
  const max = Math.max(...r.episodes.map((e) => e.moves.length), 1);
  const x = (k: number) => left + ((w - left - 6) * (n === 1 ? 0.5 : k / (n - 1)));
  const y = (v: number) => 8 + (h - 24) * (1 - v / max);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={y(0)} x2={w - 6} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={8} x2={left} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={left - 4} y={12} fontSize={9} fill={c.text} textAnchor="end">
          {String(max)}
        </SvgText>
        <SvgText x={left - 4} y={y(0)} fontSize={9} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <Polyline points={r.episodes.map((e, k) => `${x(k)},${y(e.moves.length)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={1.5} />
        <Circle cx={x(at)} cy={y(r.episodes[at]!.moves.length)} r={4} fill={c.secondary} />
        <SvgText x={left} y={h - 2} fontSize={9} fill={c.text}>
          episode 1
        </SvgText>
        <SvgText x={w - 6} y={h - 2} fontSize={9} fill={c.text} textAnchor="end">
          {`episode ${n}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function QLearnLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [grid, setGrid] = useState(e0.grid);
  const [gamma, setGamma] = useState(e0.gamma);
  const [step, setStep] = useState(e0.step);
  const [alpha, setAlpha] = useState(e0.alpha);
  const [epsilon, setEpsilon] = useState(e0.epsilon);
  const [episodes, setEpisodes] = useState(e0.episodes);
  const [seed, setSeed] = useState(e0.seed);
  const [width, setWidth] = useState(320);
  const parsed = parseQLearn(grid, gamma, step, alpha, epsilon, episodes, seed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QLearnResult>(() => solveQLearn(parseQLearn(e0.grid, e0.gamma, e0.step, e0.alpha, e0.epsilon, e0.episodes, e0.seed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveQLearn(parsed.values));
  const r = last;
  const s = useStepper(r.episodes.length, JSON.stringify(r.input));
  const ep = r.episodes[s.index]!;
  const ended = ep.endReward === null ? `was cut off after ${ep.moves.length} moves` : `reached the ${ep.endReward > 0 ? '+' : ''}${sig4(ep.endReward)} exit in ${ep.moves.length} move${ep.moves.length === 1 ? '' : 's'}`;
  const note = `Episode ${ep.n}: the agent ${ended} (${ep.explored} random), collecting ${sig4(ep.total)} in all. First update: ${ep.firstUpdate}`;
  const startQ = ep.q[r.input.start[0]]![r.input.start[1]]!;

  return (
    <Screen title="Q-learning" subtitle="Model-free reinforcement learning on a grid: the agent learns a value for every move in every cell from its own trial and error, with no map of the world." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={grid === e.grid && gamma === e.gamma && step === e.step && alpha === e.alpha && epsilon === e.epsilon && episodes === e.episodes && seed === e.seed}
                  onPress={() => {
                    setGrid(e.grid);
                    setGamma(e.gamma);
                    setStep(e.step);
                    setAlpha(e.alpha);
                    setEpsilon(e.epsilon);
                    setEpisodes(e.episodes);
                    setSeed(e.seed);
                  }}
                  testID={`ql-example-${n}`}
                />
              ))}
            </Row>
            <Input label="Grid: . empty, # wall, S start, a number is an exit with that reward" value={grid} onChangeText={setGrid} multiline autoCorrect={false} autoCapitalize="characters" testID="ql-grid" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Discount γ" value={gamma} onChangeText={setGamma} keyboardType="decimal-pad" testID="ql-gamma" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Step reward" value={step} onChangeText={setStep} keyboardType="numbers-and-punctuation" testID="ql-step" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Learning rate α" value={alpha} onChangeText={setAlpha} keyboardType="decimal-pad" testID="ql-alpha" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Exploration ε" value={epsilon} onChangeText={setEpsilon} keyboardType="decimal-pad" testID="ql-epsilon" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Episodes (1 to 500)" value={episodes} onChangeText={setEpisodes} keyboardType="number-pad" testID="ql-episodes" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Seed" value={seed} onChangeText={setSeed} keyboardType="number-pad" testID="ql-seed" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ql-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ql-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What the agent knows after each episode</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Grid after episode ${ep.n}: each open cell shows its best move and largest Q value. This episode's path visits ${ep.path.length} cells.`}
            >
              <Grid r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="┄" label="This episode’s path" />
              <LegendItem color={c.accent} mark="+" label="Good exit" />
              <LegendItem color={c.danger} mark="−" label="Bad exit" />
            </Row>
            <StepControls s={s} note={note} />
            <MonoTable
              label="Q values of the start cell after this episode"
              header={MDP_MOVES.map((m) => `${MDP_ARROW[m]} ${m}`)}
              rows={[startQ.map((v) => sig4(v))]}
              testID="ql-startq"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Moves per episode</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Moves per episode: first ${r.episodes[0]!.moves.length}, last ${r.episodes.at(-1)!.moves.length}.`}>
              <Curve r={r} at={s.index} width={width} />
            </View>
            <T variant="small" testID="ql-compare">
              {`Value iteration (which knows the map) gives the optimal start value ${sig4(r.optimal[r.input.start[0]]![r.input.start[1]]!)}; Q-learning's best start value is now ${sig4(Math.max(...r.q[r.input.start[0]]![r.input.start[1]]!))}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Q(s, a) ← Q(s, a) + α [r + γ · max over a′ of Q(s′, a′) − Q(s, a)]. The bracket is the temporal-difference error.'}</T>
            <T variant="small">{'Q-learning is off-policy: it learns the value of acting greedily even while it explores. SARSA would use the move it actually takes next instead of the max.'}</T>
            <T variant="small">{'ε-greedy balances exploring and exploiting. With ε = 0 the agent can lock onto the first exit it finds and never discover a better one.'}</T>
            <T variant="small">{'It needs no model of the world, unlike value iteration, but many more experiences. With every move tried often enough and a suitable α, Q converges to the optimal values.'}</T>
            <T variant="caption" tone="faint">
              {'Moves are deterministic (no slip), Q starts at 0, ties go up, right, down, left, and an episode is cut off after 200 moves. ε and α stay fixed; real training usually lowers both over time. Random draws use a seeded generator so a run can be repeated.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="qlearn" />
      </Stack>
    </Screen>
  );
}
