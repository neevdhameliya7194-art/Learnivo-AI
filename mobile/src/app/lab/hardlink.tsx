import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { HARDLINK_EXAMPLES, parseHardlink, solveHardlink, type HlFrame, type HlResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Names on the left, inodes on the right. A symbolic link points back at a name. */
function Directory({ frame }: { frame: HlFrame }) {
  const { c } = useTheme();
  const targets = frame.inodes.filter((n) => n.kind === 'link').map((n) => n.body);
  const present = frame.names.map((n) => n.name);
  const rows = [...present, ...[...new Set(targets)].filter((t) => !present.includes(t))];
  const nodes = [...frame.inodes].sort((a, b) => a.id - b.id);
  const height = 30 + 46 * Math.max(rows.length, nodes.length, 1);
  const Y = (i: number) => 28 + 46 * i;
  return (
    <Svg width={310} height={height}>
      <G>
        <SvgText x={45} y={16} fontSize={12} textAnchor="middle" fill={c.textMuted}>
          names
        </SvgText>
        <SvgText x={248} y={16} fontSize={12} textAnchor="middle" fill={c.textMuted}>
          inodes
        </SvgText>
        {frame.names.map((n) => (
          <Line key={n.name} x1={82} y1={Y(rows.indexOf(n.name)) + 13} x2={190} y2={Y(nodes.findIndex((v) => v.id === n.inode)) + 13} stroke={c.accent} strokeWidth={2} />
        ))}
        {nodes.map((n, i) => {
          if (n.kind === 'file') return null;
          const to = rows.indexOf(n.body);
          const color = present.includes(n.body) ? c.secondary : c.danger;
          const [y1, y2] = [Y(i) + 27, Y(to) + 27];
          return (
            <G key={n.id}>
              <Path d={`M190,${y1} C150,${y1 + 14} 128,${y2 + 14} 90,${y2}`} fill="none" stroke={color} strokeWidth={2} strokeDasharray="5 4" />
              <Path d={`M83,${y2 - 1} l9,-4 l-1,9 z`} fill={color} />
            </G>
          );
        })}
        {rows.map((name, i) => {
          const here = present.includes(name);
          return (
            <G key={name}>
              <Rect x={8} y={Y(i)} width={74} height={34} rx={8} fill={here ? c.accent : c.danger} fillOpacity={0.14} stroke={here ? c.accent : c.danger} strokeWidth={1.6} strokeDasharray={here ? undefined : '4 4'} />
              <SvgText x={45} y={Y(i) + 22} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                {here ? name : `${name} ✕`}
              </SvgText>
            </G>
          );
        })}
        {nodes.map((n, i) => (
          <G key={n.id}>
            <Rect x={190} y={Y(i)} width={116} height={38} rx={8} fill={n.kind === 'file' ? c.textMuted : c.secondary} fillOpacity={0.14} stroke={n.kind === 'file' ? c.textMuted : c.secondary} strokeWidth={1.6} />
            <SvgText x={248} y={Y(i) + 16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`${n.id} · ${n.links} name${n.links === 1 ? '' : 's'}`}
            </SvgText>
            <SvgText x={248} y={Y(i) + 31} fontSize={12} textAnchor="middle" fill={c.text}>
              {n.kind === 'file' ? `“${n.body}”` : `go to ${n.body}`}
            </SvgText>
          </G>
        ))}
        {rows.length === 0 ? (
          <SvgText x={155} y={50} fontSize={13} textAnchor="middle" fill={c.text}>
            empty
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

const START = HARDLINK_EXAMPLES[0]!.commands;
const solveText = (text: string): HlResult => {
  const p = parseHardlink(text);
  return solveHardlink(p.values!, p.lines!);
};

export default function HardLinkLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const parsed = parseHardlink(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HlResult>(() => solveText(START));
  if (parsed.lines && JSON.stringify(parsed.lines) !== JSON.stringify(last.input)) setLast(solveText(text));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const frame = r.frames[s.index]!;
  const list = frame.names.map((n) => {
    const node = frame.inodes.find((v) => v.id === n.inode)!;
    return [String(n.inode), node.kind, String(node.links), node.kind === 'link' ? `${n.name} -> ${node.body}` : n.name];
  });

  return (
    <Screen title="Hard and symbolic links" subtitle="A file name is only a way to an inode. See what happens when a file has two names, or a link to a name." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {HARDLINK_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.commands} onPress={() => setText(e.commands)} testID={`hln-example-${i}`} />
              ))}
            </Row>
            <Input label="Commands, one on each line" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 160 }} testID="hln-commands" />
            <T variant="caption" tone="muted">
              {'echo word > a · ln a b · ln -s a b · mv a b · rm a · cat a'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hln-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hln-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="mono" testID="hln-command">
              {frame.command === 'start' ? 'start' : `$ ${frame.command}`}
            </T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={frame.names.length ? frame.names.map((n) => `${n.name} leads to inode ${n.inode}`).join(', ') : 'Empty directory'}
              style={{ alignItems: 'center' }}>
              <Directory frame={frame} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="name to inode (hard link)" />
              <LegendItem color={c.secondary} mark="¦" label="symbolic link to a name" />
              <LegendItem color={c.danger} mark="✕" label="name missing" />
            </Row>
            <StepControls s={s} note={frame.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What ls -li would show</T>
            {list.length ? <MonoTable label="Directory listing" header={['inode', 'type', 'links', 'name']} rows={list} testID="hln-table" /> : <T variant="small">{'Nothing yet.'}</T>}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'rm removes a name, not a file. The data goes only when the last name is gone and no program still has the file open.'}</T>
            <T variant="small">{'All hard links to a file are equal. None of them is the original. They must be on the same file system, because inode numbers mean nothing on another one.'}</T>
            <T variant="small">{'A symbolic link stores a path as text. It can cross file systems and point to a directory, but it breaks when the name it stores disappears.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one directory, no open files and no permissions. ln on a symbolic link links to the link itself, as on Linux. Real systems may use a freed inode number again; here every new inode gets a new number.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hardlink" />
      </Stack>
    </Screen>
  );
}
