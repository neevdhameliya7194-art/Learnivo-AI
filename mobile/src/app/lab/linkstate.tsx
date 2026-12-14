import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseLinkState, solveLinkState, type LsResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Six routers, u to z', links: 'u-v 2, u-x 1, u-w 5, v-x 2, v-w 3, x-w 3, x-y 1, w-y 1, w-z 5, y-z 2', source: 'u' },
  { label: 'A cheaper detour', links: 'A-B 4, A-C 1, C-B 2, B-D 5, C-D 8, D-E 3', source: 'A' },
  { label: 'Equal-cost paths', links: 's-a 1, s-b 1, a-t 1, b-t 1', source: 's' },
];

/**
 * A small spring layout (Fruchterman–Reingold) started from a circle, so linked routers sit close
 * together and fewer links cross. Same input, same picture. Returns points in a unit square.
 */
function springLayout(names: readonly string[], links: readonly { a: string; b: string }[]): Map<string, [number, number]> {
  const n = names.length;
  const p = names.map((_, i): [number, number] => [0.5 + 0.4 * Math.sin((2 * Math.PI * i) / n), 0.5 - 0.4 * Math.cos((2 * Math.PI * i) / n)]);
  const idx = new Map(names.map((x, i) => [x, i]));
  const k = 0.75 / Math.sqrt(n);
  for (let it = 0; it < 300; it++) {
    const t = 0.08 * (1 - it / 300) + 0.002;
    const d = p.map((): [number, number] => [0, 0]);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = p[i]![0] - p[j]![0];
        const dy = p[i]![1] - p[j]![1];
        const dist = Math.max(0.01, Math.hypot(dx, dy));
        const f = (k * k) / dist;
        d[i]![0] += (dx / dist) * f;
        d[i]![1] += (dy / dist) * f;
        d[j]![0] -= (dx / dist) * f;
        d[j]![1] -= (dy / dist) * f;
      }
    for (const l of links) {
      const i = idx.get(l.a)!;
      const j = idx.get(l.b)!;
      const dx = p[i]![0] - p[j]![0];
      const dy = p[i]![1] - p[j]![1];
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const f = (dist * dist) / k;
      d[i]![0] -= (dx / dist) * f;
      d[i]![1] -= (dy / dist) * f;
      d[j]![0] += (dx / dist) * f;
      d[j]![1] += (dy / dist) * f;
    }
    for (let i = 0; i < n; i++) {
      const len = Math.max(1e-9, Math.hypot(d[i]![0], d[i]![1]));
      const step = Math.min(len, t);
      p[i]![0] += (d[i]![0] / len) * step;
      p[i]![1] += (d[i]![1] / len) * step;
    }
  }
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return new Map(names.map((x, i) => [x, [(p[i]![0] - x0) / Math.max(1e-9, x1 - x0), (p[i]![1] - y0) / Math.max(1e-9, y1 - y0)]]));
}

const showD = (d: number | undefined) => (d === undefined || !Number.isFinite(d) ? '∞' : String(d));

/** Routers placed by a spring layout, links with their costs, and the shortest-path tree grown so far. */
function NetworkDiagram({ r, index, width }: { r: LsResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 440));
  const h = Math.round(w * 0.78);
  const rad = 17;
  const unit = springLayout(r.routers, r.input.links);
  const padX = rad + 14;
  const padY = rad + 18;
  const pos = new Map([...unit.entries()].map(([name, [ux, uy]]) => [name, [padX + ux * (w - 2 * padX), padY + uy * (h - 2 * padY)] as const]));
  const step = r.steps[index]!;
  const src = r.input.source;
  const inTree = (a: string, b: string) => (step.nPrime.includes(b) && step.prev[b] === a) || (step.nPrime.includes(a) && step.prev[a] === b);
  return (
    <Svg width={w} height={h}>
      <G>
        {r.input.links.map((l) => {
          const [x1, y1] = pos.get(l.a)!;
          const [x2, y2] = pos.get(l.b)!;
          const tree = inTree(l.a, l.b);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          return (
            <G key={`${l.a}-${l.b}`}>
              <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={tree ? c.accent : c.border} strokeWidth={tree ? 4 : 1.5} />
              <Rect x={mx - 10} y={my - 9} width={20} height={17} rx={4} fill={c.card} fillOpacity={0.95} stroke={tree ? c.accent : c.border} strokeWidth={1} />
              <SvgText x={mx} y={my + 4} fontSize={11} fill={c.text} textAnchor="middle" fontWeight={tree ? 'bold' : 'normal'}>
                {String(l.cost)}
              </SvgText>
            </G>
          );
        })}
        {r.routers.map((name) => {
          const [x, y] = pos.get(name)!;
          const isNew = name === step.added;
          const done = step.nPrime.includes(name);
          const col = name === src ? c.success : isNew ? c.warning : done ? c.accent : c.secondary;
          const label = name === src ? 'source' : `D ${showD(step.dist[name])}`;
          const below = y < h / 2 ? -rad - 6 : rad + 13;
          return (
            <G key={name}>
              <Circle cx={x} cy={y} r={rad} fill={col} fillOpacity={done || isNew ? 0.3 : 0.1} stroke={col} strokeWidth={isNew ? 3 : 2} />
              <SvgText x={x} y={y + 5} fontSize={14} fontWeight="bold" fill={c.text} textAnchor="middle">
                {name}
              </SvgText>
              <SvgText x={x} y={y + below} fontSize={10} fill={c.text} textAnchor="middle">
                {label}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function LinkStateLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [links, setLinks] = useState(e0.links);
  const [source, setSource] = useState(e0.source);
  const [width, setWidth] = useState(320);
  const parsed = parseLinkState(links, source);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LsResult>(() => solveLinkState(parseLinkState(e0.links, e0.source).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLinkState(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const others = r.routers.filter((x) => x !== r.input.source);
  // The textbook table: a router's column goes blank once it has joined N′.
  const rows = r.steps.map((x) => [
    String(x.step),
    x.nPrime.join(''),
    ...others.map((v) => (x.nPrime.includes(v) ? '' : Number.isFinite(x.dist[v]!) ? `${x.dist[v]},${x.prev[v]}` : '∞')),
  ]);

  return (
    <Screen title="Link-state routing (Dijkstra)" subtitle="How a router turns the whole network map into its forwarding table: N′, D(v) and p(v) step by step, then the next hop for every destination." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={links === e.links && source === e.source}
                  onPress={() => {
                    setLinks(e.links);
                    setSource(e.source);
                  }}
                  testID={`ls-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Links with their costs, such as u-v 2, u-w 5 (up to 20 links, 10 routers)" value={links} onChangeText={setLinks} autoCapitalize="none" autoCorrect={false} testID="ls-links" />
            <Input label="Router that runs the algorithm (the source)" value={source} onChangeText={setSource} autoCapitalize="none" autoCorrect={false} testID="ls-source" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ls-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ls-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${step.step}: N′ = ${step.nPrime.join(', ')}. ${others.map((v) => `D(${v}) ${showD(step.dist[v])}`).join(', ')}.`}
            >
              <NetworkDiagram r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.success} mark="●" label="Source" />
              <LegendItem color={c.warning} mark="●" label="Joined N′ in this step" />
              <LegendItem color={c.accent} mark="●" label="In N′ (cost final)" />
              <LegendItem color={c.secondary} mark="●" label="Not yet in N′" />
              <LegendItem color={c.accent} mark="━" label="Shortest-path tree" />
            </Row>
            <StepControls s={s} note={`${step.step}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Dijkstra’s table</T>
            <T variant="small" tone="muted">
              {'Each cell is D(v),p(v): the least cost found so far and the router just before v on that path. A column goes blank once its router is in N′.'}
            </T>
            <MonoTable label="Dijkstra's table, step by step" header={['Step', 'N′', ...others.map((v) => `D(${v}),p(${v})`)]} rows={rows} testID="ls-table" />
            <T variant="h3">Forwarding table of {r.input.source}</T>
            <MonoTable
              label="Forwarding table"
              header={['Destination', 'Next hop', 'Cost', 'Path']}
              rows={[...r.routes.map((x) => [x.dest, x.nextHop, String(x.cost), x.path.join('→')]), ...r.unreachable.map((u) => [u, '—', '∞', 'no path'])]}
              testID="ls-forwarding"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Link-state (OSPF, IS-IS): every router floods its link costs, so each one knows the whole map and runs Dijkstra on its own copy. Distance-vector (RIP) only swaps tables with neighbours.'}</T>
            <T variant="small">{'Each step moves the router with the least D outside N′ into N′ and relaxes its links: D(v) = min(D(v), D(w) + c(w, v)). With n routers that is n − 1 steps.'}</T>
            <T variant="small">{'The forwarding table only keeps the first hop of each path: follow p(v) back from the destination until the router next to the source.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 10 routers with positive whole-number costs that are the same in both directions. Ties are broken by router name, so a textbook that breaks them another way may list N′ in a different order with the same costs. Flooding, sequence numbers and ageing of link-state packets are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="linkstate" />
      </Stack>
    </Screen>
  );
}
