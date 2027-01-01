import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { VCOVER_EXAMPLES, parseVcover, solveVcover, vcoverMissed, type VcoverResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The graph on a circle. Vertices in the set are filled and ringed; edges they miss are dashed. */
function Graph({ r, set, focus }: { r: VcoverResult; set: number[]; focus?: number | null }) {
  const { c } = useTheme();
  const { names, edges } = r.input;
  const at = (i: number) => {
    const a = (2 * Math.PI * i) / names.length - Math.PI / 2;
    return [150 + 104 * Math.cos(a), 125 + 104 * Math.sin(a)] as const;
  };
  return (
    <Svg width={300} height={250}>
      <G>
        {edges.map(([a, b], i) => {
          const [[x1, y1], [x2, y2]] = [at(a), at(b)];
          const covered = set.includes(a) || set.includes(b);
          return <Line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={covered ? c.accent : c.warning} strokeWidth={i === focus ? 5 : 2.2} strokeDasharray={covered ? undefined : '6 4'} />;
        })}
        {names.map((name, i) => {
          const [x, y] = at(i);
          const inside = set.includes(i);
          return (
            <G key={name}>
              <Circle cx={x} cy={y} r={16} fill={inside ? c.accent : c.card} stroke={inside ? c.accent : c.textMuted} strokeWidth={2} />
              <SvgText x={x} y={y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={inside ? c.accentText : c.text}>
                {name}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = VCOVER_EXAMPLES[0]!.edges;

export default function VertexCoverLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const parsed = parseVcover(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VcoverResult>(() => solveVcover(parseVcover(START).values!));
  const [mine, setMine] = useState<number[]>([]);
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveVcover(parsed.values));
    setMine([]);
  }
  const r = last;
  const { names } = r.input;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const list = (v: number[]) => v.map((i) => names[i]).join(', ') || 'none';
  const missed = vcoverMissed(r.input, mine);
  const edges = (k: number) => `${k} ${k === 1 ? 'edge' : 'edges'}`;
  const verdict = missed.length ? `${mine.length} chosen. ${edges(missed.length)} not covered: ${missed.map(([a, b]) => `${names[a]}-${names[b]}`).join(', ')}.` : mine.length === r.best.length ? `${mine.length} chosen, and every edge is covered. No cover is smaller.` : `${mine.length} chosen, and every edge is covered. ${r.best.length} would be enough.`;

  return (
    <Screen title="Vertex cover" subtitle="The fewest vertices that touch every edge. The others are never joined." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {VCOVER_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.edges} onPress={() => setText(e.edges)} testID={`vco-example-${i}`} />
              ))}
            </Row>
            <Input label="Edges (up to 10 vertices)" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="vco-edges" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vco-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Try it yourself</T>
            <T variant="small">Choose as few vertices as you can, so that every edge has at least one end chosen.</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Graph with your vertices: ${list(mine)}.`} style={{ alignItems: 'center' }}>
              <Graph r={r} set={mine} />
            </View>
            <Row wrap gap={space.xs}>
              {names.map((name, i) => (
                <Chip key={name} label={name} selected={mine.includes(i)} onPress={() => setMine(mine.includes(i) ? mine.filter((v) => v !== i) : [...mine, i].sort((a, b) => a - b))} testID={`vco-pick-${name}`} />
              ))}
            </Row>
            <T variant="small" testID="vco-mine" accessibilityLiveRegion="polite">
              {verdict}
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="chosen, and edges it covers" />
              <LegendItem color={c.warning} mark="¦" label="edge not covered" />
            </Row>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vco-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Graph with a smallest cover: ${list(r.best)}.`} style={{ alignItems: 'center' }}>
              <Graph r={r} set={r.best} />
            </View>
            <T variant="small" testID="vco-ways">{r.ways === 1 ? 'It is the only cover of this size.' : `${r.ways} different covers have this size. This is the first in the alphabet.`}</T>
            <T variant="small" testID="vco-matching">
              {`A largest matching has ${edges(r.matching)} with no shared end, and each needs its own vertex, so no cover has fewer than ${r.matching}. ${r.bipartite ? 'This graph is bipartite, so the two numbers are equal (König’s theorem).' : r.matching === r.best.length ? 'This graph is not bipartite, yet the two numbers are equal here.' : 'This graph is not bipartite, so the cover can be larger, as it is here.'}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">A quick method</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Quick method after ${s.index} edges: ${list(step.cover)}.`} style={{ alignItems: 'center' }}>
              <Graph r={r} set={step.cover} focus={step.edge} />
            </View>
            <StepControls s={s} note={step.note} />
            <T variant="small" testID="vco-quick">{`It ends with ${r.quick.length} vertices. The best is ${r.best.length}, and this method never takes more than twice the best.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A set is a vertex cover exactly when the vertices outside it are independent: an edge between two of them would not be covered. So smallest cover + largest independent set = number of vertices.'}</T>
            <T variant="small">{'The quick method takes both ends of some edges that share no end. Every cover needs at least one end of each, so it takes at most twice the best.'}</T>
            <T variant="small">{'Example: put as few cameras as possible at crossings so that every street is watched.'}</T>
            <T variant="caption" tone="faint">
              {'The exact answer here comes from trying every set, up to 1024 of them. The problem is NP-hard: no method is known that is always exact and always fast on large graphs. No weights on vertices.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vcover" />
      </Stack>
    </Screen>
  );
}
