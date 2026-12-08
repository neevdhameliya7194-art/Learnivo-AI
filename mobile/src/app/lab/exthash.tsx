import { useState } from 'react';
import { extendibleHash, parseExtKeys, type ExtResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Eleven keys, size 2', keys: '16, 4, 6, 22, 24, 10, 31, 7, 9, 20, 26', cap: 2 },
  { label: 'Split without doubling', keys: '0, 2, 4, 1, 3, 5', cap: 2 },
  { label: 'Size 3', keys: '1, 4, 5, 7, 10, 12, 15, 16, 19, 21, 32', cap: 3 },
  { label: 'Size 1', keys: '2, 5, 6, 9', cap: 1 },
] as const;
const SIZES = [1, 2, 3, 4] as const;

interface Shown {
  key: string;
  r: ExtResult;
}
const solve = (keys: string, cap: number): { shown?: Shown; error?: string } => {
  const p = parseExtKeys(keys);
  if (!p.keys) return { error: p.error };
  const out = extendibleHash(p.keys, cap);
  if (!out.result) return { error: out.error };
  return { shown: { key: `${p.keys.join(',')}|${cap}`, r: out.result } };
};

export default function ExtendibleHashingLab() {
  const [keys, setKeys] = useState<string>(EXAMPLES[0].keys);
  const [cap, setCap] = useState<number>(EXAMPLES[0].cap);
  const now = solve(keys, cap);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].keys, EXAMPLES[0].cap).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;

  return (
    <Screen title="Extendible hashing" subtitle="A hash file that grows one bucket at a time: the directory, global and local depths, splits and doubling." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keys === e.keys && cap === e.cap}
                  onPress={() => {
                    setKeys(e.keys);
                    setCap(e.cap);
                  }}
                  testID={`ext-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Keys, in the order they are inserted" value={keys} onChangeText={setKeys} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ext-keys" />
            <T variant="smallStrong">Keys per bucket</T>
            <Row wrap gap={space.xs}>
              {SIZES.map((n) => (
                <Chip key={n} label={`${n} key${n === 1 ? '' : 's'}`} selected={cap === n} onPress={() => setCap(n)} testID={`ext-cap-${n}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="ext-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 24 whole numbers from 0 to 9999. The hash is the key itself in binary, and the directory uses its last (least significant) bits. Some books use the first bits instead: the method is the same, but the tables look different.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ext-answer" accessibilityLiveRegion="polite">
              Global depth {r.final.globalDepth}, {r.final.buckets.length} bucket{r.final.buckets.length === 1 ? '' : 's'}
            </T>
            <T variant="small" testID="ext-count">
              {r.countLine}
            </T>
            {r.skipped.length ? (
              <T variant="small" tone="muted" testID="ext-skipped">
                Left out because {r.skipped.length === 1 ? 'it was' : 'they were'} already in the file: {r.skipped.join(', ')}.
              </T>
            ) : null}
            <T variant="smallStrong">Directory</T>
            <MonoTable header={['Last bits', 'Bucket']} rows={r.final.directory.map((d) => [d.bits, d.bucket])} label="The directory: the last bits of a key and the bucket that entry points to" testID="ext-directory" />
            <T variant="smallStrong">Buckets</T>
            <MonoTable
              header={['Bucket', 'Local depth', 'Keys']}
              rows={r.final.buckets.map((b) => [b.name, String(b.depth), b.keys.length ? b.keys.join(', ') : 'empty'])}
              label="Every bucket with its local depth and the keys in it"
              testID="ext-buckets"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Insert by insert</T>
            {r.steps.map((s, i) => (
              <Stack key={`${i}-${s.key}`} gap={space.xs}>
                <T variant="smallStrong" testID={`ext-step-${i}`}>
                  {i + 1}. Insert {s.key} = {s.binary} in binary{s.splits ? ` (${s.splits} split${s.splits === 1 ? '' : 's'}${s.doubled ? `, directory doubled${s.doubled > 1 ? ` ${s.doubled} times` : ''}` : ''})` : ''}
                </T>
                {s.events.map((e, j) => (
                  <T key={j} variant="small" testID={`ext-event-${i}-${j}`}>
                    {e}
                  </T>
                ))}
                <T variant="caption" tone="muted" testID={`ext-state-${i}`}>
                  {s.state.summary}
                </T>
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The global depth g is how many bits the directory uses, so it has 2^g entries. A bucket of local depth d is shared by 2^(g − d) entries.'}</T>
            <T variant="small">{'When a full bucket has d = g, the directory doubles first. When d < g, only the bucket splits. Either way just one bucket is rehashed, which is the point of the method.'}</T>
            <T variant="caption" tone="faint">
              {'This shows inserts only: deleting keys, merging buckets and overflow pages are not here. If more keys than fit in one bucket share their last 6 bits, the lab stops rather than grow the directory past 64 entries; a real system would use an overflow page.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="exthash" />
      </Stack>
    </Screen>
  );
}
