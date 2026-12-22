import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { FILEPERM_USERS, filePermAccess, filePermOctal, filePermText, parseFilePerm, solveFilePerm, type FilePermResult, type FilePermUser } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Make a script runnable', mode: '664', dir: false, command: 'u+x,go-w', umask: '022' },
  { label: 'Private folder', mode: '755', dir: true, command: '700', umask: '077' },
  { label: 'Shared folder like /tmp', mode: '755', dir: true, command: 'a+w,+t', umask: '022' },
  { label: 'Owner locked out', mode: '644', dir: false, command: '077', umask: '022' },
];

const CLASSES = ['Owner', 'Group', 'Others'];

/** The nine permission bits after chmod, one box each, marked where the command changed them. */
function Bits({ r, user, width }: { r: FilePermResult; user: FilePermUser; width: number }) {
  const { c } = useTheme();
  const before = r.input.mode;
  const gap = 10;
  const w = (width - 2 * gap) / 3;
  const cell = w / 3;
  const active = user === 'owner' ? 0 : user === 'group' ? 1 : user === 'other' ? 2 : -1;
  return (
    <Svg width={width} height={112}>
      {CLASSES.map((name, k) => {
        const x0 = k * (w + gap);
        const digit = (r.after >> (6 - 3 * k)) & 7;
        return (
          <G key={name}>
            <SvgText x={x0 + w / 2} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {name}
            </SvgText>
            {['r', 'w', 'x'].map((p, j) => {
              const bit = 1 << (8 - 3 * k - j);
              const on = (r.after & bit) !== 0;
              const was = (before & bit) !== 0;
              const color = on === was ? c.text : on ? c.accent : c.danger;
              return (
                <G key={p}>
                  <Rect x={x0 + j * cell + 2} y={24} width={cell - 4} height={40} rx={5} fill={on ? color : 'none'} fillOpacity={on ? 0.18 : 1} stroke={color} strokeWidth={on === was ? 1.2 : 2.6} strokeDasharray={on ? undefined : '4 3'} />
                  <SvgText x={x0 + (j + 0.5) * cell} y={41} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {on ? p : '–'}
                  </SvgText>
                  <SvgText x={x0 + (j + 0.5) * cell} y={57} fontSize={10} textAnchor="middle" fill={c.text}>
                    {on === was ? String(on ? 4 >> j : 0) : on ? `+${4 >> j}` : `−${4 >> j}`}
                  </SvgText>
                </G>
              );
            })}
            <SvgText x={x0 + w / 2} y={88} fontSize={20} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(digit)}
            </SvgText>
            {active === k ? <Rect x={x0 + 1} y={98} width={w - 2} height={6} rx={3} fill={c.warning} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function FilePermLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState(e0.mode);
  const [dir, setDir] = useState(e0.dir);
  const [command, setCommand] = useState(e0.command);
  const [umask, setUmask] = useState(e0.umask);
  const [user, setUser] = useState<FilePermUser>('group');
  const [width, setWidth] = useState(320);
  const parsed = parseFilePerm(mode, dir, command, umask);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FilePermResult>(() => solveFilePerm(parseFilePerm(e0.mode, e0.dir, e0.command, e0.umask).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFilePerm(parsed.values));
  const r = last;
  const access = filePermAccess(r.after, r.input.directory, user);

  return (
    <Screen title="UNIX file permissions" subtitle="chmod, umask and rwx: who may read, write and run a file?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={mode === x.mode && dir === x.dir && command === x.command && umask === x.umask}
                  onPress={() => {
                    setMode(x.mode);
                    setDir(x.dir);
                    setCommand(x.command);
                    setUmask(x.umask);
                  }}
                  testID={`perm-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="File" selected={!dir} onPress={() => setDir(false)} testID="perm-file" />
              <Chip label="Directory" selected={dir} onPress={() => setDir(true)} testID="perm-directory" />
            </Row>
            <Input label="Mode now (644 or rw-r--r--)" value={mode} onChangeText={setMode} autoCapitalize="none" autoCorrect={false} testID="perm-mode" />
            <Input label="chmod … (like u+x,go-w or 750)" value={command} onChangeText={setCommand} autoCapitalize="none" autoCorrect={false} testID="perm-command" />
            <Input label="umask" value={umask} onChangeText={setUmask} keyboardType="number-pad" testID="perm-umask" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="perm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="perm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="perm-step">
                {`${s.clause} ${s.note} → ${filePermOctal(s.mode)}`}
              </T>
            ))}
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="perm-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who may do what now?</T>
            <Row wrap gap={space.xs}>
              {FILEPERM_USERS.map((u) => (
                <Chip key={u.id} label={u.label} selected={user === u.id} onPress={() => setUser(u.id)} testID={`perm-user-${u.id}`} />
              ))}
            </Row>
            <T variant="smallStrong" testID="perm-access" accessibilityLiveRegion="polite">
              {access.text}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Permission bits after the command: owner ${filePermText(r.after).slice(0, 3)}, group ${filePermText(r.after).slice(3, 6)}, others ${filePermText(r.after).slice(6)}. ${r.steps.map((s) => `${s.clause} ${s.note}`).join('. ')}.`}
            >
              <Bits r={r} user={user} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="+" label="Turned on" />
              <LegendItem color={c.danger} mark="−" label="Turned off" />
              <LegendItem color={c.warning} mark="▬" label="The class that decides" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'r = 4, w = 2, x = 1\nnew file      = 666 AND NOT umask\nnew directory = 777 AND NOT umask'}
            </T>
            <T variant="small">{'The checks are made in the order owner, group, others, and only the first class that fits is used. An owner with no permission is refused even if everyone else is allowed, though the owner can always run chmod to fix it.'}</T>
            <T variant="small">{'The umask clears bits; it is not subtracted. With umask 033 a new file gets 644, not 633.'}</T>
            <T variant="small">{'On a directory, deleting a file needs w and x on the directory, not w on the file.'}</T>
            <T variant="caption" tone="faint">
              {'Symbolic modes follow GNU chmod: with no u, g, o or a, the bits in the umask are left alone. GNU chmod also keeps setuid and setgid on a directory when you give 3 octal digits; this lab sets exactly the digits you type. Access control lists (ACLs), SELinux and mount options can restrict or allow more.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fileperm" />
      </Stack>
    </Screen>
  );
}
