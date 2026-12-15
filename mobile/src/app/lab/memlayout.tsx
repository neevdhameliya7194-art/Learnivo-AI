import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { hex2, hexAddr, parseMemLayout, solveMemLayout, type MemLayoutResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; fields: string; value: string; base: string }[] = [
  { label: 'char, int, short', fields: 'char a; int b; short c', value: '0x12345678', base: '0x1000' },
  { label: 'char, double, int', fields: 'char c; double d; int i', value: '0xABCD', base: '0x100' },
  { label: 'Already largest first', fields: 'double d; int i; char c', value: '0x0102030405060708', base: '0x2000' },
  { label: 'Array and pointer', fields: 'char name[5]; int* p; short s', value: '0xCAFE', base: '0x7FF0' },
];

/** The struct byte by byte, eight bytes to a row: each field in its own colour, padding dashed. */
function Bytes({ r, width, palette }: { r: MemLayoutResult; width: number; palette: string[] }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const left = 30;
  const cell = (w - left - 6) / 8;
  const rows = Math.ceil(r.size / 8);
  const ch = 30;
  const owner: (number | null)[] = Array(r.size).fill(null);
  for (const p of r.placed) for (let b = p.offset; b < p.offset + p.size; b++) owner[b] = p.field;
  return (
    <Svg width={w} height={rows * (ch + 6) + 6}>
      {Array.from({ length: rows }, (_, row) => (
        <SvgText key={`o${row}`} x={left - 6} y={6 + row * (ch + 6) + ch / 2 + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {String(row * 8)}
        </SvgText>
      ))}
      {owner.map((f, b) => {
        const x = left + (b % 8) * cell;
        const y = 6 + Math.floor(b / 8) * (ch + 6);
        const colour = f === null ? c.text : palette[f % palette.length]!;
        const first = f !== null && r.placed.find((p) => p.field === f)!.offset === b;
        return (
          <G key={b}>
            <Rect x={x + 1} y={y} width={cell - 2} height={ch} rx={3} fill={colour} fillOpacity={f === null ? 0.03 : 0.22} stroke={colour} strokeOpacity={f === null ? 0.45 : 1} strokeDasharray={f === null ? '3 3' : undefined} />
            <SvgText x={x + cell / 2} y={y + ch / 2 + 4} fontSize={f === null ? 9 : 11} fontWeight={first ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
              {f === null ? 'pad' : first ? r.input.fields[f]!.name.slice(0, 4) : '·'}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** The value's bytes at increasing addresses in each byte order. */
function Endian({ r, width }: { r: MemLayoutResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const n = r.little.length;
  const left = 54;
  const cell = Math.min(36, (w - left - 6) / n);
  const rowsY = [30, 66];
  return (
    <Svg width={w} height={104}>
      {r.little.map((_, i) => (
        <SvgText key={`a${i}`} x={left + i * cell + cell / 2} y={18} fontSize={n > 4 ? 8 : 9} textAnchor="middle" fill={c.text}>
          {`+${i}`}
        </SvgText>
      ))}
      {[r.little, r.big].map((bytes, k) => (
        <G key={k}>
          <SvgText x={left - 6} y={rowsY[k]! + 18} fontSize={10} textAnchor="end" fill={c.text}>
            {k === 0 ? 'little' : 'big'}
          </SvgText>
          {bytes.map((b, i) => {
            const msb = k === 1 ? i === 0 : i === n - 1;
            return (
              <G key={i}>
                <Rect x={left + i * cell + 1} y={rowsY[k]!} width={cell - 2} height={28} rx={3} fill={msb ? c.secondary : c.accent} fillOpacity={0.2} stroke={msb ? c.secondary : c.accent} />
                <SvgText x={left + i * cell + cell / 2} y={rowsY[k]! + 18} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
                  {hex2(b)}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

export default function MemLayoutLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [fields, setFields] = useState(e0.fields);
  const [value, setValue] = useState(e0.value);
  const [base, setBase] = useState(e0.base);
  const [width, setWidth] = useState(320);
  const parsed = parseMemLayout(fields, value, base);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MemLayoutResult>(() => solveMemLayout(parseMemLayout(e0.fields, e0.value, e0.base).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMemLayout(parsed.values));
  const r = last;
  const fs = r.input.fields;
  const palette = [c.accent, c.secondary, c.warning, c.success, c.danger];

  return (
    <Screen title="Memory layout: padding and endianness" subtitle="Where each field of a C struct sits with natural alignment, the padding and sizeof, the smallest order, and a value's bytes in little and big endian." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={fields === e.fields && value === e.value && base === e.base}
                  onPress={() => {
                    setFields(e.fields);
                    setValue(e.value);
                    setBase(e.base);
                  }}
                  testID={`ml-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Struct fields, separated by ; (char, short, int, long, float, double, pointers, arrays)" value={fields} onChangeText={setFields} autoCapitalize="none" autoCorrect={false} testID="ml-fields" />
            <Input label="A value in hexadecimal" value={value} onChangeText={setValue} autoCapitalize="none" autoCorrect={false} testID="ml-value" />
            <Input label="Stored from address (hexadecimal)" value={base} onChangeText={setBase} autoCapitalize="none" autoCorrect={false} testID="ml-base" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ml-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ml-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The struct in memory: ${r.size} bytes`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Struct bytes: ${r.placed.map((p) => `${p.padBefore ? `${p.padBefore} padding, ` : ''}${fs[p.field]!.name} at offset ${p.offset} for ${p.size} bytes`).join(', ')}${r.tail ? `, ${r.tail} padding at the end` : ''}.`}
            >
              <Bytes r={r} width={width} palette={palette} />
            </View>
            <Row wrap gap={space.md}>
              {fs.slice(0, 5).map((f, i) => (
                <LegendItem key={f.name} color={palette[i % palette.length]!} mark="■" label={`${f.type} ${f.name}`} />
              ))}
              <LegendItem color={c.textMuted} mark="┅" label="padding" />
            </Row>
            <MonoTable
              label="Field offsets"
              header={['Field', 'Size', 'Align', 'Pad', 'Offset']}
              rows={[...r.placed.map((p) => [`${fs[p.field]!.type} ${fs[p.field]!.name}`, String(p.size), String(fs[p.field]!.elem), String(p.padBefore), String(p.offset)]), ['(end)', '', String(r.align), String(r.tail), String(r.size)]]}
              testID="ml-offsets"
            />
            <T variant="small" testID="ml-best">
              {`Largest alignment first: ${r.bestOrder.map((i) => fs[i]!.name).join(', ')} → ${r.bestSize} bytes.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Byte order from ${hexAddr(r.input.base)}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Little endian: ${r.little.map(hex2).join(' ')}; big endian: ${r.big.map(hex2).join(' ')}, at increasing addresses from ${hexAddr(r.input.base)}.`}>
              <Endian r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="most significant byte" />
              <LegendItem color={c.accent} mark="■" label="other bytes" />
            </Row>
            <MonoTable
              label="Bytes at each address"
              header={['Address', 'Little', 'Big']}
              rows={r.little.map((b, i) => [hexAddr(r.input.base + i), hex2(b), hex2(r.big[i]!)])}
              testID="ml-bytes"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A field of size s starts at a multiple of s, so the compiler adds padding before it. The whole struct is aligned to its largest field and its size is rounded up to that, so arrays of the struct stay aligned.'}</T>
            <T variant="small">{'Sorting fields from the largest alignment down never needs padding between them, so it gives the smallest sizeof; only the end padding can remain.'}</T>
            <T variant="small">{'Little endian (x86, most ARM) puts the least significant byte at the lowest address; big endian (network byte order) puts the most significant byte first.'}</T>
            <T variant="caption" tone="faint">{'Assumes a typical 64-bit Linux machine (long and pointers 8 bytes) with no #pragma pack; other compilers and 32-bit machines can differ. Up to 10 fields.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="memlayout" />
      </Stack>
    </Screen>
  );
}
