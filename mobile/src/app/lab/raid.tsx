import { useState } from 'react';
import { RAID_LEVELS, parseBlocks, parseRaidInput, solveRaid, xorParity, type ParityResult, type RaidLevel, type RaidResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const ARRAYS = [
  { label: '4 × 500 GB', disks: '4', size: '500' },
  { label: '8 × 4000 GB', disks: '8', size: '4000' },
  { label: '3 × 250 GB', disks: '3', size: '250' },
] as const;
const STRIPES = [
  { label: 'Parity of three blocks', text: '1011 0110 1100' },
  { label: 'Rebuild a lost block', text: '1011 ? 1100 0001' },
  { label: 'Hexadecimal bytes', text: '0xB6 0x4D 0xF0' },
] as const;
type Tool = 'array' | 'parity';

export default function RaidLab() {
  const [tool, setTool] = useState<Tool>('array');
  const [level, setLevel] = useState<RaidLevel>('5');
  const [disks, setDisks] = useState<string>(ARRAYS[0].disks);
  const [size, setSize] = useState<string>(ARRAYS[0].size);
  const [stripe, setStripe] = useState<string>(STRIPES[0].text);

  const input = parseRaidInput(disks, size);
  const solved = input.disks !== undefined && input.size !== undefined ? solveRaid(level, input.disks, input.size) : { error: input.error };
  // The last valid answers stay on screen while a mistake is being corrected.
  const [last, setLast] = useState<RaidResult>(() => solveRaid('5', 4, 500).result!);
  if (solved.result && (solved.result.level !== last.level || solved.result.disks !== last.disks || solved.result.size !== last.size)) setLast(solved.result);
  const parsed = parseBlocks(stripe);
  const stripeKey = parsed.blocks ? parsed.blocks.map((b) => b ?? '?').join(' ') : null;
  const [lastParity, setLastParity] = useState<{ key: string; r: ParityResult }>(() => ({ key: STRIPES[0].text, r: xorParity(parseBlocks(STRIPES[0].text).blocks!) }));
  if (parsed.blocks && stripeKey !== null && stripeKey !== lastParity.key) setLastParity({ key: stripeKey, r: xorParity(parsed.blocks) });
  const info = RAID_LEVELS.find((l) => l.id === last.level)!;
  const p = lastParity.r;

  return (
    <Screen title="RAID" subtitle="Usable space, failures survived and write cost for RAID 0, 1, 5, 6 and 10, and how XOR parity rebuilds a lost block." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Array calculator" selected={tool === 'array'} onPress={() => setTool('array')} testID="raid-tool-array" />
          <Chip label="XOR parity" selected={tool === 'parity'} onPress={() => setTool('parity')} testID="raid-tool-parity" />
        </Row>

        {tool === 'array' ? (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  {RAID_LEVELS.map((l) => (
                    <Chip key={l.id} label={l.label} selected={level === l.id} onPress={() => setLevel(l.id)} testID={`raid-level-${l.id}`} />
                  ))}
                </Row>
                <Row wrap gap={space.xs}>
                  {ARRAYS.map((a, i) => (
                    <Chip
                      key={a.label}
                      label={a.label}
                      selected={disks.trim() === a.disks && size.trim() === a.size}
                      onPress={() => {
                        setDisks(a.disks);
                        setSize(a.size);
                      }}
                      testID={`raid-array-${i}`}
                    />
                  ))}
                </Row>
                <Input label="Number of disks" value={disks} onChangeText={setDisks} keyboardType="number-pad" testID="raid-disks" />
                <Input label="Size of each disk (GB)" value={size} onChangeText={setSize} keyboardType="decimal-pad" testID="raid-size" />
                {solved.error ? (
                  <T variant="small" tone="danger" testID="raid-error" accessibilityLiveRegion="polite">
                    {solved.error} Showing the last answer that worked.
                  </T>
                ) : null}
              </Stack>
            </Card>

            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="raid-answer" accessibilityLiveRegion="polite">
                  {info.label} with {last.disks} disks: {String(Number(last.usable.toFixed(2)))} GB usable
                </T>
                <T variant="small" tone="muted" testID="raid-about">
                  {info.about}
                </T>
                {last.lines.map((l) => (
                  <T key={l.id} variant="small" testID={`raid-line-${l.id}`}>
                    {l.text}
                  </T>
                ))}
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.sm}>
                <T variant="h3">The same disks at each level</T>
                <MonoTable header={['Level', 'Usable', 'Efficiency', 'Failures survived']} rows={last.compare.map((c) => [c.label, c.usable, c.efficiency, c.tolerates])} label="Usable capacity, storage efficiency and disk failures survived for each RAID level these disks allow" testID="raid-compare" />
                <T variant="caption" tone="faint">
                  {'All disks are taken to be the same size; in a real array every disk counts as the smallest one. RAID keeps a system running through a disk failure. It is not a backup: deleted or corrupted files are lost on every disk at once.'}
                </T>
              </Stack>
            </Card>
          </>
        ) : (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  {STRIPES.map((s, i) => (
                    <Chip key={s.label} label={s.label} selected={stripe === s.text} onPress={() => setStripe(s.text)} testID={`raid-stripe-${i}`} />
                  ))}
                </Row>
                <Input label="Blocks of one stripe" value={stripe} onChangeText={setStripe} autoCorrect={false} autoCapitalize="none" testID="raid-blocks" />
                {parsed.error ? (
                  <T variant="small" tone="danger" testID="raid-error" accessibilityLiveRegion="polite">
                    {parsed.error} Showing the last answer that worked.
                  </T>
                ) : null}
                <T variant="caption" tone="faint">
                  {'Up to 8 blocks of up to 16 bits, in binary (1011) or hexadecimal (0xB6). Type the data blocks to get their parity, or type every surviving block, including the parity, with ? in place of the lost one.'}
                </T>
              </Stack>
            </Card>

            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="raid-answer" accessibilityLiveRegion="polite">
                  {p.lost < 0 ? 'Parity block' : `Lost block ${p.lost + 1}`}: {p.answer}
                  {p.hex ? ` (${p.hex})` : ''}
                </T>
                <T variant="small" testID="raid-parity-line">
                  {p.line}
                </T>
                {p.columns.map((c, i) => (
                  <T key={i} variant="small" testID={`raid-column-${i}`}>
                    {c}
                  </T>
                ))}
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.xs}>
                <T variant="smallStrong">Why this works</T>
                <T variant="small">{'XOR gives 1 when the number of ones is odd. The parity block makes the number of ones in every bit position even across the stripe.'}</T>
                <T variant="small">{'So the XOR of the whole stripe, parity included, is all zeros, and any one missing block equals the XOR of all the others. That is how RAID 5 rebuilds a failed disk.'}</T>
                <T variant="caption" tone="faint">
                  {'One parity block can rebuild one lost block only when the array knows which block is lost. RAID 6 keeps a second, different check (not a plain XOR) so that two can be rebuilt; that arithmetic is not shown here.'}
                </T>
              </Stack>
            </Card>
          </>
        )}
        <PractiseLink topics="raid" />
      </Stack>
    </Screen>
  );
}
