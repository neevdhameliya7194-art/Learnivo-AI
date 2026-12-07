import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { allocate, effectiveAccessTime, FIT_INFO, MEM_LIMITS, pagingLayout, parsePageTable, parseSizes, translate, type FitAlgorithm } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T, Toggle } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'fit' | 'paging' | 'tlb';
const ALGOS: FitAlgorithm[] = ['first', 'best', 'worst', 'next'];
const whole = (text: string): number | null => (/^\s*\d+\s*$/.test(text) ? Number(text) : null);
const real = (text: string): number | null => (/^\s*(\d+\.?\d*|\.\d+)\s*$/.test(text) ? Number(text) : null);
const n3 = (v: number) => String(Math.round(v * 1000) / 1000);

function FitTab() {
  const [holesText, setHolesText] = useState('100 500 200 300 600');
  const [procsText, setProcsText] = useState('212 417 112 426');
  const [algo, setAlgo] = useState<FitAlgorithm>('first');
  const [fixed, setFixed] = useState(false);
  const holesParsed = useMemo(() => parseSizes(holesText, 'hole sizes', MEM_LIMITS.holes), [holesText]);
  const procsParsed = useMemo(() => parseSizes(procsText, 'process sizes', MEM_LIMITS.processes), [procsText]);
  // The last valid lists stay on screen while a mistake is being corrected.
  const [input, setInput] = useState({ holes: [100, 500, 200, 300, 600], procs: [212, 417, 112, 426] });
  if (holesParsed.sizes && procsParsed.sizes && JSON.stringify({ holes: holesParsed.sizes, procs: procsParsed.sizes }) !== JSON.stringify(input)) setInput({ holes: holesParsed.sizes, procs: procsParsed.sizes });
  const r = useMemo(() => allocate(input.holes, input.procs, algo, fixed), [input, algo, fixed]);
  const all = useMemo(() => ALGOS.map((a) => ({ a, waiting: allocate(input.holes, input.procs, a, fixed).waiting })), [input, fixed]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Input label={fixed ? 'Partition sizes, in memory order' : 'Hole sizes, in memory order'} value={holesText} onChangeText={setHolesText} autoCapitalize="none" autoCorrect={false} error={holesParsed.error} testID="mem-holes" />
          <Input label="Process sizes, in arrival order" value={procsText} onChangeText={setProcsText} autoCapitalize="none" autoCorrect={false} error={procsParsed.error} testID="mem-procs" />
          <Row wrap gap={space.xs}>
            {ALGOS.map((a) => (
              <Chip key={a} label={FIT_INFO[a].name} selected={algo === a} onPress={() => setAlgo(a)} testID={`mem-algo-${a}`} />
            ))}
          </Row>
          <T variant="small" tone="muted">
            {FIT_INFO[algo].rule}
          </T>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" style={{ flex: 1 }}>
              Fixed partitions (one process each)
            </T>
            <Toggle label="Fixed partitions (one process each)" value={fixed} onValueChange={setFixed} testID="mem-fixed" />
          </Row>
          <T variant="caption" tone="faint">
            With fixed partitions off, a hole shrinks when a process is placed in it and a later process can use what is left. Use one unit throughout (K, for example).
          </T>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <Row wrap>
            <T variant="h3" style={{ flex: 1 }} testID="mem-fit-title" accessibilityLiveRegion="polite">
              {FIT_INFO[algo].name}: {r.waiting.length ? `${r.waiting.join(', ')} must wait` : 'all placed'}
            </T>
            <Badge label={r.waiting.length ? 'Not all placed' : 'All placed'} tone={r.waiting.length ? 'warning' : 'accent'} />
          </Row>
          {r.placements.map((p) => (
            <T key={p.process} variant="small" testID="mem-placement">
              {p.process} ({p.size}): {p.hole === null ? p.note : `${fixed ? 'partition' : 'hole'} ${p.hole}, which had ${p.before}. ${p.note}`}
            </T>
          ))}
          <T variant="bodyStrong" testID="mem-free">
            Free at the end: {r.free.join(', ')} (total {r.totalFree})
          </T>
          {r.summary.map((s) => (
            <T key={s} variant="small" testID="mem-summary">
              {s}
            </T>
          ))}
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.xs}>
          <T variant="smallStrong">All four on the same lists</T>
          {all.map(({ a, waiting }) => (
            <T key={a} variant="small" testID="mem-compare">
              {FIT_INFO[a].name}: {waiting.length ? `${waiting.join(', ')} must wait` : 'all placed'}
            </T>
          ))}
        </Stack>
      </Card>
      <PractiseLink topics="fit" />
    </>
  );
}

function PagingTab() {
  const [logical, setLogical] = useState('16');
  const [physical, setPhysical] = useState('15');
  const [pageText, setPageText] = useState('1024');
  const [tableText, setTableText] = useState('5, 6, 1, 2, -, 9');
  const [addrText, setAddrText] = useState('2500');
  const lb = whole(logical);
  const pb = whole(physical);
  const ps = whole(pageText);
  const built = useMemo(() => (lb !== null && pb !== null && ps !== null ? pagingLayout(lb, pb, ps) : { error: 'Type whole numbers in all three boxes.' }), [lb, pb, ps]);
  const [shown, setShown] = useState(() => ({ layout: pagingLayout(16, 15, 1024).layout!, pageSize: 1024, logical: 16 }));
  if (built.layout && ps !== null && lb !== null && (shown.pageSize !== ps || shown.logical !== lb || shown.layout.frameBits !== built.layout.frameBits)) setShown({ layout: built.layout, pageSize: ps, logical: lb });
  const table = useMemo(() => parsePageTable(tableText), [tableText]);
  const addr = whole(addrText);
  const addrError = !addrText.trim() ? null : addr === null ? 'Type the logical address as a whole number.' : addr >= 2 ** shown.logical ? `A ${shown.logical}-bit logical address is at most ${2 ** shown.logical - 1}.` : null;
  const tr = table.table && addr !== null && !addrError ? translate(addr, shown.pageSize, table.table) : null;
  const l = shown.layout;
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.sm}>
            <View style={{ flex: 1, minWidth: 110 }}>
              <Input label="Logical address bits" value={logical} onChangeText={setLogical} keyboardType="number-pad" testID="mem-logical" />
            </View>
            <View style={{ flex: 1, minWidth: 110 }}>
              <Input label="Physical address bits" value={physical} onChangeText={setPhysical} keyboardType="number-pad" testID="mem-physical" />
            </View>
            <View style={{ flex: 1, minWidth: 110 }}>
              <Input label="Page size (bytes)" value={pageText} onChangeText={setPageText} keyboardType="number-pad" testID="mem-page" />
            </View>
          </Row>
          {built.error ? (
            <T variant="small" tone="danger" testID="mem-paging-error" accessibilityLiveRegion="polite">
              {built.error} Showing the last layout that worked.
            </T>
          ) : null}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="mem-fields" accessibilityLiveRegion="polite">
            Page number {l.pageBits} bits | Offset {l.offsetBits} bits
          </T>
          <T variant="bodyStrong" testID="mem-counts">
            {l.pages} pages, {l.frames} frames, {l.frameBits}-bit frame numbers
          </T>
          {l.steps.map((s, i) => (
            <T key={i} variant="small" testID="mem-paging-step">
              {i + 1}. {s}
            </T>
          ))}
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.sm}>
          <T variant="h3">Translate an address</T>
          <Input label="Page table: the frame of page 0, 1, 2, … (- if not in memory)" value={tableText} onChangeText={setTableText} autoCapitalize="none" autoCorrect={false} error={table.error} testID="mem-table" />
          <Input label="Logical address (decimal)" value={addrText} onChangeText={setAddrText} keyboardType="number-pad" error={addrError} testID="mem-address" />
          {tr ? (
            <>
              <T variant="bodyStrong" testID="mem-physical-address" accessibilityLiveRegion="polite">
                {tr.outcome === 'ok' ? `Physical address = ${tr.physical}` : tr.outcome === 'page fault' ? 'Page fault' : 'Invalid address'}
              </T>
              {tr.steps.map((s, i) => (
                <T key={i} variant="small" testID="mem-translate-step">
                  {i + 1}. {s}
                </T>
              ))}
            </>
          ) : null}
          {table.table ? <MonoTable header={['Page', 'Frame']} rows={table.table.map((f, i) => [String(i), f === null ? 'not in memory' : String(f)])} label="The page table" testID="mem-table-view" /> : null}
        </Stack>
      </Card>
      <PractiseLink topics="translate" />
    </>
  );
}

function TlbTab() {
  const [hitText, setHitText] = useState('80');
  const [tlbText, setTlbText] = useState('20');
  const [memText, setMemText] = useState('100');
  const hit = real(hitText);
  const tlb = real(tlbText);
  const mem = real(memText);
  const res = useMemo(() => (hit !== null && tlb !== null && mem !== null ? effectiveAccessTime(hit / 100, tlb, mem) : { error: 'Type a number in all three boxes.' }), [hit, tlb, mem]);
  const [shown, setShown] = useState(() => effectiveAccessTime(0.8, 20, 100));
  if (res.eat !== undefined && (res.eat !== shown.eat || res.hit !== shown.hit || res.miss !== shown.miss)) setShown(res);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.sm}>
            <View style={{ flex: 1, minWidth: 110 }}>
              <Input label="TLB hit ratio (%)" value={hitText} onChangeText={setHitText} keyboardType="decimal-pad" testID="mem-hit" />
            </View>
            <View style={{ flex: 1, minWidth: 110 }}>
              <Input label="TLB search time (ns)" value={tlbText} onChangeText={setTlbText} keyboardType="decimal-pad" testID="mem-tlb" />
            </View>
            <View style={{ flex: 1, minWidth: 110 }}>
              <Input label="Memory access time (ns)" value={memText} onChangeText={setMemText} keyboardType="decimal-pad" testID="mem-mem" />
            </View>
          </Row>
          {res.error ? (
            <T variant="small" tone="danger" testID="mem-tlb-error" accessibilityLiveRegion="polite">
              {res.error} Showing the last answer that worked.
            </T>
          ) : null}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="mem-eat" accessibilityLiveRegion="polite">
            Effective access time = {n3(shown.eat!)} ns
          </T>
          {shown.steps!.map((s, i) => (
            <T key={i} variant="small" testID="mem-eat-step">
              {i + 1}. {s}
            </T>
          ))}
          <T variant="caption" tone="faint">
            This is the usual single-level page table model: a TLB miss costs one extra memory access to read the page table. Page faults are not included.
          </T>
        </Stack>
      </Card>
      <PractiseLink topics="eat" />
    </>
  );
}

export default function MemoryLab() {
  const [tab, setTab] = useState<Tab>('fit');
  return (
    <Screen title="Memory management" subtitle="Placing processes in holes, paging address translation, and access time with a TLB." back>
      <Stack gap={space.md}>
        <Segmented<Tab>
          options={[
            { value: 'fit', label: 'Allocation' },
            { value: 'paging', label: 'Paging' },
            { value: 'tlb', label: 'TLB time' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'fit' ? <FitTab /> : tab === 'paging' ? <PagingTab /> : <TlbTab />}
      </Stack>
    </Screen>
  );
}
