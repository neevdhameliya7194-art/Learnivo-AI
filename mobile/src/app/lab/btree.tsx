import { useState } from 'react';
import { View } from 'react-native';
import { btreeInsertAll, BTREE_LIMITS, nodeOrder, parseBKeys, showLevels, type BTreeResult, type OrderResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'insert' | 'order';
type Kind = 'btree' | 'bplus-internal' | 'bplus-leaf';
const EXAMPLES = [
  { label: 'Order 3: 10 to 50', keys: '10, 20, 30, 40, 50', order: 3 },
  { label: 'Order 5: 1 to 9', keys: '1, 2, 3, 4, 5, 6, 7, 8, 9', order: 5 },
  { label: 'Order 4, mixed', keys: '50, 20, 70, 10, 30, 60, 80, 25, 27, 5', order: 4 },
] as const;
const num = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);

/** A tree as lines of text, one per level. Shown in a fixed-width font so nodes line up. */
function Tree({ levels, label, testID }: { levels: number[][][]; label: string; testID?: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${showLevels(levels).map((l, i) => `level ${i + 1}, ${l}`).join('; ')}`} testID={testID}>
      {showLevels(levels).map((line, i) => (
        <T key={i} variant="mono">
          {line}
        </T>
      ))}
    </View>
  );
}

function InsertTab() {
  const [text, setText] = useState<string>(EXAMPLES[0].keys);
  const [order, setOrder] = useState<number>(EXAMPLES[0].order);
  const parsed = parseBKeys(text);
  const out = parsed.error ? { error: parsed.error } : btreeInsertAll(parsed.keys!, order);
  // The last valid tree stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ r: BTreeResult; key: string }>(() => ({ r: btreeInsertAll([10, 20, 30, 40, 50], 3) as BTreeResult, key: '3|10,20,30,40,50' }));
  const key = `${order}|${parsed.keys?.join(',')}`;
  if (!('error' in out) && last.key !== key) setLast({ r: out, key });
  const { r } = last;
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {EXAMPLES.map((e, i) => (
              <Chip
                key={e.label}
                label={e.label}
                selected={text === e.keys && order === e.order}
                onPress={() => {
                  setText(e.keys);
                  setOrder(e.order);
                }}
                testID={`btree-example-${i}`}
              />
            ))}
          </Row>
          <Input label={`Keys in the order they are inserted (up to ${BTREE_LIMITS.maxKeys})`} value={text} onChangeText={setText} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="btree-keys" />
          <T variant="smallStrong">Order m (most children a node can have)</T>
          <Row wrap gap={space.xs}>
            {[3, 4, 5, 6].map((m) => (
              <Chip key={m} label={String(m)} selected={order === m} onPress={() => setOrder(m)} testID={`btree-order-${m}`} />
            ))}
          </Row>
          {'error' in out ? (
            <T variant="small" tone="danger" testID="btree-error" accessibilityLiveRegion="polite">
              {out.error} Showing the last tree that worked.
            </T>
          ) : null}
        </Stack>
      </Card>

      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="btree-title" accessibilityLiveRegion="polite">
            {`Finished tree: ${r.height} level${r.height === 1 ? '' : 's'}, ${r.nodes} node${r.nodes === 1 ? '' : 's'}, ${r.splits} split${r.splits === 1 ? '' : 's'}`}
          </T>
          <Tree levels={r.levels} label="The finished B-tree" testID="btree-final" />
          <T variant="small" tone="muted" testID="btree-rules">
            Order {r.order}: every node holds at most {r.maxKeys} keys, and every node except the root at least {r.minKeys}. All leaves are on the same level.
          </T>
        </Stack>
      </Card>

      {r.steps.map((s, i) => (
        <Card key={i} testID="btree-step">
          <Stack gap={space.xs}>
            <T variant="smallStrong">
              {i + 1}. Insert {s.key}
            </T>
            {s.notes.map((n) => (
              <T key={n} variant="small" testID="btree-note">
                {n}
              </T>
            ))}
            <Tree levels={s.levels} label={`The tree after inserting ${s.key}`} />
          </Stack>
        </Card>
      ))}
    </>
  );
}

function OrderTab() {
  const [kind, setKind] = useState<Kind>('btree');
  const [block, setBlock] = useState('512');
  const [key, setKey] = useState('9');
  const [bp, setBp] = useState('6');
  const [rp, setRp] = useState('7');
  const out = nodeOrder(kind, num(block), num(key), num(bp), num(rp));
  const [last, setLast] = useState<OrderResult>(() => nodeOrder('btree', 512, 9, 6, 7) as OrderResult);
  if (!('error' in out) && out.steps.join() !== last.steps.join()) setLast(out);
  const r = 'error' in out ? last : out;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 130 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="number-pad" testID={id} />
    </View>
  );
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            <Chip label="B-tree node" selected={kind === 'btree'} onPress={() => setKind('btree')} testID="order-kind-btree" />
            <Chip label="B+ tree internal node" selected={kind === 'bplus-internal'} onPress={() => setKind('bplus-internal')} testID="order-kind-internal" />
            <Chip label="B+ tree leaf" selected={kind === 'bplus-leaf'} onPress={() => setKind('bplus-leaf')} testID="order-kind-leaf" />
          </Row>
          <Row wrap gap={space.sm}>
            {field('Block size (bytes)', block, setBlock, 'order-block')}
            {field('Key size (bytes)', key, setKey, 'order-key')}
          </Row>
          <Row wrap gap={space.sm}>
            {field('Block pointer (bytes)', bp, setBp, 'order-bp')}
            {field('Record pointer (bytes)', rp, setRp, 'order-rp')}
          </Row>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          {'error' in out ? (
            <T variant="small" tone="danger" testID="order-error" accessibilityLiveRegion="polite">
              {out.error} Showing the last answer that worked.
            </T>
          ) : null}
          <T variant="h3" testID="order-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
          {r.steps.map((s, i) => (
            <T key={i} variant="small" testID="order-step">
              {i + 1}. {s}
            </T>
          ))}
          {r.notes.map((n) => (
            <T key={n} variant="small" tone="muted" testID="order-note">
              {n}
            </T>
          ))}
        </Stack>
      </Card>
    </>
  );
}

export default function BTreeLab() {
  const [tab, setTab] = useState<Tab>('insert');
  return (
    <Screen title="B-trees" subtitle="Insert keys and watch every split; find the order that fits a disk block." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Insert keys" selected={tab === 'insert'} onPress={() => setTab('insert')} testID="btree-tab-insert" />
          <Chip label="Order from block size" selected={tab === 'order'} onPress={() => setTab('order')} testID="btree-tab-order" />
        </Row>
        {tab === 'insert' ? <InsertTab /> : <OrderTab />}
        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A new key always goes into a leaf. A node with too many keys splits in two and its middle key moves up; if the root splits, the tree grows one level. That is why every leaf stays at the same depth.</T>
            <T variant="caption" tone="faint">
              Books differ. Here order m means at most m children. When a node with an even number of keys splits, the left-middle key moves up; some books move the right-middle one, which gives a different but equally valid tree. Some books define order as the minimum number of keys instead.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="btree" />
      </Stack>
    </Screen>
  );
}
