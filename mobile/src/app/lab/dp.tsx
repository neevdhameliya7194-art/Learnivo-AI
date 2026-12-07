import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { checkDpString, checkKnapsack, DP_LIMITS, editDistance, knapsack, lcs, matrixChain, parseDims, parseKeys, type ChainResult, type DpCell, type EditResult, type KnapsackResult, type LcsResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Mode = 'lcs' | 'knapsack' | 'edit' | 'chain';
const MODES: { id: Mode; label: string }[] = [
  { id: 'lcs', label: 'LCS' },
  { id: 'knapsack', label: '0/1 knapsack' },
  { id: 'edit', label: 'Edit distance' },
  { id: 'chain', label: 'Matrix chain' },
];
// A fixed-width mark: a plain space would be collapsed in a browser.
const NB = String.fromCharCode(160);
const cell = (c: DpCell) => `${c.v}${c.on ? '•' : NB}`;
const PATH_NOTE = '• marks the cells the traceback passes through.';

function Steps({ items, testID }: { items: string[]; testID: string }) {
  return (
    <>
      {items.map((s, i) => (
        <T key={i} variant="small" testID={testID}>
          {i + 1}. {s}
        </T>
      ))}
    </>
  );
}

function StringPair({ a, b, setA, setB, labels, examples, prefix }: { a: string; b: string; setA: (s: string) => void; setB: (s: string) => void; labels: [string, string]; examples: readonly (readonly [string, string])[]; prefix: string }) {
  return (
    <Stack gap={space.sm}>
      <Row wrap gap={space.xs}>
        {examples.map(([x, y], i) => (
          <Chip
            key={x + y}
            label={`${x}, ${y}`}
            selected={a === x && b === y}
            onPress={() => {
              setA(x);
              setB(y);
            }}
            testID={`${prefix}-example-${i}`}
          />
        ))}
      </Row>
      <Row wrap gap={space.sm}>
        <View style={{ flex: 1, minWidth: 130 }}>
          <Input label={labels[0]} value={a} onChangeText={setA} autoCorrect={false} autoCapitalize="none" error={checkDpString(a, 'the first string')} testID={`${prefix}-a`} />
        </View>
        <View style={{ flex: 1, minWidth: 130 }}>
          <Input label={labels[1]} value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" error={checkDpString(b, 'the second string')} testID={`${prefix}-b`} />
        </View>
      </Row>
    </Stack>
  );
}

function stringTable(a: string, b: string, table: DpCell[][]) {
  return { header: ['', '∅', ...b.split('')], rows: table.map((row, i) => [i === 0 ? '∅' : a[i - 1]!, ...row.map(cell)]) };
}

function LcsTab() {
  const [a, setA] = useState('ABCBDAB');
  const [b, setB] = useState('BDCABA');
  const ok = !checkDpString(a, 'x') && !checkDpString(b, 'x');
  const fresh = useMemo(() => (ok ? lcs(a, b) : null), [a, b, ok]);
  // The last valid table stays on screen while a mistake is being corrected.
  const [r, setR] = useState<LcsResult>(() => lcs('ABCBDAB', 'BDCABA'));
  if (fresh && (fresh.a !== r.a || fresh.b !== r.b)) setR(fresh);
  const t = stringTable(r.a, r.b, r.table);
  return (
    <>
      <Card>
        <StringPair a={a} b={b} setA={setA} setB={setB} labels={['First string (rows)', 'Second string (columns)']} examples={[['ABCBDAB', 'BDCABA'], ['AGGTAB', 'GXTXAYB'], ['STONE', 'LONGEST']]} prefix="lcs" />
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="dp-answer" accessibilityLiveRegion="polite">
            LCS length = {r.length}
            {r.length ? `: ${r.lcs}` : ' (nothing in common)'}
          </T>
          <MonoTable header={t.header} rows={t.rows} label={`The LCS table for ${r.a} down the side and ${r.b} across the top`} testID="dp-table" />
          <T variant="caption" tone="muted">
            {PATH_NOTE} A cell is the diagonal cell + 1 when the two letters match, otherwise the larger of the cell above and the cell to the left.
          </T>
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.xs}>
          <T variant="h3">Traceback, from the bottom-right cell</T>
          <Steps items={r.steps} testID="dp-step" />
          <T variant="caption" tone="faint">
            When the cell above and the cell to the left are equal, this goes up. Going left instead can give a different subsequence of the same length; both are correct.
          </T>
        </Stack>
      </Card>
    </>
  );
}

function KnapsackTab() {
  const [wText, setWText] = useState('1, 3, 4, 5');
  const [vText, setVText] = useState('1, 4, 5, 7');
  const [cText, setCText] = useState('7');
  const w = parseKeys(wText, 99, 'weights', 9999);
  const v = parseKeys(vText, 99, 'values', 9999);
  const cap = /^\d+$/.test(cText.trim()) ? Number(cText.trim()) : NaN;
  const problem = w.error ?? v.error ?? checkKnapsack(w.keys!, v.keys!, cap);
  const fresh = useMemo(() => (problem ? null : knapsack(w.keys!, v.keys!, cap)), [wText, vText, cText, problem]); // eslint-disable-line react-hooks/exhaustive-deps
  const [r, setR] = useState<KnapsackResult>(() => knapsack([1, 3, 4, 5], [1, 4, 5, 7], 7));
  if (fresh && (fresh.weights.join() !== r.weights.join() || fresh.values.join() !== r.values.join() || fresh.capacity !== r.capacity)) setR(fresh);
  const examples = [
    { label: '4 items, capacity 7', w: '1, 3, 4, 5', v: '1, 4, 5, 7', c: '7' },
    { label: '3 items, capacity 5', w: '1, 2, 3', v: '60, 100, 120', c: '5' },
    { label: '5 items, capacity 10', w: '2, 3, 4, 5, 9', v: '3, 4, 5, 8, 10', c: '10' },
  ];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {examples.map((e, i) => (
              <Chip
                key={e.label}
                label={e.label}
                selected={wText === e.w && vText === e.v && cText === e.c}
                onPress={() => {
                  setWText(e.w);
                  setVText(e.v);
                  setCText(e.c);
                }}
                testID={`knap-example-${i}`}
              />
            ))}
          </Row>
          <Input label={`Weights (up to ${DP_LIMITS.maxItems} items)`} value={wText} onChangeText={setWText} autoCorrect={false} testID="knap-weights" />
          <Input label="Values, in the same order" value={vText} onChangeText={setVText} autoCorrect={false} testID="knap-values" />
          <Input label={`Capacity (1 to ${DP_LIMITS.maxCapacity})`} value={cText} onChangeText={setCText} keyboardType="number-pad" testID="knap-capacity" />
          {problem ? (
            <T variant="small" tone="danger" testID="dp-error" accessibilityLiveRegion="polite">
              {problem} Showing the last answer that worked.
            </T>
          ) : null}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="dp-answer" accessibilityLiveRegion="polite">
            Best value = {r.best}
          </T>
          <T variant="bodyStrong" testID="dp-taken">
            {r.taken.length ? `Take item${r.taken.length === 1 ? '' : 's'} ${r.taken.join(', ')}: weight ${r.weight} of ${r.capacity}.` : 'Nothing fits.'}
          </T>
          <MonoTable header={['Item', ...Array.from({ length: r.capacity + 1 }, (_, i) => `${i}${NB}`)]} rows={r.table.map((row, i) => [String(i), ...row.map(cell)])} label="The knapsack table: one row per item, one column per capacity from 0" testID="dp-table" />
          <T variant="caption" tone="muted">
            {PATH_NOTE} Row i uses the first i items. A cell is the larger of the cell above (leave item i) and value i + the cell above at capacity − weight i (take it).
          </T>
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.xs}>
          <T variant="h3">Which items, from the last row</T>
          <Steps items={r.steps} testID="dp-step" />
          <T variant="caption" tone="faint">
            Each item is taken whole or not at all. If items can be split, the greedy value-per-weight method applies instead and usually gives a larger answer.
          </T>
        </Stack>
      </Card>
    </>
  );
}

function EditTab() {
  const [a, setA] = useState('kitten');
  const [b, setB] = useState('sitting');
  const ok = !checkDpString(a, 'x') && !checkDpString(b, 'x');
  const fresh = useMemo(() => (ok ? editDistance(a, b) : null), [a, b, ok]);
  const [r, setR] = useState<EditResult>(() => editDistance('kitten', 'sitting'));
  if (fresh && (fresh.a !== r.a || fresh.b !== r.b)) setR(fresh);
  const t = stringTable(r.a, r.b, r.table);
  return (
    <>
      <Card>
        <StringPair a={a} b={b} setA={setA} setB={setB} labels={['Change this (rows)', 'Into this (columns)']} examples={[['kitten', 'sitting'], ['SUNDAY', 'SATURDAY'], ['intention', 'execution']]} prefix="edit" />
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="dp-answer" accessibilityLiveRegion="polite">
            Edit distance = {r.distance}
          </T>
          <MonoTable header={t.header} rows={t.rows} label={`The edit distance table for ${r.a} down the side and ${r.b} across the top`} testID="dp-table" />
          <T variant="caption" tone="muted">
            {PATH_NOTE} A cell is the diagonal cell when the letters match, otherwise 1 + the smallest of the diagonal (replace), above (delete) and left (insert) cells.
          </T>
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.xs}>
          <T variant="h3">One shortest list of edits</T>
          <Steps items={r.ops} testID="dp-step" />
          <T variant="caption" tone="faint">
            Insert, delete and replace each cost 1 (Levenshtein distance). Capital and small letters count as different.
          </T>
        </Stack>
      </Card>
    </>
  );
}

function ChainTab() {
  const [text, setText] = useState('30, 35, 15, 5, 10, 20, 25');
  const parsed = useMemo(() => parseDims(text), [text]);
  const [r, setR] = useState<ChainResult>(() => matrixChain([30, 35, 15, 5, 10, 20, 25]));
  if (parsed.dims && parsed.dims.join() !== r.dims.join()) setR(matrixChain(parsed.dims));
  const n = r.dims.length - 1;
  const head = ['', ...Array.from({ length: n }, (_, j) => `j=${j + 1}`)];
  const grid = (m: (number | null)[][], skipDiagonal: boolean) => m.map((row, i) => [`i=${i + 1}`, ...row.map((v, j) => (v === null || (skipDiagonal && i === j) ? '-' : String(v)))]);
  const examples = ['30, 35, 15, 5, 10, 20, 25', '10, 20, 30, 40, 30', '40, 20, 30, 10, 30', '5, 10, 3, 12, 5, 50, 6'];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {examples.map((e, i) => (
              <Chip key={e} label={`${e.split(',').length - 1} matrices`} selected={text === e} onPress={() => setText(e)} testID={`chain-example-${i}`} />
            ))}
          </Row>
          <Input label="Dimensions p₀, p₁, … (matrix Aᵢ is pᵢ₋₁ × pᵢ)" value={text} onChangeText={setText} autoCorrect={false} error={parsed.error} testID="chain-dims" />
          <T variant="small" tone="muted" testID="chain-sizes">
            {Array.from({ length: n }, (_, i) => `A${i + 1}: ${r.dims[i]} × ${r.dims[i + 1]}`).join(', ')}
          </T>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="dp-answer" accessibilityLiveRegion="polite">
            Fewest multiplications = {r.best}
          </T>
          <T variant="bodyStrong" testID="dp-order">
            Order: {r.order}
          </T>
          <T variant="smallStrong">Cost table m[i, j]</T>
          <MonoTable header={head} rows={grid(r.cost, false)} label="The cost table: the fewest scalar multiplications for the product of matrices i to j" testID="dp-table" />
          <T variant="smallStrong">Split table s[i, j]</T>
          <MonoTable header={head} rows={grid(r.split, true)} label="The split table: the best place k to split the product of matrices i to j" testID="dp-split" />
        </Stack>
      </Card>
      {r.steps.length ? (
        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working, shortest chains first</T>
            <T variant="caption" tone="muted">
              m[i, j] = the smallest, over every split k, of m[i, k] + m[k+1, j] + pᵢ₋₁ × pₖ × pⱼ
            </T>
            <Steps items={r.steps} testID="dp-step" />
          </Stack>
        </Card>
      ) : null}
    </>
  );
}

export default function DpLab() {
  const [mode, setMode] = useState<Mode>('lcs');
  return (
    <Screen title="Dynamic programming" subtitle="The filled table and the traceback for four classic problems." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          {MODES.map((m) => (
            <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`dp-mode-${m.id}`} />
          ))}
        </Row>
        {mode === 'lcs' ? <LcsTab /> : mode === 'knapsack' ? <KnapsackTab /> : mode === 'edit' ? <EditTab /> : <ChainTab />}
        <PractiseLink topics="lcs,knapsack,edit,mcm" />
      </Stack>
    </Screen>
  );
}
