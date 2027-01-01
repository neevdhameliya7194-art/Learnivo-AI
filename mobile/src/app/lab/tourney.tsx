import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { flipGame, parseTourney, solveTourney, TOURNEY_EXAMPLES, tourneyText, type TourneyResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Players on a circle; every arrow runs from the winner to the loser. */
function Games({ r, line, width }: { r: TourneyResult; line: string[]; width: number }) {
  const { c } = useTheme();
  const { players, beats } = r.input;
  const w = Math.min(Math.max(width, 260), 340);
  const [mid, R, dot] = [w / 2, w / 2 - 24, 17];
  const at = (i: number) => {
    const t = (2 * Math.PI * i) / players.length - Math.PI / 2;
    return [mid + R * Math.cos(t), mid + R * Math.sin(t)] as const;
  };
  const arrow = (i: number, j: number, on: boolean) => {
    const [[x1, y1], [x2, y2]] = [at(i), at(j)];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
    const [ex, ey] = [x2 - ux * (dot + 2), y2 - uy * (dot + 2)];
    const col = on ? c.accent : c.textMuted;
    const s = on ? 11 : 8;
    return (
      <G key={`${i}-${j}`}>
        <Line x1={x1 + ux * dot} y1={y1 + uy * dot} x2={ex - ux * s} y2={ey - uy * s} stroke={col} strokeWidth={on ? 3.4 : 1.2} />
        <Path d={`M${ex},${ey} L${ex - ux * s - uy * s * 0.5},${ey - uy * s + ux * s * 0.5} L${ex - ux * s + uy * s * 0.5},${ey - uy * s - ux * s * 0.5} z`} fill={col} />
      </G>
    );
  };
  const inLine = (i: number, j: number) => {
    const k = line.indexOf(players[i]!);
    return k >= 0 && line[k + 1] === players[j];
  };
  const pairs = players.flatMap((_, i) => players.map((__, j) => [i, j] as const)).filter(([i, j]) => beats[i]![j]);
  return (
    <Svg width={w} height={w}>
      <G>
        {pairs.filter(([i, j]) => !inLine(i, j)).map(([i, j]) => arrow(i, j, false))}
        {pairs.filter(([i, j]) => inLine(i, j)).map(([i, j]) => arrow(i, j, true))}
        {players.map((p, i) => {
          const [x, y] = at(i);
          const king = r.kings.includes(p);
          return (
            <G key={p}>
              <Circle cx={x} cy={y} r={dot} fill={c.card} stroke={king ? c.warning : c.textMuted} strokeWidth={king ? 4 : 1.5} />
              <SvgText x={x} y={y + 5} fontSize={15} fontWeight="700" textAnchor="middle" fill={c.text}>
                {p}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = TOURNEY_EXAMPLES[0]!.games;

export default function TourneyLab() {
  const { c } = useTheme();
  const [games, setGames] = useState(START);
  const [width, setWidth] = useState(320);
  const parsed = parseTourney(games);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TourneyResult>(() => solveTourney(parseTourney(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTourney(parsed.values));
  const r = last;
  const { players, beats } = r.input;
  const n = players.length;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const total = (n * (n - 1) * (n - 2)) / 6;
  const pairs = r.scores.reduce((t, x) => t + (x * (x - 1)) / 2, 0);

  return (
    <Screen title="Round-robin tournaments: rankings and kings" subtitle="Everyone plays everyone once. Can you always line the players up so that each one beat the next?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TOURNEY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={games === e.games} onPress={() => setGames(e.games)} testID={`rr-example-${i}`} />
              ))}
            </Row>
            <Input label="Every game, winner first (3 to 7 players)" value={games} onChangeText={setGames} multiline autoCapitalize="characters" autoCorrect={false} testID="rr-games" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="small">Tap a game to turn its result round:</T>
            <Row wrap gap={space.xs}>
              {players.flatMap((p, i) =>
                players.slice(i + 1).map((q, k) => {
                  const j = i + 1 + k;
                  const text = beats[i]![j] ? `${p} beat ${q}` : `${q} beat ${p}`;
                  return <Chip key={p + q} label={text} onPress={() => setGames(tourneyText(flipGame(r.input, i, j)))} testID={`rr-flip-${p}${q}`} />;
                }),
              )}
            </Row>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Arrows from winner to loser: ${tourneyText(r.input)}. The line so far: ${step.path.join(', ')}.`} style={{ alignItems: 'center' }}>
              <Games r={r} line={step.path} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="→" label="winner to loser" />
              <LegendItem color={c.accent} mark="→" label="the line so far (thick)" />
              <LegendItem color={c.warning} mark="○" label="king (thick ring)" />
            </Row>
            <T variant="smallStrong" testID="rr-line">{`Line: ${step.path.join(' → ')}`}</T>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Wins and kings</T>
            <MonoTable label="Wins of each player" header={['Player', 'Wins', 'Beat', 'King']} rows={players.map((p, i) => [p, String(r.scores[i]), players.filter((_, j) => beats[i]![j]).join(' ') || '—', r.kings.includes(p) ? 'yes' : 'no'])} testID="rr-table" />
            <T variant="small">{'A king reaches every other player in one or two steps: they beat them, or beat someone who did.'}</T>
            <T variant="small" testID="rr-circles">
              {`Circles of three: C(${n}, 3) − Σ C(wins, 2) = ${total} − ${pairs} = ${r.triples.length}.${r.triples.length ? ` ${r.triples.slice(0, 6).map((t) => `${t.join(' beat ')} beat ${t[0]}`).join('; ')}${r.triples.length > 6 ? '; and more' : ''}.` : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A tournament is a complete graph with a direction on every edge. It always has a Hamiltonian path (Rédei’s theorem), and adding players one by one proves it: a new player goes just before the first one they beat.'}</T>
            <T variant="small">{'The ranking is the only one exactly when nobody wins in a circle. Otherwise several lines are possible, and adding the players in another order may give another one.'}</T>
            <T variant="small">{'The player with the most wins is always a king. There can be one king, or three or more, but never exactly two.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 3 to 7 players, no draws, every pair plays once. The line is one valid ranking, not a fair league table.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tourney" />
      </Stack>
    </Screen>
  );
}
