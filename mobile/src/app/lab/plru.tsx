import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { PLRU_EXAMPLES, PLRU_WAYS, parsePlru, solvePlru, type PlruResult, type PlruRow, type PlruWays } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 312;

/** The tree of bits over the ways. Each node has an arrow to the side it points at. */
function TreePicture({ row, ways }: { row: PlruRow; ways: number }) {
  const { c } = useTheme();
  const levels = Math.log2(ways);
  const gap = 52;
  const top = 20;
  const wayY = top + levels * gap;
  const cell = W / ways;
  const pos = (node: number): [number, number] => {
    const level = Math.floor(Math.log2(node + 1));
    const count = 2 ** level;
    return [((node + 1 - count + 0.5) * W) / count, top + level * gap];
  };
  // The chain of nodes from the root to the way that would be replaced next.
  const chain = new Set<number>();
  for (let node = 0; node < 2 * ways - 1; node = 2 * node + 1 + (row.bits[node] ?? 0)) {
    chain.add(node);
    if (node >= ways - 1) break;
  }
  return (
    <Svg width={W} height={wayY + 58}>
      <G>
        {row.bits.map((bit, node) =>
          [0, 1].map((side) => {
            const child = 2 * node + 1 + side;
            const [x1, y1] = pos(node);
            const [x2, y2] = pos(child);
            const points = bit === side;
            const on = points && chain.has(node);
            const color = on ? c.warning : points ? c.text : c.textFaint;
            const len = Math.hypot(x2 - x1, y2 - y1);
            const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
            const [tx, ty] = [x2 - ux * 15, y2 - uy * 15];
            return (
              <G key={child}>
                <Line x1={x1 + ux * 13} y1={y1 + uy * 13} x2={points ? tx - ux * 6 : tx} y2={points ? ty - uy * 6 : ty} stroke={color} strokeWidth={on ? 3 : points ? 1.8 : 1} strokeDasharray={points ? undefined : '3 4'} />
                {points ? <Polygon points={`${tx},${ty} ${tx - ux * 9 - uy * 5},${ty - uy * 9 + ux * 5} ${tx - ux * 9 + uy * 5},${ty - uy * 9 - ux * 5}`} fill={color} /> : null}
              </G>
            );
          }),
        )}
        {row.bits.map((bit, node) => {
          const [x, y] = pos(node);
          return (
            <G key={node}>
              <Circle cx={x} cy={y} r={13} fill={c.secondary} fillOpacity={0.18} stroke={c.secondary} strokeWidth={row.path.includes(node) ? 3 : 1.2} />
              <SvgText x={x} y={y + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(bit)}
              </SvgText>
            </G>
          );
        })}
        {row.slots.map((b, i) => {
          const tone = i === row.way ? c.accent : i === row.next ? c.warning : c.textMuted;
          return (
            <G key={i}>
              <Rect x={i * cell + 3} y={wayY - 12} width={cell - 6} height={36} rx={5} fill={tone} fillOpacity={i === row.way || i === row.next ? 0.22 : 0.06} stroke={tone} strokeWidth={i === row.way || i === row.next ? 2.5 : 1} />
              <SvgText x={(i + 0.5) * cell} y={wayY + 11} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                {b ?? '·'}
              </SvgText>
              <SvgText x={(i + 0.5) * cell} y={wayY + 40} fontSize={11} textAnchor="middle" fill={c.textMuted}>
                {ways === 8 ? String(i) : `way ${i}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

type Fields = { ways: PlruWays; blocks: string };
const START: Fields = { ways: PLRU_EXAMPLES[0]!.ways, blocks: PLRU_EXAMPLES[0]!.blocks };
const solve = (f: Fields) => {
  const v = parsePlru(f.ways, f.blocks);
  return v.values ? { r: solvePlru(v.values) } : { error: v.error };
};

export default function PlruLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PlruResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const ways = r.input.ways;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Tree pseudo-LRU" subtitle="How real caches guess the oldest block with only a few bits." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PLRU_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={f.ways === e.ways && f.blocks === e.blocks} onPress={() => setF({ ways: e.ways, blocks: e.blocks })} testID={`pl-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Ways in the set</T>
            <Row wrap gap={space.xs}>
              {PLRU_WAYS.map((w) => (
                <Chip key={w} label={String(w)} selected={f.ways === w} onPress={() => setF({ ...f, ways: w })} testID={`pl-ways-${w}`} />
              ))}
            </Row>
            <Input label="Blocks used, in order (all map to this set)" value={f.blocks} onChangeText={(t) => setF({ ...f, blocks: t })} autoCapitalize="characters" autoCorrect={false} testID="pl-blocks" />
            {now.error ? (
              <T variant="small" tone="danger" testID="pl-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pl-access">{`Access ${s.index + 1}: ${row.block}, ${row.hit ? 'hit' : 'miss'}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Tree bits ${row.bits.join(', ')} from the root down. Ways hold ${row.slots.map((b) => b ?? 'nothing').join(', ')}. The tree points at way ${row.next}.`} style={{ alignItems: 'center' }}>
              <TreePicture row={row} ways={ways} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="way just used" />
              <LegendItem color={c.warning} mark="↓" label="next to be replaced" />
              <LegendItem color={c.secondary} mark="0" label="tree bit: 0 left, 1 right" />
            </Row>
            <StepControls s={s} note={row.note} />
            <T variant="small" tone="muted" testID="pl-lru">{`True LRU now, oldest first: ${row.lru.join(' ')}.${row.lruEvicted ? ` It replaced ${row.lruEvicted}.` : ''}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every access</T>
            <MonoTable
              label="Tree bits, hits and replacements for both policies"
              header={['Block', 'Tree', 'Out', 'Bits', 'LRU', 'Out']}
              rows={r.rows.map((x) => [x.block, x.hit ? 'hit' : 'miss', x.evicted ?? '-', x.bits.join(''), x.lruHit ? 'hit' : 'miss', x.lruEvicted ?? '-'])}
              testID="pl-table"
            />
            <T variant="small" testID="pl-wrong">{`Hits: tree ${r.hits}, true LRU ${r.lruHits}. ${r.wrong ? `${r.wrong} time${r.wrong === 1 ? '' : 's'} the tree replaced a block that was not the oldest.` : 'The tree never replaced the wrong block.'}`}</T>
            <T variant="small" testID="pl-bits">{`State to store for each set: ${r.plruBits} bit${r.plruBits === 1 ? '' : 's'} for the tree, at least ${r.lruBits} for the full order.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Follow the bits down from the root to find the way to replace. After every access, hit or miss, turn the bits on that way’s path to point away from it.'}</T>
            <T variant="small">{'The tree needs only ways − 1 bits, and an access changes just log₂(ways) of them. Exact LRU must remember an order of all the ways, one of ways! possible orders.'}</T>
            <T variant="small">{'The way just used is always safe from the next replacement. The oldest block is not always the one chosen, because each bit remembers only which half was used last.'}</T>
            <T variant="small">{'With two ways the tree is one bit, and it is exact LRU.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one set, reads only, and empty ways are filled from way 0 upwards. All bits start at 0. Some books swap the meaning of 0 and 1.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="plru" />
      </Stack>
    </Screen>
  );
}
