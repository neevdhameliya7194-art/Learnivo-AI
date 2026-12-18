import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseByteStuff, solveByteStuff, type ByteStuffMode, type ByteStuffResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; data: string; mode: ByteStuffMode }[] = [
  { label: 'PPP: one flag, one escape', data: '41 7E 42 7D 43', mode: 'ppp' },
  { label: 'Textbook escape', data: '41 7E 42 7D 43', mode: 'textbook' },
  { label: 'Worst case: all special', data: '7E 7E 7D 7E', mode: 'ppp' },
  { label: 'Plain text, nothing to stuff', data: '48 65 6C 6C 6F', mode: 'ppp' },
];

const MODES: { id: ByteStuffMode; label: string }[] = [
  { id: 'ppp', label: 'PPP (7D, then XOR 20)' },
  { id: 'textbook', label: 'Textbook (escape in front)' },
];

type Kind = 'flag' | 'added' | 'changed' | 'plain';

/** Byte boxes of the whole frame, wrapped into lines; the bytes sent for the current step are outlined. */
function FramePicture({ r, step, width }: { r: ByteStuffResult; step: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const cell = 34;
  const perLine = Math.max(4, Math.floor((w - 8) / cell));
  // Which frame positions belong to each data byte, and how each one is tinted.
  const kinds: Kind[] = ['flag'];
  const owner: number[] = [-1];
  r.rows.forEach((row, i) => {
    row.sent.forEach((_, j) => {
      kinds.push(row.sent.length === 2 ? (j === 0 ? 'added' : row.sent[1] === row.byte ? 'plain' : 'changed') : 'plain');
      owner.push(i);
    });
  });
  kinds.push('flag');
  owner.push(-1);
  const tint: Record<Kind, string> = { flag: c.secondary, added: c.warning, changed: c.accent, plain: c.textMuted };
  const lines = Math.ceil(r.frame.length / perLine);
  const h = lines * (cell + 18) + 6;
  return (
    <Svg width={w} height={h}>
      {r.frame.map((b, k) => {
        const x = 4 + (k % perLine) * cell;
        const y = 4 + Math.floor(k / perLine) * (cell + 18);
        const now = owner[k] === step;
        const kind = kinds[k]!;
        return (
          <G key={k}>
            <Rect x={x} y={y} width={cell - 4} height={cell - 4} rx={4} fill={tint[kind]} fillOpacity={kind === 'plain' ? 0.08 : 0.28} stroke={now ? c.text : tint[kind]} strokeWidth={now ? 2.5 : 1} />
            <SvgText x={x + (cell - 4) / 2} y={y + cell * 0.55} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {b}
            </SvgText>
            <SvgText x={x + (cell - 4) / 2} y={y + cell + 9} fontSize={9} textAnchor="middle" fill={c.text}>
              {String(k + 1)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ByteStuffLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [data, setData] = useState(e0.data);
  const [mode, setMode] = useState<ByteStuffMode>(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseByteStuff(data, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ByteStuffResult>(() => solveByteStuff(parseByteStuff(e0.data, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveByteStuff(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Byte stuffing" subtitle="Byte-oriented framing as PPP does it: a flag 7E at each end, and every 7E or 7D inside the data escaped so the receiver never mistakes it for the end of the frame." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={data === e.data && mode === e.mode}
                  onPress={() => {
                    setData(e.data);
                    setMode(e.mode);
                  }}
                  testID={`bs-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Data bytes in hex (up to 24)" value={data} onChangeText={setData} autoCapitalize="characters" autoCorrect={false} testID="bs-data" />
            <T variant="smallStrong">Stuffing rule</T>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`bs-mode-${m.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bs-receiver">
              {`The receiver drops the flags, undoes the escapes and gets back ${r.recovered.join(' ')}, the data that was sent. If every data byte were 7E or 7D the frame would be ${r.worstFrame} bytes, double the data plus two flags.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The frame on the wire</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Frame of ${r.frame.length} bytes: ${r.frame.join(' ')}. Data byte ${row.index}, ${row.byte}, is sent as ${row.sent.join(' ')}.`}
              style={{ alignItems: 'center' }}
            >
              <FramePicture r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="flag 7E" />
              <LegendItem color={c.warning} mark="■" label="escape byte added" />
              <LegendItem color={c.accent} mark="■" label="byte changed by XOR 20" />
              <LegendItem color={c.text} mark="□" label="sent for this step" />
            </Row>
            <StepControls s={s} note={`Data byte ${row.index}: ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Byte by byte</T>
            <MonoTable label="What is sent for each data byte" header={['#', 'Data', 'Sent']} rows={r.rows.map((x) => [String(x.index), x.byte, x.sent.join(' ')])} testID="bs-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A flag byte 7E marks the start and end of every frame, so it must never appear inside one. Each 7E or 7D in the data costs one extra byte; everything else is sent as it is.'}</T>
            <T variant="small">{'PPP sends 7D then the byte XOR 20 (7E → 7D 5E, 7D → 7D 5D). Many textbooks instead put the escape byte in front and send the byte unchanged. Either way the receiver removes each 7D and keeps or restores the byte after it.'}</T>
            <T variant="small">{'Bit stuffing (HDLC) does the same job one bit at a time: a 0 after every five 1s. Byte stuffing suits links that carry whole bytes.'}</T>
            <T variant="caption" tone="faint">
              {'Only 7E and 7D are escaped here. Real PPP can also escape control bytes below 20 (its async control character map) and adds address, control, protocol and checksum fields, which are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bytestuff" />
      </Stack>
    </Screen>
  );
}
