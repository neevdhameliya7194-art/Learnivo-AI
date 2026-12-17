import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseCountInf, showCountInf, solveCountInf, type CountInfMethod, type CountInfResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Cost rises 4 → 60', links: 'A B 4\nB C 1\nA C 50', change: 'A B 60', dest: 'A', infinity: '100', method: 'plain' as CountInfMethod },
  { label: 'Chain, link fails', links: 'A B 1\nB C 1', change: 'A B fail', dest: 'A', infinity: '16', method: 'plain' as CountInfMethod },
  { label: 'Loop of three (poisoned)', links: 'D A 1\nA B 1\nA C 1\nB C 1', change: 'D A fail', dest: 'D', infinity: '16', method: 'poison' as CountInfMethod },
  { label: 'Square, detour', links: 'A B 1\nB C 1\nC D 1\nA D 5', change: 'A B fail', dest: 'A', infinity: '16', method: 'plain' as CountInfMethod },
];

/** Routers on a circle, links with costs, and each router's next hop towards the destination in the chosen round. */
function Network({ r, at, width }: { r: CountInfResult; at: number; width: number }) {
  const { c } = useTheme();
  const height = 260;
  const cx = width / 2;
  const cy = height / 2;
  const rad = Math.min(width / 2 - 46, height / 2 - 40);
  const n = r.nodes.length;
  const pos = r.nodes.map((_, i) => ({ x: cx + rad * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / n), y: cy + rad * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / n) }));
  const round = r.rounds[at]!;
  const inf = r.input.infinity;
  const { change } = r.input;
  const isChanged = (a: string, b: string) => (a === change.a && b === change.b) || (a === change.b && b === change.a);
  const R = 17;
  return (
    <Svg width={width} height={height}>
      <G>
        {r.input.links.map((l) => {
          const a = pos[r.nodes.indexOf(l.a)]!;
          const b = pos[r.nodes.indexOf(l.b)]!;
          const changed = isChanged(l.a, l.b);
          const failed = changed && change.newCost === null;
          const label = changed ? (failed ? `${l.cost} ✕` : `${l.cost}→${change.newCost}`) : String(l.cost);
          // Put the cost beside the link, away from the next-hop arrows drawn along it.
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const side = (b.y - a.y) / len < 0 ? -1 : 1;
          const mx = (a.x + b.x) / 2 - ((b.y - a.y) / len) * 14 * side;
          const my = (a.y + b.y) / 2 + ((b.x - a.x) / len) * 14 * side + 4;
          return (
            <G key={`${l.a}-${l.b}`}>
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={changed ? c.danger : c.border} strokeWidth={changed ? 2.5 : 2} strokeDasharray={failed ? '6 5' : undefined} />
              <SvgText x={mx} y={my} fontSize={12} fontWeight="bold" fill={changed ? c.danger : c.text} textAnchor="middle">
                {label}
              </SvgText>
            </G>
          );
        })}
        {round.next.map((v, u) => {
          if (v < 0) return null;
          const a = pos[u]!;
          const b = pos[v]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          // Offset sideways so the arrows of a two-router loop do not overlap.
          const ox = -uy * 5;
          const oy = ux * 5;
          const sx = a.x + ux * (R + 2) + ox;
          const sy = a.y + uy * (R + 2) + oy;
          const ex = b.x - ux * (R + 4) + ox;
          const ey = b.y - uy * (R + 4) + oy;
          const color = round.loop.includes(u) ? c.danger : c.accent;
          return (
            <G key={`n${u}`}>
              <Line x1={sx} y1={sy} x2={ex} y2={ey} stroke={color} strokeWidth={2.5} />
              <Polygon points={`${ex},${ey} ${ex - ux * 9 - uy * 5},${ey - uy * 9 + ux * 5} ${ex - ux * 9 + uy * 5},${ey - uy * 9 - ux * 5}`} fill={color} />
            </G>
          );
        })}
        {r.nodes.map((name, i) => {
          const p = pos[i]!;
          const dest = name === r.input.dest;
          const changed = round.changed.includes(i);
          return (
            <G key={name}>
              <Circle cx={p.x} cy={p.y} r={R} fill={c.card} />
              <Circle cx={p.x} cy={p.y} r={R} fill={dest ? c.accent : c.secondary} fillOpacity={dest ? 0.3 : 0.18} stroke={changed ? c.danger : dest ? c.accent : c.secondary} strokeWidth={changed ? 3 : 2} />
              <SvgText x={p.x} y={p.y + 5} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
                {name}
              </SvgText>
              <SvgText x={p.x} y={p.y + (p.y > cy ? R + 15 : -R - 6)} fontSize={12} fill={c.text} textAnchor="middle">
                {dest ? 'dest' : `d = ${showCountInf(round.dist[i]!, inf)}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

function roundTable(r: CountInfResult): { header: string[]; rows: string[][] } {
  const inf = r.input.infinity;
  const cell = (k: number, u: number) => {
    const x = r.rounds[k]!;
    if (r.nodes[u] === r.input.dest) return '0';
    return `${showCountInf(x.dist[u]!, inf)}${x.next[u]! >= 0 ? ` ${r.nodes[x.next[u]!]}` : ''}`;
  };
  const idx = r.rounds.length > 30 ? [...Array.from({ length: 20 }, (_, k) => k), -1, ...Array.from({ length: 5 }, (_, k) => r.rounds.length - 5 + k)] : r.rounds.map((_, k) => k);
  return {
    header: ['Round', ...r.nodes],
    rows: idx.map((k) => (k < 0 ? ['…', ...r.nodes.map(() => '…')] : [String(k), ...r.nodes.map((_, u) => cell(k, u))])),
  };
}

export default function CountInfLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [links, setLinks] = useState(e0.links);
  const [change, setChange] = useState(e0.change);
  const [dest, setDest] = useState(e0.dest);
  const [infinity, setInfinity] = useState(e0.infinity);
  const [method, setMethod] = useState<CountInfMethod>(e0.method);
  const [width, setWidth] = useState(320);
  const parsed = parseCountInf({ links, change, dest, infinity, method });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CountInfResult>(() => solveCountInf(parseCountInf(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCountInf(parsed.values));
  const r = last;
  const other = solveCountInf({ ...r.input, method: r.input.method === 'plain' ? 'poison' : 'plain' });
  const [plain, poison] = r.input.method === 'plain' ? [r, other] : [other, r];
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const table = roundTable(r);
  const rounds = (x: CountInfResult) => `${x.settleRounds} round${x.settleRounds === 1 ? '' : 's'}`;

  return (
    <Screen title="Count to infinity" subtitle="Distance-vector routing after a link fails or gets dearer: watch bad news travel slowly, routing loops form, and what poisoned reverse fixes and what it cannot." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={links === e.links && change === e.change && dest === e.dest && infinity === e.infinity && method === e.method}
                  onPress={() => {
                    setLinks(e.links);
                    setChange(e.change);
                    setDest(e.dest);
                    setInfinity(e.infinity);
                    setMethod(e.method);
                  }}
                  testID={`ci-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Plain distance vector" selected={method === 'plain'} onPress={() => setMethod('plain')} testID="ci-plain" />
              <Chip label="Poisoned reverse" selected={method === 'poison'} onPress={() => setMethod('poison')} testID="ci-poison" />
            </Row>
            <Input label="Links, one per line: router router cost" value={links} onChangeText={setLinks} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 90, fontFamily: 'monospace' }} testID="ci-links" />
            <Input label="Change: two routers and a new cost, or fail" value={change} onChangeText={setChange} autoCapitalize="characters" autoCorrect={false} testID="ci-change" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Destination" value={dest} onChangeText={setDest} autoCapitalize="characters" autoCorrect={false} testID="ci-dest" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Infinity (RIP: 16)" value={infinity} onChangeText={setInfinity} keyboardType="number-pad" testID="ci-inf" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ci-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="ci-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ci-compare">{`Same change: plain distance vector settles in ${rounds(plain)}, poisoned reverse in ${rounds(poison)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Round by round</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Network of ${r.nodes.length} routers. ${r.rounds[s.index]!.note} Distances: ${r.nodes.map((n, i) => `${n} ${showCountInf(r.rounds[s.index]!.dist[i]!, r.input.infinity)}`).join(', ')}.`}
            >
              <Network r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="Next hop towards the destination" />
              <LegendItem color={c.danger} mark="→" label="Next hop in a routing loop" />
              <LegendItem color={c.danger} mark="◯" label="Changed this round, or the changed link" />
            </Row>
            <StepControls s={s} note={r.rounds[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Routing tables</T>
            <T variant="small">{`Each entry is the distance to ${r.input.dest} and the next hop. Round 0 is just before the change takes effect.`}</T>
            <MonoTable label="Distance and next hop for every round" header={table.header} rows={table.rows} testID="ci-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Good news travels fast and bad news travels slowly: when a link gets cheaper, routers switch at once; when it fails, neighbours keep trusting each other’s old distances and climb a little each round.'}</T>
            <T variant="small">{'A small “infinity” (16 in RIP) limits how long counting can go on, which also limits the network to paths of 15 hops.'}</T>
            <T variant="small">{'Split horizon with poisoned reverse: tell the neighbour you route through that your distance is infinity. It removes loops between two routers, but not loops through three or more.'}</T>
            <T variant="caption" tone="faint">
              {'Synchronous rounds for one destination; real routers update at different times, use timers and triggered updates, and split horizon without poison relies on route time-outs. Here plain split horizon would give the same rounds as poisoned reverse.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="countinf" />
      </Stack>
    </Screen>
  );
}
