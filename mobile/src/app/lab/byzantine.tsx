import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { BYZANTINE_LIMITS, parseBg, solveBg, type BgLie, type BgNode, type BgOrder, type BgResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Setup {
  n: number;
  m: number;
  traitors: string;
  order: BgOrder;
  lie: BgLie;
}
const EXAMPLES: (Setup & { label: string })[] = [
  { label: 'Three generals', n: 3, m: 1, traitors: '2', order: 'attack', lie: 'flip' },
  { label: 'Four generals', n: 4, m: 1, traitors: '3', order: 'attack', lie: 'flip' },
  { label: 'Lying commander', n: 4, m: 1, traitors: '0', order: 'attack', lie: 'split' },
  { label: 'Seven, two traitors', n: 7, m: 2, traitors: '0 4', order: 'attack', lie: 'split' },
];
const NS = Array.from({ length: BYZANTINE_LIMITS.maxN - BYZANTINE_LIMITS.minN + 1 }, (_, i) => BYZANTINE_LIMITS.minN + i);

/** What the commander tells everybody, and what the others tell the chosen lieutenant. */
function Camp({ r, me, width }: { r: BgResult; me: number; width: number }) {
  const { c } = useTheme();
  const { n, traitors } = r.input;
  const h = 270;
  const spot = (g: number) => {
    const a = -Math.PI / 2 + (g * 2 * Math.PI) / n;
    return { x: width / 2 + Math.min(width / 2 - 40, 130) * Math.cos(a), y: h / 2 + 6 + 100 * Math.sin(a) };
  };
  const colour = (v: BgOrder) => (v === 'attack' ? c.accent : c.warning);
  const tree = r.trees[me - 1]!.tree;
  const arrow = (from: number, to: number, v: BgOrder, thin: boolean) => {
    const [a, b] = [spot(from), spot(to)];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const [dx, dy] = [(b.x - a.x) / len, (b.y - a.y) / len];
    const [ex, ey] = [b.x - dx * 24, b.y - dy * 24];
    return (
      <G key={`${from}-${to}`}>
        <Line x1={a.x + dx * 18} y1={a.y + dy * 18} x2={ex} y2={ey} stroke={colour(v)} strokeWidth={thin ? 1.5 : 3} strokeDasharray={v === 'attack' ? undefined : '6,4'} />
        <Polygon points={`${ex + dx * 6},${ey + dy * 6} ${ex - dx * 6 - dy * 6},${ey - dy * 6 + dx * 6} ${ex - dx * 6 + dy * 6},${ey - dy * 6 - dx * 6}`} fill={colour(v)} />
      </G>
    );
  };
  return (
    <Svg width={width} height={h}>
      {r.trees.map((t) => arrow(0, t.who, t.tree.value, t.who !== me))}
      {tree.children.map((k) => arrow(k.path[1]!, me, k.value, false))}
      {Array.from({ length: n }, (_, g) => {
        const p = spot(g);
        const liar = traitors.includes(g);
        return (
          <G key={g}>
            <Circle cx={p.x} cy={p.y} r={17} fill={c.card} stroke={liar ? c.danger : g === me ? c.secondary : c.text} strokeWidth={liar || g === me ? 4 : 2} />
            <SvgText x={p.x} y={p.y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {g ? `L${g}` : 'C'}
            </SvgText>
            {liar ? (
              <SvgText x={p.x} y={p.y < h / 2 ? p.y - 22 : p.y + 32} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.danger}>
                traitor
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

const NB = String.fromCharCode(160);
/** One line per message, indented by depth. */
const lines = (x: BgNode): { text: string; value: BgOrder }[] => {
  const depth = x.path.length - 1;
  const text = depth ? `${NB.repeat(depth * 3)}L${x.path.at(-1)} says: ${x.value}${x.children.length ? ` → ${x.decided}` : ''}` : `C says: ${x.value}`;
  return [{ text, value: x.value }, ...x.children.flatMap(lines)];
};

export default function ByzantineLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Setup>(EXAMPLES[0]!);
  const [pickMe, setMe] = useState(1);
  const [width, setWidth] = useState(320);
  const parsed = parseBg(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<BgResult>(() => solveBg(parseBg(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveBg(parsed.values));
  const { n, m, traitors } = r.input;
  const me = Math.min(pickMe, n - 1);
  const mine = r.trees[me - 1]!;
  const votes = [mine.tree.value, ...mine.tree.children.map((k) => k.decided)];
  const rule = r.guaranteed
    ? `${traitors.length} traitor${traitors.length === 1 ? '' : 's'}, m = ${m} and n = ${n} ≥ 3m + 1 = ${3 * m + 1}: it works whatever the traitors say.`
    : traitors.length > m
      ? `More traitors (${traitors.length}) than rounds allow (m = ${m}): nothing is guaranteed. Another lie may give another result.`
      : `n = ${n} is less than 3m + 1 = ${3 * m + 1}: nothing is guaranteed. Another lie may give another result.`;

  return (
    <Screen title="Byzantine generals" subtitle="Agree on a plan although some of the generals lie." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={e.n === t.n && e.m === t.m && e.traitors === t.traitors && e.order === t.order && e.lie === t.lie} onPress={() => setT(e)} testID={`bg-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Generals n, with the commander</T>
            <Row wrap gap={space.xs}>
              {NS.map((v) => (
                <Chip key={v} label={String(v)} selected={t.n === v} onPress={() => setT({ ...t, n: v })} testID={`bg-n-${v}`} />
              ))}
            </Row>
            <T variant="smallStrong">Rounds of passing on: OM(m)</T>
            <Row wrap gap={space.xs}>
              {[0, 1, 2].map((v) => (
                <Chip key={v} label={`m = ${v}`} selected={t.m === v} onPress={() => setT({ ...t, m: v })} testID={`bg-m-${v}`} />
              ))}
            </Row>
            <Input label="Traitors (0 is the commander)" value={t.traitors} onChangeText={(v) => setT({ ...t, traitors: v })} testID="bg-traitors" />
            <T variant="smallStrong">Order of the commander</T>
            <Row wrap gap={space.xs}>
              <Chip label="Attack" selected={t.order === 'attack'} onPress={() => setT({ ...t, order: 'attack' })} testID="bg-attack" />
              <Chip label="Retreat" selected={t.order === 'retreat'} onPress={() => setT({ ...t, order: 'retreat' })} testID="bg-retreat" />
            </Row>
            <T variant="smallStrong">How traitors lie</T>
            <Row wrap gap={space.xs}>
              <Chip label="Say the opposite" selected={t.lie === 'flip'} onPress={() => setT({ ...t, lie: 'flip' })} testID="bg-flip" />
              <Chip label="Attack to odd, retreat to even" selected={t.lie === 'split'} onPress={() => setT({ ...t, lie: 'split' })} testID="bg-split" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bg-rule">
              {rule}
            </T>
            <T variant="smallStrong">Look through the eyes of</T>
            <Row wrap gap={space.xs}>
              {r.trees.map((x) => (
                <Chip key={x.who} label={`L${x.who}`} selected={me === x.who} onPress={() => setMe(x.who)} testID={`bg-me-${x.who}`} />
              ))}
            </Row>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The commander says ${r.trees.map((x) => `${x.tree.value} to L${x.who}`).join(', ')}. ${mine.tree.children.map((k) => `L${k.path[1]} tells L${me}: ${k.value}`).join(', ')}.`}>
              <Camp r={r} me={me} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="attack" />
              <LegendItem color={c.warning} mark="- -" label="retreat" />
              <LegendItem color={c.danger} mark="○" label="traitor" />
              <LegendItem color={c.secondary} mark="○" label={`L${me}`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`What L${me} hears`}</T>
            <View testID="bg-tree">
              {lines(mine.tree).map((x, i) => (
                <T key={i} variant="mono">
                  {x.text}
                </T>
              ))}
            </View>
            <T variant="small" testID="bg-vote">
              {`L${me} counts ${votes.join(', ')}: ${mine.tree.decided}.${mine.loyal ? '' : ' As a traitor it need not act on it.'}`}
            </T>
            <MonoTable label="Decision of every lieutenant" header={['', 'from C', 'decides']} rows={r.trees.map((x) => [`L${x.who}`, x.tree.value, x.loyal ? x.tree.decided : 'traitor'])} testID="bg-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Two things are asked for. All loyal lieutenants do the same. If the commander is loyal, they do what was ordered.</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'m traitors need n ≥ 3m + 1\nand m + 1 rounds'}
            </T>
            <T variant="small">With three generals a loyal one hears “attack” from one side and “retreat” from the other, and cannot tell which of the two lies.</T>
            <T variant="small" testID="bg-messages">
              {`OM(${m}) with ${n} generals takes ${r.messages} messages. The number grows very fast with m.`}
            </T>
            <T variant="caption" tone="faint">
              Oral messages: each arrives, the sender is known, and silence would be noticed. A tie means retreat. An arrow after a message is the majority with what others report about it. With signed messages fewer generals are enough. Real systems such as PBFT use other, cheaper protocols with the same 3m + 1.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="byzantine" />
      </Stack>
    </Screen>
  );
}
