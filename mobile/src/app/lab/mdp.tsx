import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { MDP_ARROW, MDP_MOVES, mdpQ, parseMdp, sig4, solveMdp, type MdpMove, type MdpResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; grid: string; gamma: string; step: string; noise: string }[] = [
  { label: 'Classic 4 × 3', grid: '. . . +1 / . # . −1 / S . . .', gamma: '1', step: '-0.04', noise: '0.2' },
  { label: 'No noise, γ = 0.9', grid: '. . . 10 / . # . −10 / S . . .', gamma: '0.9', step: '0', noise: '0' },
  { label: 'Cliff edge', grid: '. . . . . / S −10 −10 −10 5', gamma: '0.95', step: '-0.2', noise: '0.1' },
];

/** Greedy moves for one sweep's values. */
function greedy(r: MdpResult, values: (number | null)[][]): (MdpMove | null)[][] {
  return r.input.grid.map((row, i) =>
    row.map((c, j) => {
      if (c.kind !== 'empty') return null;
      let best: MdpMove = 'up';
      let bq = -Infinity;
      for (const m of MDP_MOVES) {
        const q = mdpQ(r.input, values, i, j, m);
        if (q > bq + 1e-9) {
          bq = q;
          best = m;
        }
      }
      return best;
    }),
  );
}

function Grid({ r, sweep, width }: { r: MdpResult; sweep: number; width: number }) {
  const { c } = useTheme();
  const { grid, start } = r.input;
  const H = grid.length;
  const W = grid[0]!.length;
  const cell = Math.min(76, Math.floor((Math.min(width, 460) - 2) / W));
  const values = r.sweeps[sweep]!.values;
  const moves = greedy(r, values);
  const onPath = new Set(sweep === r.sweeps.length - 1 ? r.path.map((p) => p.join(',')) : []);
  return (
    <Svg width={cell * W + 2} height={cell * H + 2}>
      {grid.map((row, i) =>
        row.map((k, j) => {
          const x = 1 + j * cell;
          const y = 1 + i * cell;
          const v = values[i]![j];
          const isStart = i === start[0] && j === start[1];
          const tint = k.kind === 'wall' ? c.text : k.kind === 'exit' ? (k.reward >= 0 ? c.accent : c.danger) : null;
          return (
            <G key={`${i}-${j}`}>
              {tint ? <Rect x={x} y={y} width={cell} height={cell} fill={tint} fillOpacity={k.kind === 'wall' ? 0.45 : 0.18} /> : null}
              <Rect
                x={x}
                y={y}
                width={cell}
                height={cell}
                fill="none"
                stroke={onPath.has(`${i},${j}`) ? c.secondary : c.text}
                strokeOpacity={onPath.has(`${i},${j}`) ? 1 : 0.3}
                strokeWidth={onPath.has(`${i},${j}`) ? 2.5 : 1}
              />
              {isStart ? (
                <SvgText x={x + 4} y={y + 12} fontSize={10} fontWeight="700" fill={c.text}>
                  S
                </SvgText>
              ) : null}
              {v !== null ? (
                <SvgText x={x + cell / 2} y={y + cell / 2 + (k.kind === 'exit' ? 4 : 0)} fontSize={cell < 50 ? 9 : 11} fontWeight={k.kind === 'exit' ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {k.kind === 'exit' ? sig4(v) : v.toFixed(Math.abs(v) >= 100 ? 0 : 2).replace('-', '−')}
                </SvgText>
              ) : null}
              {moves[i]![j] ? (
                <SvgText x={x + cell / 2} y={y + cell / 2 + (cell < 50 ? 14 : 20)} fontSize={cell < 50 ? 12 : 16} fontWeight="700" textAnchor="middle" fill={c.secondary}>
                  {MDP_ARROW[moves[i]![j]!]}
                </SvgText>
              ) : null}
            </G>
          );
        }),
      )}
    </Svg>
  );
}

export default function MdpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [grid, setGrid] = useState(e0.grid);
  const [gamma, setGamma] = useState(e0.gamma);
  const [step, setStep] = useState(e0.step);
  const [noise, setNoise] = useState(e0.noise);
  const [width, setWidth] = useState(320);
  const parsed = parseMdp(grid, gamma, step, noise);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MdpResult>(() => solveMdp(parseMdp(e0.grid, e0.gamma, e0.step, e0.noise).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMdp(parsed.values));
  const r = last;
  const s = useStepper(r.sweeps.length, JSON.stringify(r.input));
  const sw = r.sweeps[s.index]!;
  const final = s.index === r.sweeps.length - 1;

  return (
    <Screen title="Value iteration: grid world" subtitle="A Markov decision process solved sweep by sweep: the value of every cell and the best move from it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={grid === e.grid && gamma === e.gamma && step === e.step && noise === e.noise}
                  onPress={() => {
                    setGrid(e.grid);
                    setGamma(e.gamma);
                    setStep(e.step);
                    setNoise(e.noise);
                  }}
                  testID={`mdp-example-${i}`}
                />
              ))}
            </Row>
            <Input label='Grid, top row first, rows split by "/" (. empty, # wall, S start, a number is an exit)' value={grid} onChangeText={setGrid} autoCapitalize="characters" testID="mdp-grid" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="Discount γ" value={gamma} onChangeText={setGamma} keyboardType="numbers-and-punctuation" testID="mdp-gamma" />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="Step reward" value={step} onChangeText={setStep} keyboardType="numbers-and-punctuation" testID="mdp-step" />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="Noise (slip chance)" value={noise} onChangeText={setNoise} keyboardType="numbers-and-punctuation" testID="mdp-noise" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mdp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mdp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Values after each sweep</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Grid after sweep ${sw.sweep}. ${sw.values.map((row, i) => `Row ${i + 1}: ${row.map((v) => (v === null ? 'wall' : v.toFixed(2))).join(', ')}`).join('. ')}.`}
            >
              <Grid r={r} sweep={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Good exit" />
              <LegendItem color={c.danger} mark="■" label="Bad exit" />
              <LegendItem color={c.text} mark="■" label="Wall" />
              <LegendItem color={c.secondary} mark="→" label="Best move now" />
              <LegendItem color={c.secondary} mark="□" label="Route from S (last sweep)" />
            </Row>
            <StepControls
              s={s}
              note={
                sw.sweep === 0
                  ? 'Sweep 0: exits hold their rewards and every other cell starts at 0.'
                  : `Sweep ${sw.sweep}: every ordinary cell becomes step + γ × (best expected next value). Largest change ${sig4(sw.change)}${final && r.settled ? ', below 0.0001, so the values have settled.' : '.'}`
              }
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The Bellman update V(s) = R + γ·max over actions of Σ P(s′|s,a)·V(s′) is applied to all cells at once; with γ < 1 the values always settle, and the best move is the one that achieves the max.'}</T>
            <T variant="small">{'A small negative step reward pushes the agent to finish quickly; noise makes it keep away from bad exits even if the route gets longer.'}</T>
            <T variant="caption" tone="faint">
              {'Noise p: the intended move with probability 1 − p, a slip to each side with p/2; bumping into a wall or the edge stays put. Values shown to 2 decimals; settling means the largest change in a sweep is below 0.0001. The route follows the arrows and ignores slips. Learning without a known model (Q-learning) is not covered here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mdp" />
      </Stack>
    </Screen>
  );
}
