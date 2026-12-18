import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parsePathVector, showPath, solvePathVector, type PathVecResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Origin cut off', links: 'O A\nA B\nA C\nB C\nB D\nC D', origin: 'O', change: 'O A fail' },
  { label: 'Ring detour', links: 'O A\nO B\nA C\nB D\nC E\nD E', origin: 'O', change: 'O A fail' },
  { label: 'Triangle', links: 'D A\nA B\nA C\nB C', origin: 'D', change: 'D A fail' },
  { label: 'New link (good news)', links: 'A B\nB C\nC D\nD E', origin: 'A', change: 'A E add' },
];

/** ASes on a circle, links, and each AS's next hop towards the origin in the chosen round. */
function Network({ r, at, width }: { r: PathVecResult; at: number; width: number }) {
  const { c } = useTheme();
  const height = 260;
  const cx = width / 2;
  const cy = height / 2;
  const rad = Math.min(width / 2 - 46, height / 2 - 40);
  const n = r.nodes.length;
  const pos = r.nodes.map((_, i) => ({ x: cx + rad * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / n), y: cy + rad * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / n) }));
  const round = r.rounds[at]!;
  const { change } = r.input;
  const isChanged = (a: string, b: string) => (a === change.a && b === change.b) || (a === change.b && b === change.a);
  const all = change.kind === 'add' ? [...r.input.links, { a: change.a, b: change.b }] : r.input.links;
  const o = r.nodes.indexOf(r.input.origin);
  const R = 17;
  return (
    <Svg width={width} height={height}>
      <G>
        {all.map((l) => {
          const a = pos[r.nodes.indexOf(l.a)]!;
          const b = pos[r.nodes.indexOf(l.b)]!;
          const changed = isChanged(l.a, l.b);
          // Before the change takes effect a new link is drawn faint; a failing link is dashed from round 1.
          const live = !changed || (change.kind === 'add' ? at > 0 : at === 0);
          return (
            <Line
              key={`${l.a}-${l.b}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={changed ? c.danger : c.border}
              strokeWidth={changed ? 2.5 : 2}
              strokeDasharray={live ? undefined : '6 5'}
            />
          );
        })}
        {round.paths.map((p, u) => {
          if (!p || u === o) return null;
          const a = pos[u]!;
          const b = pos[p[1]!]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          // Offset sideways so the arrows of a two-AS loop do not overlap.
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
          const origin = i === o;
          const changed = round.changed.includes(i);
          const path = round.paths[i];
          return (
            <G key={name}>
              <Circle cx={p.x} cy={p.y} r={R} fill={c.card} />
              <Circle cx={p.x} cy={p.y} r={R} fill={origin ? c.accent : c.secondary} fillOpacity={origin ? 0.3 : 0.18} stroke={changed ? c.danger : origin ? c.accent : c.secondary} strokeWidth={changed ? 3 : 2} />
              <SvgText x={p.x} y={p.y + 5} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
                {name}
              </SvgText>
              <SvgText x={p.x} y={p.y + (p.y > cy ? R + 15 : -R - 6)} fontSize={11} fill={c.text} textAnchor="middle">
                {origin ? 'origin' : path ? path.slice(1).map((k) => r.nodes[k]).join(' ') : 'no route'}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

function pathTable(r: PathVecResult): { header: string[]; rows: string[][] } {
  const o = r.nodes.indexOf(r.input.origin);
  const others = r.nodes.map((_, i) => i).filter((i) => i !== o);
  return {
    header: ['Round', ...others.map((i) => r.nodes[i]!)],
    rows: r.rounds.map((x) => [String(x.round), ...others.map((i) => (x.paths[i] ? showPath(r.nodes, x.paths[i]!) : '—'))]),
  };
}

export default function PathVectorLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [links, setLinks] = useState(e0.links);
  const [origin, setOrigin] = useState(e0.origin);
  const [change, setChange] = useState(e0.change);
  const [width, setWidth] = useState(320);
  const parsed = parsePathVector({ links, origin, change });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PathVecResult>(() => solvePathVector(parsePathVector(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePathVector(parsed.values));
  const r = last;
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const table = pathTable(r);
  const plural = (k: number) => `${k} round${k === 1 ? '' : 's'}`;
  const round = r.rounds[s.index]!;

  return (
    <Screen title="Path-vector routing" subtitle="BGP-style routing: each AS advertises its whole AS path, rejects paths that already contain itself, and after a link fails explores longer paths before it settles." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={links === e.links && origin === e.origin && change === e.change}
                  onPress={() => {
                    setLinks(e.links);
                    setOrigin(e.origin);
                    setChange(e.change);
                  }}
                  testID={`pv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Links between ASes, one per line" value={links} onChangeText={setLinks} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 90, fontFamily: 'monospace' }} testID="pv-links" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Origin AS (announces the prefix)" value={origin} onChangeText={setOrigin} autoCapitalize="characters" autoCorrect={false} testID="pv-origin" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Change: two ASes, then fail or add" value={change} onChangeText={setChange} autoCapitalize="none" autoCorrect={false} testID="pv-change" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="pv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pv-compare">{`From scratch the paths settled in ${plural(r.initialRounds)}. Hop-count distance vector (RIP, infinity 16) needs ${plural(r.dvRounds)} for the same change.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Round by round</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Network of ${r.nodes.length} ASes. ${round.note} Paths: ${r.nodes.map((n, i) => `${n}: ${showPath(r.nodes, round.paths[i]!)}`).join('; ')}.`}
            >
              <Network r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="Next hop on the AS path" />
              <LegendItem color={c.danger} mark="→" label="Next hop in a forwarding loop" />
              <LegendItem color={c.danger} mark="◯" label="Path changed this round, or the changed link" />
            </Row>
            <T variant="small">{'The text by each AS is the rest of its AS path to the origin.'}</T>
            <StepControls s={s} note={round.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">AS paths</T>
            <T variant="small">{`Each entry is that AS’s path to ${r.input.origin}; — means no route. Round 0 is just before the change takes effect.`}</T>
            <MonoTable label="AS path of every AS in every round" header={table.header} rows={table.rows} testID="pv-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'An AS path lists every AS a route passes through. An AS that finds its own number in an advertised path drops it, so a path vector protocol never counts to infinity.'}</T>
            <T variant="small">{'After a failure, ASes may still pick up old paths that run through the failed link and try them one after another (path exploration) before the withdrawal reaches them. Each round the surviving stale paths grow one hop longer, so in these rounds it ends within about as many rounds as there are ASes.'}</T>
            <T variant="small">{'Good news (a new or shorter path) spreads one hop per round, in both path vector and distance vector.'}</T>
            <T variant="caption" tone="faint">
              {'Synchronous rounds for one prefix with shortest-AS-path choice only. Real BGP picks routes by policy first (local preference, customer before peer before provider), uses MRAI timers that slow updates, and can oscillate when policies conflict.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pathvec" />
      </Stack>
    </Screen>
  );
}
