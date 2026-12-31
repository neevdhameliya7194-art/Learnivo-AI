import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { KAD_EXAMPLES, kadBin, parseKad, solveKad, type KadResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { bits: string; k: string; nodes: string; from: string; key: string };

/** The IDs as a binary tree: left is 0, right is 1. Only branches that lead to a node or the key are drawn. */
function Tree({ r, at, width }: { r: KadResult; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const { bits, nodes, key } = r.input;
  const leaves = [...new Set([...nodes, key])].sort((a, b) => a - b);
  const X = (i: number) => 16 + (i * (w - 32)) / Math.max(1, leaves.length - 1);
  const gap = Math.min(34, 170 / bits);
  const Y = (level: number) => 12 + level * gap;
  // Each branch sits in the middle of the leaves below it.
  const levels = Array.from({ length: bits + 1 }, (_, level) => {
    const m = new Map<number, number[]>();
    leaves.forEach((v, i) => m.set(v >> (bits - level), [...(m.get(v >> (bits - level)) ?? []), X(i)]));
    return new Map([...m].map(([id, xs]) => [id, (xs[0]! + xs.at(-1)!) / 2]));
  });
  const visited = r.hops.slice(0, at + 1).map((h) => h.at);
  const base = Y(bits);
  return (
    <Svg width={w} height={base + 52}>
      <G>
        {levels.slice(1).map((m, l) =>
          [...m].map(([id, x]) => {
            const onKey = key >> (bits - l - 1) === id;
            return <Line key={`${l}-${id}`} x1={levels[l]!.get(id >> 1)!} y1={Y(l)} x2={x} y2={Y(l + 1)} stroke={onKey ? c.warning : c.textMuted} strokeWidth={onKey ? 2.6 : 1.2} strokeDasharray={onKey ? '6 3' : undefined} />;
          }),
        )}
        {leaves.map((v, i) => {
          const isNode = nodes.includes(v);
          const here = r.hops[at]!.at === v;
          const seen = visited.includes(v);
          return (
            <G key={v}>
              {isNode ? <Circle cx={X(i)} cy={base} r={here ? 9 : 6} fill={seen ? c.accent : c.cardAlt} fillOpacity={here ? 1 : seen ? 0.5 : 1} stroke={seen ? c.accent : c.textMuted} strokeWidth={1.8} /> : null}
              <SvgText x={X(i)} y={base + 25} fontSize={11} fontWeight={here || v === key ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {v}
              </SvgText>
              {v === key ? (
                <SvgText x={X(i)} y={base + 42} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.warning}>
                  key
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ bits: e.bits, k: e.k, nodes: e.nodes, from: e.from, key: e.key });
const START = pickFields(KAD_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string; wide?: boolean }[] = [
  { key: 'bits', label: 'ID length in bits (3 to 8)' },
  { key: 'k', label: 'Contacts (1 to 4)' },
  { key: 'nodes', label: 'Node IDs', wide: true },
  { key: 'from', label: 'Start at node' },
  { key: 'key', label: 'Key to find' },
];

export default function KademliaLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseKad(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KadResult>(() => solveKad(parseKad(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKad(parsed.values));
  const r = last;
  const s = useStepper(r.hops.length, JSON.stringify(r.input));
  const hop = r.hops[s.index]!;
  const { bits, key } = r.input;

  return (
    <Screen title="Kademlia" subtitle="Find who keeps a key with no server in charge. Distance is the XOR of two IDs." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {KAD_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`kd-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: x.wide ? 280 : 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`kd-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="kd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="kd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Hop by hop</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Tree of the IDs. The lookup is at node ${hop.at}, at distance ${hop.distance} from key ${key}.`} style={{ alignItems: 'center' }}>
              <Tree r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="asked so far" />
              <LegendItem color={c.warning} mark="¦" label="branch of the key" />
            </Row>
            <StepControls s={s} note={hop.note} />
            <T variant="smallStrong">{`What node ${hop.at} (${kadBin(hop.at, bits)}) knows`}</T>
            <MonoTable label={`Buckets of node ${hop.at}`} header={['bucket', 'distance', 'contacts']} rows={[...hop.buckets].reverse().map((x) => [String(x.i), x.i === 0 ? '1' : `${2 ** x.i}–${2 ** (x.i + 1) - 1}`, `${x.contacts.join(' ') || '—'}${x.left.length ? ` (+${x.left.length} not kept)` : ''}`])} testID="kd-buckets" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Every node by distance</T>
            <MonoTable label="XOR distance of every node from the key" header={['node', 'binary', `XOR ${kadBin(key, bits)}`, 'distance']} rows={r.ranking.map((x) => [String(x.node), kadBin(x.node, bits), kadBin(x.distance, bits), String(x.distance)])} testID="kd-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'distance(a, b) = a XOR b\nbucket i: distance from 2ⁱ to 2ⁱ⁺¹ − 1'}
            </T>
            <T variant="small">{'The first bit that differs decides most of the distance. So 7 (0111) and 8 (1000) are neighbours as numbers but far apart here.'}</T>
            <T variant="small">{'A node knows few nodes far away and most of the nodes near it. Every hop gets closer to the key, so there are never more hops than bits.'}</T>
            <T variant="small">{'XOR is symmetric: if I am close to you, you are close to me. In Chord, distance runs one way round a ring.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one node is asked at a time and none has left. Real Kademlia asks about three at once, keeps up to 20 contacts in a bucket and prefers the ones that have been online longest. Here the lowest IDs are kept.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kademlia" />
      </Stack>
    </Screen>
  );
}
