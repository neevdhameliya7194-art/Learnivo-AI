import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseAnneal, sig4, solveAnneal, type AnnealResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const MOVES = '17 0.5; 21 0.3; 19 0.9; 25 0.6; 16 0.2; 18 0.95';
const EXAMPLES = [
  { label: 'Warm: T = 10', start: '20', temp: '10', alpha: '0.9', moves: MOVES },
  { label: 'Cold: hill climbing', start: '20', temp: '0.5', alpha: '0.9', moves: MOVES },
  { label: 'Hot: random walk', start: '20', temp: '100', alpha: '0.95', moves: MOVES },
  { label: 'No cooling', start: '50', temp: '5', alpha: '1', moves: '52 0.7; 49 0.1; 55 0.2; 55 0.9; 47 0.4' },
];

/** Cost held after every move as a line; each proposed cost as a dot (hollow when it was rejected). */
function CostChart({ r, width }: { r: AnnealResult; width: number }) {
  const { c } = useTheme();
  const height = 210;
  const left = 34;
  const right = 14;
  const top = 18;
  const bottom = 28;
  const costs = [r.input.start, ...r.rows.flatMap((q) => [q.candidate, q.current])];
  const lo = Math.min(...costs);
  const hi = Math.max(...costs);
  const span = hi - lo || 1;
  const k = r.rows.length;
  const sx = (i: number) => left + ((width - left - right) * i) / k;
  const sy = (v: number) => top + (height - top - bottom) * (1 - (v - lo) / span);
  const held = [r.input.start, ...r.rows.map((q) => q.current)];
  return (
    <Svg width={width} height={height}>
      <Line x1={left} y1={top - 6} x2={left} y2={height - bottom} stroke={c.text} strokeOpacity={0.35} />
      <Line x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} stroke={c.text} strokeOpacity={0.35} />
      <SvgText x={left - 6} y={sy(hi) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        {sig4(hi)}
      </SvgText>
      <SvgText x={left - 6} y={sy(lo) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        {sig4(lo)}
      </SvgText>
      <Line x1={left} y1={sy(r.best)} x2={width - right} y2={sy(r.best)} stroke={c.secondary} strokeDasharray="4 4" strokeWidth={1.5} />
      <Polyline points={held.map((v, i) => `${sx(i)},${sy(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
      {held.map((v, i) => (
        <G key={`h${i}`}>
          <Circle cx={sx(i)} cy={sy(v)} r={4} fill={c.accent} />
          <SvgText x={sx(i)} y={height - bottom + 16} fontSize={11} textAnchor="middle" fill={c.text}>
            {i}
          </SvgText>
        </G>
      ))}
      {r.rows.map((q) =>
        q.accepted ? null : (
          <G key={`x${q.step}`}>
            <Line x1={sx(q.step - 1)} y1={sy(q.from)} x2={sx(q.step)} y2={sy(q.candidate)} stroke={c.danger} strokeDasharray="3 3" strokeWidth={1.5} />
            <Circle cx={sx(q.step)} cy={sy(q.candidate)} r={5} fill={c.card} stroke={c.danger} strokeWidth={2} />
          </G>
        ),
      )}
    </Svg>
  );
}

export default function AnnealLab() {
  const { c } = useTheme();
  const [start, setStart] = useState(EXAMPLES[0]!.start);
  const [temp, setTemp] = useState(EXAMPLES[0]!.temp);
  const [alpha, setAlpha] = useState(EXAMPLES[0]!.alpha);
  const [moves, setMoves] = useState(EXAMPLES[0]!.moves);
  const [width, setWidth] = useState(320);
  const parsed = parseAnneal(start, temp, alpha, moves);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AnnealResult>(() => solveAnneal(parseAnneal('20', '10', '0.9', MOVES).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAnneal(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setStart(e.start);
    setTemp(e.temp);
    setAlpha(e.alpha);
    setMoves(e.moves);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => start === e.start && temp === e.temp && alpha === e.alpha && moves === e.moves;
  const rejected = r.rows.length - r.accepted;

  return (
    <Screen title="Simulated annealing" subtitle="Why would a search ever accept a worse answer?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`sa-example-${i}`} />
              ))}
            </Row>
            <Input label="Starting cost (lower is better)" value={start} onChangeText={setStart} autoCapitalize="none" autoCorrect={false} testID="sa-start" />
            <Input label="Starting temperature T" value={temp} onChangeText={setTemp} keyboardType="decimal-pad" testID="sa-temp" />
            <Input label="Cooling factor α (T becomes αT after every move)" value={alpha} onChangeText={setAlpha} keyboardType="decimal-pad" testID="sa-alpha" />
            <Input label="Moves: new cost, then a random number from 0 to 1; a semicolon between moves (up to 10)" value={moves} onChangeText={setMoves} autoCapitalize="none" autoCorrect={false} testID="sa-moves" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sa-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Cost after every move</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chart of the cost held after each of ${r.rows.length} moves, from ${sig4(r.input.start)} to ${sig4(r.finalCost)}. ${r.accepted} accepted, ${rejected} rejected. The lowest cost held is ${sig4(r.best)}.`}
            >
              <CostChart r={r} width={Math.min(width, 420)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Cost held after each move" />
              <LegendItem color={c.danger} mark="○" label="Rejected move (dashed)" />
              <LegendItem color={c.secondary} mark="┄" label={`Lowest held: ${sig4(r.best)}`} />
            </Row>
            <T variant="caption" tone="muted">
              The numbers under the chart count the moves. Where the line climbs, a worse cost was accepted on purpose.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Move by move</T>
            {r.rows.map((q, i) => (
              <T key={i} variant="small" testID={`sa-step-${i}`}>
                {q.text}
              </T>
            ))}
            <MonoTable
              label="Every move: temperature, change in cost, acceptance probability, random number and the cost held"
              header={['Move', 'T', 'Δ', 'p', 'u', 'Take?', 'Cost']}
              rows={r.rows.map((q) => [String(q.step), sig4(q.temp), sig4(q.delta), q.p < 0.0001 ? '<0.0001' : sig4(q.p), sig4(q.u), q.accepted ? 'yes' : 'no', sig4(q.current)])}
              testID="sa-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Δ = new cost − current cost\nΔ ≤ 0: accept      Δ > 0: accept if u < e^(−Δ/T)\nT ← αT after every move'}
            </T>
            <T variant="small">{'Hill climbing only ever goes downhill, so it stops in the first dip it finds. Annealing sometimes climbs, which lets it leave a local minimum. A small rise at a high temperature is accepted often; a big rise at a low temperature almost never.'}</T>
            <T variant="small">{'As T falls the search settles: hot it wanders like a random walk, cold it behaves like hill climbing. Keep a copy of the best answer seen, because the cost held at the end need not be the lowest.'}</T>
            <T variant="caption" tone="faint">
              {'Here you type the neighbours and the random numbers so that every step can be checked by hand; a real run picks both at random and makes thousands of moves. The lab minimises a cost (for a maximum, flip the sign of Δ), cools after every single move, and makes no promise of reaching the best answer.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="anneal" />
      </Stack>
    </Screen>
  );
}
