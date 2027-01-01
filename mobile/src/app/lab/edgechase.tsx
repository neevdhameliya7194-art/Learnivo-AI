import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { EDGECHASE_EXAMPLES, parseEdgeChase, solveEdgeChase, type EdgeChaseResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { sites: string; waits: string; start: string };

type Spot = { x: number; y: number };

/** The control point of a curved arrow from p to q: the gentlest bend that stays clear of the other circles. */
function clearBend(p: Spot, q: Spot, others: Spot[], room: number): [number, number] {
  const [dx, dy] = [q.x - p.x, q.y - p.y];
  const len = Math.hypot(dx, dy) || 1;
  const at = (bend: number): [number, number] => [(p.x + q.x) / 2 - (dy / len) * bend, (p.y + q.y) / 2 + (dx / len) * bend];
  // How close the curve comes to any other circle.
  const gap = (bend: number) => {
    const [mx, my] = at(bend);
    let near = Infinity;
    for (let i = 1; i < 20; i++) {
      const t = i / 20;
      const [x, y] = [(1 - t) ** 2 * p.x + 2 * t * (1 - t) * mx + t * t * q.x, (1 - t) ** 2 * p.y + 2 * t * (1 - t) * my + t * t * q.y];
      for (const o of others) near = Math.min(near, Math.hypot(o.x - x, o.y - y));
    }
    return near;
  };
  const bends = [14, 30, -30, 46, -46, 62, -62, 80, -80];
  return at(bends.find((b) => gap(b) >= room) ?? bends.reduce((m, b) => (gap(b) > gap(m) ? b : m)));
}

/** Sites as boxes one under another, processes as circles, waits as arrows. */
function Sites({ r, index, width }: { r: EdgeChaseResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const [rowH, gap, R] = [78, 26, 17];
  const { sites, waits, start } = r.input;
  const step = r.steps[index]!;
  const done = r.steps.slice(0, index + 1).filter((s) => s.edge).map((s) => s.edge!.join('>'));
  const active = step.edge?.join('>');
  const cycle = step.kind === 'found' ? r.cycle : [];
  const inCycle = (a: number, b: number) => cycle.some((v, i) => v === a && cycle[i + 1] === b);
  const place = new Map<number, { x: number; y: number; row: number; col: number }>();
  // Every second site is moved sideways a little, so that arrows between rows do not hide each other.
  sites.forEach((s, i) => s.forEach((p, j) => place.set(p, { x: 58 + ((j + 0.5 + (i % 2 ? 0.12 : -0.12)) * (w - 66)) / s.length, y: i * (rowH + gap) + rowH / 2 + 4, row: i, col: j })));
  return (
    <Svg width={w} height={sites.length * (rowH + gap) - gap + 8}>
      <G>
        {sites.map((_, i) => (
          <G key={i}>
            <Rect x={2} y={i * (rowH + gap) + 4} width={w - 4} height={rowH} rx={10} fill={c.secondary} fillOpacity={0.08} stroke={c.border} strokeWidth={1.2} />
            <SvgText x={10} y={i * (rowH + gap) + 21} fontSize={12} fontWeight="700" fill={c.text}>
              {`Site ${i + 1}`}
            </SvgText>
          </G>
        ))}
        {waits.map(([a, b]) => {
          const [p, q] = [place.get(a)!, place.get(b)!];
          const key = `${a}>${b}`;
          const tone = inCycle(a, b) ? c.danger : key === active ? c.warning : done.includes(key) ? c.accent : c.textMuted;
          const [mx, my] = clearBend(p, q, [...place.values()].filter((o) => o !== p && o !== q), R + 9);
          const [ax, ay] = [mx - p.x, my - p.y];
          const al = Math.hypot(ax, ay) || 1;
          const [bx, by] = [q.x - mx, q.y - my];
          const bl = Math.hypot(bx, by) || 1;
          const [ux, uy] = [bx / bl, by / bl];
          const [ex, ey] = [q.x - ux * (R + 2), q.y - uy * (R + 2)];
          return (
            <G key={key}>
              <Path d={`M ${p.x + (ax / al) * R} ${p.y + (ay / al) * R} Q ${mx} ${my} ${ex - ux * 7} ${ey - uy * 7}`} fill="none" stroke={tone} strokeWidth={tone === c.textMuted ? 1.6 : 2.8} />
              <Polygon points={`${ex},${ey} ${ex - ux * 10 - uy * 5},${ey - uy * 10 + ux * 5} ${ex - ux * 10 + uy * 5},${ey - uy * 10 - ux * 5}`} fill={tone} />
            </G>
          );
        })}
        {[...place].map(([p, at]) => {
          const hit = step.reached.includes(p);
          const tone = cycle.includes(p) ? c.danger : hit ? c.accent : c.textMuted;
          return (
            <G key={p}>
              <Circle cx={at.x} cy={at.y} r={R} fill={c.bg} />
              <Circle cx={at.x} cy={at.y} r={R} fill={tone} fillOpacity={hit ? 0.25 : 0.05} stroke={tone} strokeWidth={p === start ? 3.5 : 1.8} />
              <SvgText x={at.x} y={at.y + 4.5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {`P${p}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ sites: e.sites, waits: e.waits, start: e.start });
const START = pickFields(EDGECHASE_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseEdgeChase(f.sites, f.waits, f.start);
  return v.values ? { r: solveEdgeChase(v.values) } : { error: v.error };
};

export default function EdgeChaseLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EdgeChaseResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Edge chasing" subtitle="Find a deadlock spread over several computers, when no computer sees all the waiting." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EDGECHASE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`ec-example-${i}`} />
              ))}
            </Row>
            <Input label="Processes at each site: one site on each line" value={f.sites} onChangeText={(t) => setF({ ...f, sites: t })} multiline autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 88 }} testID="ec-sites" />
            <Input label="Waits: 1>2 means process 1 waits for process 2" value={f.waits} onChangeText={(t) => setF({ ...f, waits: t })} autoCorrect={false} testID="ec-waits" />
            <Input label="Process that starts the check" value={f.start} onChangeText={(t) => setF({ ...f, start: t })} autoCorrect={false} testID="ec-start" />
            {now.error ? (
              <T variant="small" tone="danger" testID="ec-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ec-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.input.sites.length} sites. Reached so far: ${step.reached.map((p) => `P${p}`).join(', ')}.`} style={{ alignItems: 'center' }}>
              <Sites r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="→" label="wait being followed" />
              <LegendItem color={c.accent} mark="→" label="already followed" />
              {r.deadlock ? <LegendItem color={c.danger} mark="→" label="the cycle" /> : null}
            </Row>
            <T variant="small" testID="ec-count">{`Probes sent so far: ${step.probes}. Reached: ${step.reached.map((p) => `P${p}`).join(', ')}.`}</T>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'probe (i, j, k):\n  i started the check\n  j waits for k, at another site'}
            </T>
            <T variant="small">{'Each site knows only its own waits. A probe follows the waits from site to site. If it returns to the process that started it, that process is waiting for itself.'}</T>
            <T variant="small">{'Every process passes on the probe of one check only once, so a check sends at most one probe for each wait between sites. Nobody has to collect the whole graph.'}</T>
            <T variant="small">{'A process that waits for a deadlock without being in it gets no probe back. The processes in the cycle must run their own check.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: this is the Chandy–Misra–Haas method for processes that need everything they wait for (the AND model). Probes are shown one at a time and the waits do not change during the check. Real networks deliver them in any order, and breaking the deadlock is a separate step.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="edgechase" />
      </Stack>
    </Screen>
  );
}
