import { useState } from 'react';
import { View } from 'react-native';
import { fileBlocks, inodeMaxFile, type FileBlocksResult, type InodeInput, type InodeResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Classic Unix: 12 + 1 + 1 + 1', v: ['4096', '4', '12', '1', '1', '1'] },
  { label: '1 KB blocks, 10 direct', v: ['1024', '4', '10', '1', '1', '0'] },
  { label: '8-byte pointers', v: ['4096', '8', '12', '1', '1', '1'] },
  { label: 'Direct only', v: ['512', '2', '8', '0', '0', '0'] },
] as const;
const FIELDS = ['Block size (bytes)', 'Pointer size (bytes)', 'Direct pointers', 'Single indirect', 'Double indirect', 'Triple indirect'] as const;
const IDS = ['block', 'pointer', 'direct', 'single', 'double', 'triple'] as const;
const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);

function Half({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, minWidth: 130 }}>{children}</View>;
}

export default function InodeLab() {
  const [v, setV] = useState<string[]>([...EXAMPLES[0].v]);
  const [size, setSize] = useState('409600');
  const input: InodeInput = { block: whole(v[0]!), pointer: whole(v[1]!), direct: whole(v[2]!), single: whole(v[3]!), double: whole(v[4]!), triple: whole(v[5]!) };
  const out = inodeMaxFile(input);
  const fileOut = 'error' in out ? out : fileBlocks(input, whole(size));
  // The last valid answers stay on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ r: InodeResult; key: string }>(() => ({ r: inodeMaxFile({ block: 4096, pointer: 4, direct: 12, single: 1, double: 1, triple: 1 }) as InodeResult, key: EXAMPLES[0].v.join('|') }));
  if (!('error' in out) && last.key !== v.join('|')) setLast({ r: out, key: v.join('|') });
  const [lastFile, setLastFile] = useState<{ r: FileBlocksResult; key: string }>(() => ({ r: fileBlocks({ block: 4096, pointer: 4, direct: 12, single: 1, double: 1, triple: 1 }, 409600) as FileBlocksResult, key: `${EXAMPLES[0].v.join('|')}|409600` }));
  const fileKey = `${v.join('|')}|${size}`;
  if (!('error' in fileOut) && lastFile.key !== fileKey) setLastFile({ r: fileOut, key: fileKey });
  const r = last.r;
  const f = lastFile.r;

  return (
    <Screen title="Inodes and file size" subtitle="Pointers per block, the largest file an inode can address, and the blocks and disk reads a file of a given size needs." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={v.join('|') === e.v.join('|')} onPress={() => setV([...e.v])} testID={`inode-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {FIELDS.map((label, i) => (
                <Half key={label}>
                  <Input label={label} value={v[i]!} onChangeText={(t) => setV(v.map((x, j) => (j === i ? t : x)))} keyboardType="number-pad" testID={`inode-${IDS[i]}`} />
                </Half>
              ))}
            </Row>
            {'error' in out ? (
              <T variant="small" tone="danger" testID="inode-error" accessibilityLiveRegion="polite">
                {out.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="inode-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="inode-step">
                {i + 1}. {s}
              </T>
            ))}
            {r.notes.map((s) => (
              <T key={s} variant="small" tone="muted" testID="inode-note">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">A file of a given size</T>
            <Input label="File size (bytes)" value={size} onChangeText={setSize} keyboardType="number-pad" testID="inode-size" />
            {!('error' in out) && 'error' in fileOut ? (
              <T variant="small" tone="danger" testID="inode-file-error" accessibilityLiveRegion="polite">
                {fileOut.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="bodyStrong" testID="inode-file-answer" accessibilityLiveRegion="polite">
              {f.answer}
            </T>
            {f.steps.map((s, i) => (
              <T key={i} variant="small" testID="inode-file-step">
                {i + 1}. {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">With p pointers per block: a direct pointer reaches 1 data block, a single indirect p, a double indirect p², a triple indirect p³. Largest file = total data blocks × block size.</T>
            <T variant="small">Each level of indirection costs one more disk read before the data block.</T>
            <T variant="caption" tone="faint">
              Sizes use binary units (1 KB = 1024 bytes). Index blocks count the pointer blocks only, not the inode itself. Real file systems add other limits, such as the size of the file-length field.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="inode" />
      </Stack>
    </Screen>
  );
}
