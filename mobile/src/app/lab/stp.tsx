import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseStp, solveStp, type StpResult, type StpRole } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  bridges: string;
  links: string;
}

const EXAMPLES: Example[] = [
  { label: 'Square with a diagonal', bridges: 'A 4096, B 8192, C 12288, D 16384', links: 'A-B 19, A-C 19, B-D 19, C-D 19, B-C 100' },
  { label: 'Ring of five', bridges: 'S1 32768, S2 4096, S3 24576, S4 8192, S5 16384', links: 'S1-S2 4, S2-S3 4, S3-S4 19, S4-S5 4, S5-S1 4' },
  { label: 'Fast and slow links', bridges: 'A 100, B 200, C 300, D 400', links: 'A-B 100, A-C 19, C-B 19, B-D 4, C-D 19' },
];

const ROLE_MARK: Record<StpRole, string> = { root: 'R', designated: 'D', blocked: 'B' };

/** Bridges on a circle, the root at the top; active links solid, blocked ones dashed; port roles at each end. */
function Topology({ r, width }: { r: StpResult; width: number }) {
  const { c } = useTheme();
  const size = Math.max(240, Math.min(width, 380));
  const h = size;
  const cx = size / 2;
  const cy = h / 2;
  const rad = size / 2 - 44;
  const order = [...r.bridges];
  const rootIdx = order.findIndex((b) => b.name === r.root);
  const pos = new Map(
    order.map((b, i) => {
      const k = (i - rootIdx + order.length) % order.length;
      const ang = -Math.PI / 2 + (2 * Math.PI * k) / order.length;
      return [b.name, { x: cx + rad * Math.cos(ang), y: cy + rad * Math.sin(ang) }];
    }),
  );
  const nodeR = 24;
  return (
    <Svg width={size} height={h}>
      <G>
        {r.links.map((l) => {
          const a = pos.get(l.a)!;
          const b = pos.get(l.b)!;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <G key={`${l.a}-${l.b}`}>
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={l.active ? c.accent : c.danger} strokeWidth={l.active ? 3 : 2} strokeDasharray={l.active ? undefined : '6 5'} />
              <SvgText x={mx} y={my - 5} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
                {String(l.cost)}
              </SvgText>
            </G>
          );
        })}
        {r.links.map((l) =>
          ([
            [l.a, l.b, l.roleA],
            [l.b, l.a, l.roleB],
          ] as const).map(([from, to, role]) => {
            const a = pos.get(from)!;
            const b = pos.get(to)!;
            const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            const px = a.x + ((b.x - a.x) / d) * (nodeR + 12);
            const py = a.y + ((b.y - a.y) / d) * (nodeR + 12);
            return (
              <G key={`${l.a}-${l.b}-${from}`}>
                <Circle cx={px} cy={py} r={8} fill={role === 'blocked' ? c.danger : role === 'root' ? c.secondary : c.accent} fillOpacity={0.22} stroke={role === 'blocked' ? c.danger : role === 'root' ? c.secondary : c.accent} strokeWidth={1.2} />
                <SvgText x={px} y={py + 4} fontSize={10} fontWeight="bold" fill={c.text} textAnchor="middle">
                  {ROLE_MARK[role]}
                </SvgText>
              </G>
            );
          }),
        )}
        {r.bridges.map((b) => {
          const p = pos.get(b.name)!;
          const isRoot = b.name === r.root;
          return (
            <G key={b.name}>
              <Circle cx={p.x} cy={p.y} r={nodeR} fill={isRoot ? c.accent : c.card} fillOpacity={isRoot ? 0.3 : 1} stroke={isRoot ? c.accent : c.text} strokeWidth={isRoot ? 2.5 : 1.2} />
              <SvgText x={p.x} y={p.y - 1} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {b.name}
              </SvgText>
              <SvgText x={p.x} y={p.y + 12} fontSize={9} fill={c.text} textAnchor="middle">
                {isRoot ? 'root' : `cost ${b.cost}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function StpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [bridges, setBridges] = useState(e0.bridges);
  const [links, setLinks] = useState(e0.links);
  const [width, setWidth] = useState(320);
  const parsed = parseStp(bridges, links);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StpResult>(() => solveStp(parseStp(e0.bridges, e0.links).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStp(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setBridges(e.bridges);
    setLinks(e.links);
  };

  return (
    <Screen title="Spanning Tree Protocol" subtitle="How switches joined in loops elect a root bridge, pick root and designated ports, and block the rest so frames cannot circle forever." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={bridges === e.bridges && links === e.links} onPress={() => apply(e)} testID={`stp-example-${i}`} />
              ))}
            </Row>
            <Input label="Bridges and their IDs (the lowest ID becomes the root)" value={bridges} onChangeText={setBridges} autoCapitalize="characters" autoCorrect={false} testID="stp-bridges" />
            <Input label="Links and their port costs (like A-B 19)" value={links} onChangeText={setLinks} autoCapitalize="characters" autoCorrect={false} multiline testID="stp-links" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="stp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="stp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="stp-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The active tree</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Root bridge ${r.root}. ${r.links.map((l) => `${l.a}-${l.b} cost ${l.cost} ${l.active ? 'active' : 'blocked'}`).join('; ')}.`}
            >
              <Topology r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="R" label="Root port" />
              <LegendItem color={c.accent} mark="D" label="Designated port" />
              <LegendItem color={c.danger} mark="B" label="Blocked port (dashed link)" />
            </Row>
            <T variant="small" testID="stp-blocked">
              {`${r.links.length - r.blocked} active links join all ${r.bridges.length} bridges; ${r.blocked} blocked.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Lowest bridge ID wins the root election. Every other bridge keeps exactly one root port: the cheapest way to the root (ties go to the neighbour with the lower ID).'}</T>
            <T variant="small">{'Each link has one designated port, on the side closer to the root (ties go to the lower bridge ID). Ports that are neither root nor designated are blocked.'}</T>
            <T variant="small">{'With n bridges, the active links always form a tree of n − 1 links, so broadcast frames cannot loop. If a link fails, STP recomputes and may unblock a port.'}</T>
            <T variant="caption" tone="faint">
              {'One link between any two bridges and one number for each bridge ID (priority and MAC together). Timers, port IDs, shared LAN segments and the faster RSTP are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stp" />
      </Stack>
    </Screen>
  );
}
