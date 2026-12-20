import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseAc3, solveAc3, type Ac3Result } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const AU = 'WA ≠ NT, WA ≠ SA, NT ≠ SA, NT ≠ Q, SA ≠ Q, SA ≠ NSW, SA ≠ V, Q ≠ NSW, NSW ≠ V';
const EXAMPLES = [
  { label: 'Map colouring, WA red', domains: 'WA: r; NT: r g b; SA: r g b; Q: r g b; NSW: r g b; V: r g b; T: r g b', constraints: AU },
  { label: 'WA red, Q green', domains: 'WA: r; NT: r g b; SA: r g b; Q: g; NSW: r g b; V: r g b; T: r g b', constraints: AU },
  { label: 'A < B < C', domains: 'A: 1 2 3; B: 1 2 3; C: 1 2 3', constraints: 'A < B, B < C' },
  { label: 'Two colours, three regions', domains: 'X: r g; Y: r g; Z: r g', constraints: 'X ≠ Y, Y ≠ Z, X ≠ Z' },
];

/** The constraint graph: variables on a circle with their current domains, the arc being revised as an arrow. */
function Graph({ r, step, width }: { r: Ac3Result; step: number; width: number }) {
  const { c } = useTheme();
  const vars = r.input.vars;
  const w = Math.max(280, Math.min(width, 460));
  const h = Math.min(w, 340);
  const cx = w / 2;
  const cy = h / 2;
  const rad = Math.min(w, h) / 2 - 42;
  const at = (i: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / vars.length;
    return { x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) };
  };
  const cur = r.steps[step];
  const doms = cur ? cur.domains : r.input.domains;
  const pairs = new Map<string, string>();
  for (const k of r.input.constraints) {
    const key = [k.a, k.b].sort().join('|');
    pairs.set(key, pairs.has(key) ? `${pairs.get(key)} ${k.op}` : `${k.a} ${k.op} ${k.b}`);
  }
  const nr = 17;
  return (
    <Svg width={w} height={h} accessibilityLabel={`Constraint graph. ${cur ? cur.note : ''} Domains: ${vars.map((v, i) => `${v} {${doms[i]!.join(', ')}}`).join('; ')}.`}>
      <G>
        {[...pairs.keys()].map((key) => {
          const [a, b] = key.split('|') as [string, string];
          const p = at(vars.indexOf(a));
          const q = at(vars.indexOf(b));
          return <Line key={key} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={c.textMuted} strokeWidth={1.5} />;
        })}
        {cur
          ? (() => {
              const p = at(vars.indexOf(cur.arc[0]));
              const q = at(vars.indexOf(cur.arc[1]));
              const len = Math.hypot(q.x - p.x, q.y - p.y);
              const ux = (q.x - p.x) / len;
              const uy = (q.y - p.y) / len;
              const x2 = q.x - ux * (nr + 3);
              const y2 = q.y - uy * (nr + 3);
              const head = `${x2},${y2} ${x2 - ux * 10 - uy * 5},${y2 - uy * 10 + ux * 5} ${x2 - ux * 10 + uy * 5},${y2 - uy * 10 - ux * 5}`;
              return (
                <G>
                  <Line x1={p.x + ux * nr} y1={p.y + uy * nr} x2={x2} y2={y2} stroke={c.secondary} strokeWidth={3.5} />
                  <Polygon points={head} fill={c.secondary} />
                </G>
              );
            })()
          : null}
        {vars.map((v, i) => {
          const p = at(i);
          const revised = cur && cur.arc[0] === v;
          const empty = doms[i]!.length === 0;
          const below = p.y > cy + 4;
          return (
            <G key={v}>
              <Circle cx={p.x} cy={p.y} r={nr} fill={c.card} />
              <Circle cx={p.x} cy={p.y} r={nr} fill={empty ? c.danger : c.accent} fillOpacity={0.2} stroke={revised ? c.secondary : empty ? c.danger : c.accent} strokeWidth={revised ? 3 : 1.5} />
              <SvgText x={p.x} y={p.y + 4} fontSize={v.length > 2 ? 9 : 11} fontWeight="bold" fill={c.text} textAnchor="middle">
                {v}
              </SvgText>
              <SvgText x={p.x} y={below ? p.y + nr + 14 : p.y - nr - 6} fontSize={11} fill={empty ? c.danger : c.text} textAnchor="middle">
                {`{${doms[i]!.join(', ')}}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (domains: string, constraints: string) => {
  const p = parseAc3(domains, constraints);
  return p.values ? { r: solveAc3(p.values) } : { error: p.error };
};

export default function ArcConsistencyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [domains, setDomains] = useState(e0.domains);
  const [constraints, setConstraints] = useState(e0.constraints);
  const [width, setWidth] = useState(320);
  const now = solve(domains, constraints);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Ac3Result>(() => solve(e0.domains, e0.constraints).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index];

  return (
    <Screen title="AC-3 arc consistency" subtitle="A constraint satisfaction problem: shrink each variable's domain by revising arcs until every value has support, then search for a full assignment." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={domains === e.domains && constraints === e.constraints}
                  onPress={() => {
                    setDomains(e.domains);
                    setConstraints(e.constraints);
                  }}
                  testID={`ac-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Variables and their values, separated by ; (such as X: 1 2 3)" value={domains} onChangeText={setDomains} autoCorrect={false} autoCapitalize="none" multiline testID="ac-domains" />
            <Input label="Constraints with ≠ (or !=), =, <, >, ≤ (<=), ≥ (>=), separated by commas" value={constraints} onChangeText={setConstraints} autoCorrect={false} autoCapitalize="none" multiline testID="ac-constraints" />
            {now.error ? (
              <T variant="small" tone="danger" testID="ac-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ac-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ac-domains-final">
              {`After AC-3: ${r.input.vars.map((v, i) => `${v} = {${r.domains[i]!.join(', ')}}`).join('; ')}.`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Graph r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="→" label="The arc being revised" />
              <LegendItem color={c.accent} mark="●" label="Variable with its domain now" />
              <LegendItem color={c.danger} mark="●" label="Empty domain" />
            </Row>
            <StepControls s={s} note={step ? `${s.index + 1}. ${step.note}` : 'No arcs to revise.'} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every revision</T>
            <MonoTable label="Each arc revised in queue order and the values it removed" header={['#', 'Arc', 'Removed', 'Queued again']} rows={r.steps.map((x, i) => [String(i + 1), `${x.arc[0]}→${x.arc[1]}`, x.removed.join(' ') || '—', x.added.map(([a, b]) => `${a}→${b}`).join(' ') || '—'])} testID="ac-steps" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'An arc X → Y is consistent when every value left for X has at least one value of Y that satisfies the constraint. AC-3 starts with every arc in a queue; revising X → Y deletes unsupported values of X, and if X shrank, every arc Z → X (except from Y) goes back on the queue.'}</T>
            <T variant="small">{'An empty domain proves there is no solution. But a problem can be arc consistent and still unsolvable, like three regions that must all differ with only two colours, so a search (here plain backtracking on the reduced domains) is still needed. AC-3 runs in O(c·d³) for c constraints and d values.'}</T>
            <T variant="caption" tone="faint">
              {'Only binary constraints are handled; the search takes variables in the order you list them and values in domain order, without forward checking or MRV.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ac3" />
      </Stack>
    </Screen>
  );
}
