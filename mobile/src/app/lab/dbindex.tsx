import { useState } from 'react';
import { parseIndexInput, solveIndex, type IndexKind, type IndexResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook file', records: '30000', recordSize: '100', blockSize: '1024', keySize: '9', pointerSize: '6' },
  { label: 'Large table', records: '1000000', recordSize: '200', blockSize: '4096', keySize: '8', pointerSize: '8' },
  { label: 'Tiny file', records: '5', recordSize: '100', blockSize: '1024', keySize: '9', pointerSize: '6' },
] as const;
const big = (x: number) => x.toLocaleString('en-US');

export default function DbIndexLab() {
  const [records, setRecords] = useState<string>(EXAMPLES[0].records);
  const [recordSize, setRecordSize] = useState<string>(EXAMPLES[0].recordSize);
  const [blockSize, setBlockSize] = useState<string>(EXAMPLES[0].blockSize);
  const [keySize, setKeySize] = useState<string>(EXAMPLES[0].keySize);
  const [pointerSize, setPointerSize] = useState<string>(EXAMPLES[0].pointerSize);
  const [kind, setKind] = useState<IndexKind>('primary');
  const p = parseIndexInput(records, recordSize, blockSize, keySize, pointerSize);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IndexResult>(() => solveIndex({ records: 30000, recordSize: 100, blockSize: 1024, keySize: 9, pointerSize: 6, kind: 'primary' }));
  const v = p.values;
  if (v && (v.records !== last.records || v.recordSize !== last.recordSize || v.blockSize !== last.blockSize || v.keySize !== last.keySize || v.pointerSize !== last.pointerSize || kind !== last.kind)) setLast(solveIndex({ ...v, kind }));
  const r = last;

  return (
    <Screen title="File indexing" subtitle="Blocks of a data file, the cost of searching it, and how a single-level or multilevel index cuts the block accesses." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={records === e.records && recordSize === e.recordSize && blockSize === e.blockSize && keySize === e.keySize && pointerSize === e.pointerSize}
                  onPress={() => {
                    setRecords(e.records);
                    setRecordSize(e.recordSize);
                    setBlockSize(e.blockSize);
                    setKeySize(e.keySize);
                    setPointerSize(e.pointerSize);
                  }}
                  testID={`idx-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of records" value={records} onChangeText={setRecords} keyboardType="number-pad" testID="idx-records" />
            <Input label="Record size (bytes)" value={recordSize} onChangeText={setRecordSize} keyboardType="number-pad" testID="idx-record-size" />
            <Input label="Block size (bytes)" value={blockSize} onChangeText={setBlockSize} keyboardType="number-pad" testID="idx-block-size" />
            <Input label="Key size (bytes)" value={keySize} onChangeText={setKeySize} keyboardType="number-pad" testID="idx-key-size" />
            <Input label="Block pointer size (bytes)" value={pointerSize} onChangeText={setPointerSize} keyboardType="number-pad" testID="idx-pointer-size" />
            <T variant="smallStrong">Kind of index</T>
            <Row wrap gap={space.xs}>
              <Chip label="Primary (sparse)" selected={kind === 'primary'} onPress={() => setKind('primary')} testID="idx-kind-primary" />
              <Chip label="Secondary on a key (dense)" selected={kind === 'secondary'} onPress={() => setKind('secondary')} testID="idx-kind-secondary" />
            </Row>
            {p.error ? (
              <T variant="small" tone="danger" testID="idx-error" accessibilityLiveRegion="polite">
                {p.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="idx-answer" accessibilityLiveRegion="polite">
              {r.multiAccesses} block accesses with a multilevel index, {r.binary} by binary search, {big(r.linear)} by linear search
            </T>
            <T variant="smallStrong">The data file</T>
            {r.fileLines.map((l) => (
              <T key={l.id} variant="small" testID={`idx-file-${l.id}`}>
                {l.text}
              </T>
            ))}
            <T variant="smallStrong">The index</T>
            {r.indexLines.map((l) => (
              <T key={l.id} variant="small" testID={`idx-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Ways to find one record</T>
            <MonoTable
              header={['Method', 'Block accesses']}
              rows={[
                ['Linear search (average)', big(r.linear)],
                ['Binary search of the file', String(r.binary)],
                ['Single-level index', String(r.singleAccesses)],
                ['Multilevel index', String(r.multiAccesses)],
              ]}
              label="Block accesses needed to find one record by linear search, binary search, a single-level index and a multilevel index"
              testID="idx-table"
            />
            <T variant="caption" tone="muted">
              {'Binary search of the data file needs the file to be ordered on the search field. A secondary index is for a field the file is not ordered on, where the only other choice is a linear search.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'An index entry is much smaller than a record, so many more fit in a block and the index is a far smaller file to search.'}</T>
            <T variant="small">{'A multilevel index treats each index level as a file and indexes it again, until one block is left. Each level divides the blocks by the fan-out, so the number of levels is about log of the entries to the base fan-out.'}</T>
            <T variant="caption" tone="faint">
              {'Records are fixed-length and unspanned (never split across blocks), and every block is taken to be full. B-trees and B+ trees, which keep such an index balanced as records are inserted and deleted, have their own lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dbindex" />
      </Stack>
    </Screen>
  );
}
