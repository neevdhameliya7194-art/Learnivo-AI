import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { cacheLayout, parseAddress, parseRefs, parseSize, showSize, simulateCache, splitAddress, type CacheLayout } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

type Unit = 'address' | 'block';
type Policy = 'LRU' | 'FIFO';

const EXAMPLES: { label: string; memory: string; cache: string; block: string; ways: number; address: string; refs: string; unit: Unit }[] = [
  { label: 'Small cache', memory: '256 B', cache: '32 B', block: '8 B', ways: 1, address: '40', refs: '0, 4, 7, 8, 40, 0', unit: 'address' },
  { label: '16 MB, 64 KB, 4 B', memory: '16 MB', cache: '64 KB', block: '4 B', ways: 1, address: '0x16339C', refs: '', unit: 'address' },
  { label: '8 lines, block trace', memory: '32 B', cache: '8 B', block: '1 B', ways: 1, address: '22', refs: '22, 26, 22, 26, 16, 3, 16, 18', unit: 'block' },
  { label: '2-way, LRU', memory: '64 B', cache: '4 B', block: '1 B', ways: 2, address: '8', refs: '0, 8, 0, 6, 8', unit: 'block' },
];
const WAYS = [
  { ways: 1, label: 'Direct' },
  { ways: 2, label: '2-way' },
  { ways: 4, label: '4-way' },
  { ways: 8, label: '8-way' },
  { ways: 0, label: 'Fully associative' },
] as const;
const START = EXAMPLES[0]!;
const hex = (v: number) => `0x${v.toString(16).toUpperCase()}`;
const same = (a: CacheLayout, b: CacheLayout) => a.memory === b.memory && a.cache === b.cache && a.block === b.block && a.kind === b.kind;

export default function CacheLab() {
  const [memory, setMemory] = useState(START.memory);
  const [cache, setCache] = useState(START.cache);
  const [block, setBlock] = useState(START.block);
  const [ways, setWays] = useState<number>(START.ways);
  const [address, setAddress] = useState(START.address);
  const [refsText, setRefsText] = useState(START.refs);
  const [unit, setUnit] = useState<Unit>(START.unit);
  const [policy, setPolicy] = useState<Policy>('LRU');

  const sizes = [parseSize(memory), parseSize(cache), parseSize(block)] as const;
  const sizeError = (text: string, v: number | null) => (v === null ? (text.trim() ? 'Type a size such as 64 KB, 4 GB, 16 or 2^20.' : 'Type a size.') : null);
  const built = useMemo(() => (sizes[0] && sizes[1] && sizes[2] ? cacheLayout(sizes[0], sizes[1], sizes[2], ways) : {}), [sizes[0], sizes[1], sizes[2], ways]); // eslint-disable-line react-hooks/exhaustive-deps
  // The last valid layout stays on screen while a mistake is being corrected.
  const [l, setL] = useState<CacheLayout>(() => cacheLayout(256, 32, 8, 1).layout!);
  if (built.layout && !same(built.layout, l)) setL(built.layout);

  const addr = parseAddress(address);
  const addressError = !address.trim() ? null : addr === null ? 'Type an address in decimal, or in hexadecimal as 0x1F or 1Fh.' : addr >= l.memory ? `This memory has addresses 0 to ${l.memory - 1} (${hex(l.memory - 1)}).` : null;
  const split = addr !== null && !addressError ? splitAddress(l, addr) : null;

  const parsedRefs = useMemo(() => parseRefs(refsText, unit === 'address' ? l.memory : l.memory / l.block), [refsText, unit, l]);
  const run = useMemo(() => (parsedRefs.refs?.length ? simulateCache(l, parsedRefs.refs, unit, policy) : null), [parsedRefs, l, unit, policy]);
  const place = l.sets === 1 ? 'Set' : l.ways === 1 ? 'Line' : 'Set';
  const total = run ? run.hits + run.misses : 0;
  // A big cache is mostly empty after a short run: list only what was loaded.
  const shown = run ? (run.contents.length > 16 ? run.contents.filter((c) => !c.endsWith(': empty')) : run.contents) : [];

  const fields = [
    ...(l.tagBits ? [{ name: 'Tag', bits: l.tagBits }] : []),
    ...(l.indexBits ? [{ name: l.ways === 1 ? 'Line' : 'Set', bits: l.indexBits }] : []),
    ...(l.offsetBits ? [{ name: 'Offset', bits: l.offsetBits }] : []),
  ];

  return (
    <Screen title="Cache mapping" subtitle="Tag, index and offset bits for any cache, an address split, and a hit and miss run." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={memory === e.memory && cache === e.cache && block === e.block && ways === e.ways && refsText === e.refs}
                  onPress={() => {
                    setMemory(e.memory);
                    setCache(e.cache);
                    setBlock(e.block);
                    setWays(e.ways);
                    setAddress(e.address);
                    setRefsText(e.refs);
                    setUnit(e.unit);
                    setPolicy('LRU');
                  }}
                  testID={`cache-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Main memory" value={memory} onChangeText={setMemory} autoCorrect={false} autoCapitalize="characters" error={sizeError(memory, sizes[0])} testID="cache-memory" />
              </View>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Cache size" value={cache} onChangeText={setCache} autoCorrect={false} autoCapitalize="characters" error={sizeError(cache, sizes[1])} testID="cache-size" />
              </View>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Block size" value={block} onChangeText={setBlock} autoCorrect={false} autoCapitalize="characters" error={sizeError(block, sizes[2])} testID="cache-block" />
              </View>
            </Row>
            <T variant="smallStrong">Mapping</T>
            <Row wrap gap={space.xs}>
              {WAYS.map((w) => (
                <Chip key={w.label} label={w.label} selected={ways === w.ways} onPress={() => setWays(w.ways)} testID={`cache-ways-${w.ways}`} />
              ))}
            </Row>
            {built.error ? (
              <T variant="small" tone="danger" testID="cache-error" accessibilityLiveRegion="polite">
                {built.error} Showing the last cache that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Sizes are in bytes unless you add KB, MB or GB (powers of 1024). If your question counts in words, type the word counts as plain numbers.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="cache-kind">
                {l.kind}
              </T>
              <Badge label={`${l.addressBits}-bit address`} />
            </Row>
            <T variant="bodyStrong" testID="cache-fields" accessibilityLiveRegion="polite">
              {fields.map((f) => `${f.name} ${f.bits}`).join(' | ')} bits
            </T>
            <T variant="small" tone="muted" testID="cache-summary">
              {showSize(l.memory)} memory, {showSize(l.cache)} cache, {showSize(l.block)} blocks: {l.lines} line{l.lines === 1 ? '' : 's'} in {l.sets} set{l.sets === 1 ? '' : 's'}. Tag directory = {l.lines} × {l.tagBits} = {l.tagDirectoryBits} bits.
            </T>
            {l.steps.map((s, i) => (
              <T key={i} variant="small" testID="cache-step">
                {i + 1}. {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Split an address</T>
            <Input label="Address (decimal, 0x1F or 1Fh)" value={address} onChangeText={setAddress} autoCorrect={false} autoCapitalize="none" error={addressError} testID="cache-address" />
            {split ? (
              <>
                <T variant="mono" testID="cache-split-bits">
                  {split.bits}
                </T>
                <T variant="small" testID="cache-split">
                  {[l.tagBits ? `Tag ${split.tag} (${hex(split.tag)})` : '', l.indexBits ? `${l.ways === 1 ? 'line' : 'set'} ${split.index} (${hex(split.index)})` : '', l.offsetBits ? `offset ${split.offset}` : ''].filter(Boolean).join(', ')}. It is in memory block {split.block}.
                </T>
              </>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Hits and misses</T>
            <Input label="References, in order" value={refsText} onChangeText={setRefsText} multiline autoCorrect={false} autoCapitalize="none" style={{ minHeight: 64 }} error={parsedRefs.error} testID="cache-refs" />
            <T variant="smallStrong">The references are</T>
            <Segmented<Unit>
              options={[
                { value: 'address', label: 'Byte addresses' },
                { value: 'block', label: 'Block numbers' },
              ]}
              value={unit}
              onChange={setUnit}
            />
            {l.ways > 1 ? (
              <>
                <T variant="smallStrong">When a set is full, replace</T>
                <Segmented<Policy>
                  options={[
                    { value: 'LRU', label: 'Least recently used' },
                    { value: 'FIFO', label: 'First in' },
                  ]}
                  value={policy}
                  onChange={setPolicy}
                />
              </>
            ) : null}
            {run ? (
              <>
                <T variant="bodyStrong" testID="cache-result" accessibilityLiveRegion="polite">
                  {run.hits} hit{run.hits === 1 ? '' : 's'}, {run.misses} miss{run.misses === 1 ? '' : 'es'}. Hit ratio = {run.hits}/{total} = {((100 * run.hits) / total).toFixed(1)}%.
                </T>
                <MonoTable header={['#', 'Ref', 'Block', place, 'Tag', 'Result', 'What happens']} rows={run.rows} label="Each reference, with the block, set and tag it maps to and whether it is a hit" testID="cache-run" />
                <T variant="smallStrong">Cache at the end{run.contents.length > 16 ? ' (lines that hold a block)' : ''}</T>
                {shown.slice(0, 16).map((c) => (
                  <T key={c} variant="small" testID="cache-contents">
                    {c}
                  </T>
                ))}
                {shown.length > 16 ? (
                  <T variant="caption" tone="muted">
                    and {shown.length - 16} more.
                  </T>
                ) : null}
              </>
            ) : !parsedRefs.error ? (
              <T variant="small" tone="muted" testID="cache-result">
                Type some references, separated by commas or spaces, to see which hit and which miss. Up to 60.
              </T>
            ) : null}
          </Stack>
        </Card>
        <PractiseLink topics="cache_bits,cache_misses" />
      </Stack>
    </Screen>
  );
}
