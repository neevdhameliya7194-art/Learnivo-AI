import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseHill, solveHill, type HillMode, type HillOrder, type HillResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; key: string; text: string; mode: HillMode; order: HillOrder };
const EXAMPLES: Ex[] = [
  { label: 'HELP with a 2 × 2 key', key: '3 3; 2 5', text: 'HELP', mode: 'encrypt', order: 'column' },
  { label: 'Decrypt HIAT', key: '3 3; 2 5', text: 'HIAT', mode: 'decrypt', order: 'column' },
  { label: '3 × 3, row vectors', key: '17 17 5; 21 18 21; 2 2 19', text: 'pay more money', mode: 'encrypt', order: 'row' },
  { label: 'Odd length, padded', key: '6 24 1; 13 16 10; 20 17 15', text: 'retreat now', mode: 'encrypt', order: 'column' },
];

function usedName(r: HillResult) {
  const { mode, order } = r.input;
  if (mode === 'encrypt') return order === 'column' ? 'K' : 'Kᵀ';
  return order === 'column' ? 'K⁻¹' : '(K⁻¹)ᵀ';
}

/** One block: the matrix used, times the input column, the raw sums, and the result mod 26 with its letters. */
function BlockPicture({ r, at, width }: { r: HillResult; at: number; width: number }) {
  const { c } = useTheme();
  const b = r.blocks[at]!;
  const n = r.n;
  const sym = 22;
  const gap = 8;
  const cw = Math.max(26, Math.min(44, (width - 3 * sym - 2 * gap - 24) / (n + 3)));
  const ch = 30;
  const top = 20;
  const h = top + ch * n + 34;
  const xM = 4;
  const xV = xM + n * cw + sym;
  const xS = xV + cw + sym;
  const xO = xS + cw + 6 + sym;
  const cell = (x: number, y: number, text: string, tint: string, key: string, bold = false) => (
    <G key={key}>
      <Rect x={x + 1} y={y + 1} width={cw - 2} height={ch - 2} rx={4} fill={tint} fillOpacity={0.16} stroke={tint} strokeWidth={1.2} />
      <SvgText x={x + cw / 2} y={y + ch / 2 + 4} fontSize={12} fontWeight={bold ? '700' : '400'} textAnchor="middle" fill={c.text}>
        {text}
      </SvgText>
    </G>
  );
  const label = (x: number, text: string, key: string) => (
    <SvgText key={key} x={x} y={12} fontSize={10} textAnchor="middle" fill={c.text}>
      {text}
    </SvgText>
  );
  const midY = top + (ch * n) / 2 + 4;
  return (
    <Svg width={width} height={h}>
      {label(xM + (n * cw) / 2, usedName(r), 'lm')}
      {label(xV + cw / 2, b.inText, 'lv')}
      {label(xS + cw / 2 + 3, 'sum', 'ls')}
      {label(xO + cw / 2, 'mod 26', 'lo')}
      {r.used.map((row, i) => row.map((v, j) => cell(xM + j * cw, top + i * ch, String(v), c.secondary, `m${i}${j}`)))}
      {b.inNums.map((v, i) => cell(xV, top + i * ch, String(v), c.accent, `v${i}`))}
      {b.sums.map((v, i) => cell(xS, top + i * ch, String(v), c.warning, `s${i}`))}
      {b.outNums.map((v, i) => cell(xO, top + i * ch, String(v), c.accent, `o${i}`, true))}
      <SvgText x={xM + n * cw + sym / 2} y={midY} fontSize={15} textAnchor="middle" fill={c.text}>
        ×
      </SvgText>
      <SvgText x={xV + cw + sym / 2} y={midY} fontSize={15} textAnchor="middle" fill={c.text}>
        =
      </SvgText>
      <SvgText x={xS + cw + 3 + sym / 2} y={midY} fontSize={15} textAnchor="middle" fill={c.text}>
        →
      </SvgText>
      {[...b.outText].map((chr, i) => (
        <SvgText key={`lo${i}`} x={Math.min(xO + cw + 12, width - 8)} y={top + i * ch + ch / 2 + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
          {chr}
        </SvgText>
      ))}
      <SvgText x={4} y={h - 8} fontSize={11} fill={c.text}>
        {`Block ${at + 1} of ${r.blocks.length}: ${b.inText} → ${b.outText}`}
      </SvgText>
    </Svg>
  );
}

/** The whole message as blocks, the current block outlined. */
function BlockStrip({ r, at, width }: { r: HillResult; at: number; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  const bw = n * 13 + 10;
  const perRow = Math.max(1, Math.floor((width - 4) / (bw + 6)));
  const rows = Math.ceil(r.blocks.length / perRow);
  const rowH = 46;
  return (
    <Svg width={width} height={rows * rowH + 4}>
      {r.blocks.map((b, i) => {
        const x = 2 + (i % perRow) * (bw + 6);
        const y = 2 + Math.floor(i / perRow) * rowH;
        const on = i === at;
        return (
          <G key={i}>
            <Rect x={x} y={y} width={bw} height={rowH - 6} rx={6} fill={on ? c.accent : c.secondary} fillOpacity={on ? 0.22 : 0.08} stroke={on ? c.accent : c.border} strokeWidth={on ? 2 : 1} />
            <SvgText x={x + bw / 2} y={y + 16} fontSize={12} textAnchor="middle" fill={c.text}>
              {b.inText}
            </SvgText>
            <SvgText x={x + bw / 2} y={y + 33} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {b.outText}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function HillLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [key, setKey] = useState(e0.key);
  const [text, setText] = useState(e0.text);
  const [mode, setMode] = useState<HillMode>(e0.mode);
  const [order, setOrder] = useState<HillOrder>(e0.order);
  const [pad, setPad] = useState('X');
  const [width, setWidth] = useState(320);
  const parsed = parseHill(key, text, mode, order, pad);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HillResult>(() => solveHill(parseHill(e0.key, e0.text, e0.mode, e0.order, 'X').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHill(parsed.values));
  const r = last;
  const s = useStepper(r.blocks.length, JSON.stringify(r.input));
  const b = r.blocks[s.index]!;
  const note = `Block ${s.index + 1}: ${b.inText} = (${b.inNums.join(', ')}). ${usedName(r)} × this column gives (${b.sums.join(', ')}), and mod 26 that is (${b.outNums.join(', ')}) = ${b.outText}.`;

  return (
    <Screen
      title="Hill cipher"
      subtitle="A classical block cipher from linear algebra: turn letters into numbers, multiply each block by a key matrix mod 26, and undo it with the inverse matrix. Why the key needs an inverse, step by step."
      back
    >
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={key === e.key && text === e.text && mode === e.mode && order === e.order}
                  onPress={() => {
                    setKey(e.key);
                    setText(e.text);
                    setMode(e.mode);
                    setOrder(e.order);
                    setPad('X');
                  }}
                  testID={`hc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Key matrix K, row by row (rows separated by ;)" value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} testID="hc-key" />
            <Input label={mode === 'encrypt' ? 'Plaintext (letters only are used)' : 'Ciphertext'} value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="hc-text" />
            <Input label="Padding letter for a short last block" value={pad} onChangeText={setPad} autoCapitalize="characters" autoCorrect={false} testID="hc-pad" />
            <Row wrap gap={space.xs}>
              <Chip label="Encrypt" selected={mode === 'encrypt'} onPress={() => setMode('encrypt')} testID="hc-mode-encrypt" />
              <Chip label="Decrypt" selected={mode === 'decrypt'} onPress={() => setMode('decrypt')} testID="hc-mode-decrypt" />
              <Chip label="Column vectors: C = K·P" selected={order === 'column'} onPress={() => setOrder('column')} testID="hc-order-column" />
              <Chip label="Row vectors: C = P·K" selected={order === 'row'} onPress={() => setOrder('row')} testID="hc-order-row" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="hc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One block at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Block ${s.index + 1} of ${r.blocks.length}: ${usedName(r)} times (${b.inNums.join(', ')}) equals (${b.sums.join(', ')}), which is (${b.outNums.join(', ')}) mod 26, the letters ${b.outText}.`}
            >
              <BlockPicture r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label={`Matrix used: ${usedName(r)}`} />
              <LegendItem color={c.accent} mark="■" label="Letters as numbers (A = 0)" />
              <LegendItem color={c.warning} mark="■" label="Sum before mod 26" />
            </Row>
            <StepControls s={s} note={note} />
            <View accessible accessibilityRole="image" accessibilityLabel={`All blocks: ${r.blocks.map((x) => `${x.inText} to ${x.outText}`).join(', ')}.`}>
              <BlockStrip r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="▭" label="Input block above, output below" />
              <LegendItem color={c.accent} mark="▢" label="Current block" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Encrypt each block of n letters with C = K·P (mod 26). Decrypt with K⁻¹ = (det K)⁻¹ · adj K (mod 26). The inverse exists only when det K is odd and not a multiple of 13, that is, shares no factor with 26.'}</T>
            <T variant="small">{'Because every output letter depends on all n letters of the block, one plaintext letter can turn into different ciphertext letters, which hides single-letter frequencies.'}</T>
            <T variant="caption" tone="faint">
              {'Books differ: some use row vectors (C = P·K), which is the column form with K transposed, and some number letters from 1. The Hill cipher is linear, so a few known plaintext–ciphertext pairs reveal the key; it is for learning, not for protecting real data.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hill" />
      </Stack>
    </Screen>
  );
}
