import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { buildHeap, DS_LIMITS, heapExtract, heapInsert, heapLayout, parseKeys, type HeapKind, type HeapStep } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, MAX_CONTENT_WIDTH, space } from '@/theme/tokens';

type Op = 'build' | 'insert' | 'extract';
const EXAMPLES = [
  { label: 'Textbook', values: '4, 1, 3, 2, 16, 9, 10, 14, 8, 7' },
  { label: 'Sorted input', values: '1, 2, 3, 4, 5, 6, 7' },
  { label: 'Six values', values: '9, 4, 7, 1, 8, 2' },
] as const;
const START = EXAMPLES[0].values;

export default function HeapLab() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const [text, setText] = useState<string>(START);
  const [kind, setKind] = useState<HeapKind>('max');
  const [op, setOp] = useState<Op>('build');
  const [valueText, setValueText] = useState('15');
  const parsed = useMemo(() => parseKeys(text, DS_LIMITS.maxHeap, 'values', DS_LIMITS.maxHeapValue), [text]);
  // The last valid list stays on screen while a mistake is being corrected.
  const [values, setValues] = useState<number[]>(() => parseKeys(START, DS_LIMITS.maxHeap).keys!);
  if (parsed.keys && parsed.keys.join(',') !== values.join(',')) setValues(parsed.keys);
  const added = /^\d+$/.test(valueText.trim()) && Number(valueText.trim()) <= DS_LIMITS.maxHeapValue ? Number(valueText.trim()) : null;
  const full = values.length >= DS_LIMITS.maxHeap;

  const built = useMemo(() => buildHeap(values, kind), [values, kind]);
  const run = useMemo<{ steps: HeapStep[]; summary: string }>(() => {
    if (op === 'build') return { steps: built.steps, summary: `${kind === 'max' ? 'Max' : 'Min'}-heap: ${built.heap.join(', ')}. Built with ${built.swaps} swap${built.swaps === 1 ? '' : 's'}.` };
    const first: HeapStep = { text: `Start from the ${kind}-heap built from your values.`, array: built.heap, touched: [] };
    if (op === 'insert') {
      if (added === null || full) return { steps: [first], summary: full ? `The tree drawing holds at most ${DS_LIMITS.maxHeap} values. Remove one to insert another.` : `Type a whole number from 0 to ${DS_LIMITS.maxHeapValue} to insert.` };
      const r = heapInsert(built.heap, added, kind);
      return { steps: [first, ...r.steps], summary: `After inserting ${added}: ${r.heap.join(', ')}.` };
    }
    const r = heapExtract(built.heap, kind);
    return { steps: [first, ...r.steps], summary: `Removed ${r.removed}. Heap: ${r.heap.length ? r.heap.join(', ') : 'empty'}.` };
  }, [op, built, kind, added, full]);

  const s = useStepper(run.steps.length, `${values.join(',')}|${kind}|${op}|${added}`);
  const f = run.steps[Math.min(s.index, run.steps.length - 1)]!;
  const w = Math.min(width, MAX_CONTENT_WIDTH) - space.lg * 4;
  const nodes = heapLayout(f.array.length);
  const levels = nodes.length ? nodes[nodes.length - 1]!.level + 1 : 1;
  const h = 36 + levels * 56;
  const at = (n: { x: number; level: number }) => ({ x: n.x * w, y: 26 + n.level * 56 });
  const swap = f.touched.length === 2;

  return (
    <Screen title="Binary heap" subtitle="Build a heap bottom-up, insert and remove the root, swap by swap." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.values} onPress={() => setText(e.values)} testID={`heap-example-${i}`} />
              ))}
            </Row>
            <Input label={`Values (up to ${DS_LIMITS.maxHeap})`} value={text} onChangeText={setText} autoCorrect={false} error={parsed.error} testID="heap-values" />
            <Segmented<HeapKind>
              options={[
                { value: 'max', label: 'Max-heap' },
                { value: 'min', label: 'Min-heap' },
              ]}
              value={kind}
              onChange={setKind}
            />
            <T variant="smallStrong">Show</T>
            <Row wrap gap={space.xs}>
              <Chip label="Build heap" selected={op === 'build'} onPress={() => setOp('build')} testID="heap-op-build" />
              <Chip label="Insert a value" selected={op === 'insert'} onPress={() => setOp('insert')} testID="heap-op-insert" />
              <Chip label={kind === 'max' ? 'Remove the maximum' : 'Remove the minimum'} selected={op === 'extract'} onPress={() => setOp('extract')} testID="heap-op-extract" />
            </Row>
            {op === 'insert' ? <Input label="Value to insert" value={valueText} onChangeText={setValueText} keyboardType="number-pad" error={added === null ? `Type a whole number from 0 to ${DS_LIMITS.maxHeapValue}.` : null} testID="heap-insert-value" /> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <View accessible accessibilityRole="image" accessibilityLabel={f.array.length ? `Heap as a tree, level by level: ${f.array.join(', ')}. Root ${f.array[0]}.` : 'Empty heap'}>
              <Svg width={w} height={h}>
                {nodes.map((n) => {
                  if (n.parent === null) return null;
                  const p = at(nodes[n.parent]!);
                  const q = at(n);
                  const hot = swap && f.touched.includes(n.index) && f.touched.includes(n.parent);
                  return <Line key={`e${n.index}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={hot ? c.secondary : c.border} strokeWidth={hot ? 4 : 2} />;
                })}
                {nodes.map((n) => {
                  const p = at(n);
                  const hl = f.touched.includes(n.index);
                  return (
                    <G key={`n${n.index}`}>
                      <Circle cx={p.x} cy={p.y} r={15} fill={hl ? c.warning : c.card} stroke={c.text} strokeWidth={hl ? 3 : 1} />
                      <SvgText x={p.x} y={p.y + 4} fontSize={11} fontFamily={fonts.bodySemi} fontWeight="700" fill={hl ? c.bg : c.text} textAnchor="middle">
                        {String(f.array[n.index])}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>
            </View>
            <MonoTable header={f.array.map((_, i) => String(i))} rows={[f.array.map(String)]} label="The same heap as an array, with the index above each value" testID="heap-array" />
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="●" label={swap ? 'Just swapped' : 'Looked at'} />
            </Row>
            <StepControls s={s} note={f.text} />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3">Result</T>
            <T variant="bodyStrong" testID="heap-result" accessibilityLiveRegion="polite">
              {run.summary}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">The node at index i has its children at 2i + 1 and 2i + 2 and its parent at ⌊(i − 1)/2⌋, counting from 0.</T>
            <T variant="small">Building bottom-up sifts down each parent, starting from index ⌊n/2⌋ − 1, and takes O(n) in total. Inserting the values one at a time takes O(n log n) and can give a different heap.</T>
            <T variant="small">Insert and remove-root each take O(log n). Removing the root n times gives heap sort, O(n log n).</T>
          </Stack>
        </Card>
        <PractiseLink topics="heap" />
      </Stack>
    </Screen>
  );
}
