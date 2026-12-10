import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseConsistent, RING, solveConsistent, type ConsistentResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const KEYS = 'alice bob carol dave erin frank grace heidi ivan judy mallory niaj olivia peggy rupert sybil trent victor walter yolanda';

const EXAMPLES = [
  { label: 'Remove a server', servers: 'A B C D', virtual: '3', kind: 'remove' as const, change: 'C' },
  { label: 'Add a server', servers: 'A B C D', virtual: '3', kind: 'add' as const, change: 'E' },
  { label: 'One point each', servers: 'A B C D', virtual: '1', kind: 'remove' as const, change: 'C' },
];

/** The ring with each server's points and each key, coloured by owner after the change. */
function Ring({ r, size, colours }: { r: ConsistentResult; size: number; colours: Record<string, string> }) {
  const { c } = useTheme();
  const cx = size / 2;
  const R = size / 2 - 26;
  const at = (pos: number, rad: number) => {
    const a = (pos / RING) * 2 * Math.PI - Math.PI / 2;
    return { x: cx + rad * Math.cos(a), y: cx + rad * Math.sin(a) };
  };
  const gone = r.input.change.kind === 'remove' ? r.input.change.server : null;
  return (
    <Svg width={size} height={size}>
      <Circle cx={cx} cy={cx} r={R} stroke={c.border} strokeWidth={2} fill="none" />
      {r.after.concat(gone ? r.before.filter((p) => p.server === gone) : []).map((p) => {
        const o = at(p.pos, R);
        const t = at(p.pos, R + 15);
        const removed = p.server === gone;
        return (
          <G key={p.label}>
            <Circle cx={o.x} cy={o.y} r={7} fill={removed ? c.card : colours[p.server]} stroke={removed ? colours[p.server] : c.card} strokeWidth={2} strokeDasharray={removed ? '2 2' : undefined} />
            <SvgText x={t.x} y={t.y + 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {p.server}
            </SvgText>
          </G>
        );
      })}
      {r.keys.map((k) => {
        const o = at(k.pos, R - 16);
        const i = at(k.pos, R - 6);
        const moved = k.before !== k.after;
        return (
          <G key={k.key}>
            <Line x1={o.x} y1={o.y} x2={i.x} y2={i.y} stroke={colours[k.after]} strokeWidth={moved ? 3 : 1.5} />
            {moved ? <Circle cx={o.x} cy={o.y} r={3.5} fill={colours[k.after]} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function ConsistentLab() {
  const { c } = useTheme();
  const [servers, setServers] = useState(EXAMPLES[0]!.servers);
  const [keys, setKeys] = useState(KEYS);
  const [virtual, setVirtual] = useState(EXAMPLES[0]!.virtual);
  const [kind, setKind] = useState<'remove' | 'add'>('remove');
  const [change, setChange] = useState('C');
  const [width, setWidth] = useState(320);
  const parsed = parseConsistent(servers, keys, virtual, kind, change);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ConsistentResult>(() => solveConsistent(parseConsistent('A B C D', KEYS, '3', 'remove', 'C').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveConsistent(parsed.values));
  const r = last;
  const palette = [c.accent, c.secondary, '#F59E0B', '#EC4899', '#22C55E', '#0EA5E9', '#A855F7', '#EF4444'];
  const all = [...new Set([...r.input.servers, r.input.change.server])];
  const colours = Object.fromEntries(all.map((s, i) => [s, palette[i % palette.length]!]));
  const size = Math.min(width, 320);
  const moved = r.keys.filter((k) => k.before !== k.after);

  return (
    <Screen title="Consistent hashing" subtitle="Servers and keys on a ring: see which keys move when a server leaves or joins, compared with hash mod N." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={servers === e.servers && virtual === e.virtual && kind === e.kind && change === e.change && keys === KEYS}
                  onPress={() => {
                    setServers(e.servers);
                    setVirtual(e.virtual);
                    setKind(e.kind);
                    setChange(e.change);
                    setKeys(KEYS);
                  }}
                  testID={`ch-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 2 }}>
                <Input label="Servers (2 to 8 names)" value={servers} onChangeText={setServers} autoCapitalize="characters" autoCorrect={false} testID="ch-servers" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Points each" value={virtual} onChangeText={setVirtual} keyboardType="number-pad" testID="ch-virtual" />
              </View>
            </Row>
            <Input label="Keys (up to 40)" value={keys} onChangeText={setKeys} multiline autoCapitalize="none" autoCorrect={false} testID="ch-keys" />
            <Row wrap gap={space.xs}>
              <Chip label="Remove a server" selected={kind === 'remove'} onPress={() => setKind('remove')} testID="ch-remove" />
              <Chip label="Add a server" selected={kind === 'add'} onPress={() => setKind('add')} testID="ch-add" />
            </Row>
            <Input label={kind === 'remove' ? 'Server to remove' : 'New server name'} value={change} onChangeText={setChange} autoCapitalize="characters" autoCorrect={false} testID="ch-change" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ch-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ch-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Ring of ${RING} positions with ${r.after.length} server points and ${r.keys.length} keys. ${moved.length} keys move.`}>
              <Ring r={r} size={size} colours={colours} />
            </View>
            <Row wrap gap={space.md}>
              {all.map((s) => (
                <LegendItem key={s} color={colours[s]!} mark="●" label={s === r.input.change.server ? `${s} (${r.input.change.kind === 'remove' ? 'removed' : 'new'})` : s} />
              ))}
            </Row>
            <T variant="caption" tone="muted">
              {'Ticks inside the ring are keys, coloured by their server after the change; thick ticks with a dot are the keys that moved.'}
            </T>
            <T variant="small" testID="ch-moved">
              {moved.length ? `Moved: ${moved.map((k) => `${k.key} (${k.before} → ${k.after})`).join(', ')}.` : 'No keys moved.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Keys per server before the change</T>
            <MonoTable label="Keys per server" header={['Server', 'Keys']} rows={r.load.map((l) => [l.server, String(l.keys)])} testID="ch-load" />
            <T variant="small" tone="muted">
              {'More points per server (virtual nodes) spread the keys more evenly. Try 1 point each and then 8.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'With hash mod N, changing N moves almost every key. On a ring only the keys next to the server that left or joined move: about 1/N of them.'}</T>
            <T variant="small">{'Each key goes to the first server point clockwise from its own position. Caches, sharded databases and load balancers use this.'}</T>
            <T variant="caption" tone="faint">
              {'A teaching ring of 360 positions, placed with FNV-1a then a bit mixer, so different names can land on the same spot. Real systems use 2³² or more positions. Replication is not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="consistent" />
      </Stack>
    </Screen>
  );
}
