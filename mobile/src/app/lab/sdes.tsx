import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { SDES_TABLES, parseSdes, solveSdes, type SdesResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook key', key: '1010000010', block: '10010111', decrypt: false },
  { label: 'Decrypt it again', key: '1010000010', block: '00111000', decrypt: true },
  { label: 'All-zero key', key: '0000000000', block: '10101010', decrypt: false },
];

/** The two rounds as a ladder: left and right halves, the function box and the XOR. */
function Ladder({ r, at, width }: { r: SdesResult; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 440));
  const lx = w * 0.2;
  const rx = w * 0.8;
  const mid = w / 2;
  const box = (x: number, y: number, text: string, on: boolean, col: string, half = 30) => (
    <G>
      <Rect x={x - half} y={y - 12} width={half * 2} height={24} rx={5} fill={col} fillOpacity={0.16} stroke={on ? c.text : col} strokeWidth={on ? 2.2 : 1.2} />
      <SvgText x={x} y={y + 4} fontSize={12} fontWeight={on ? '700' : '400'} textAnchor="middle" fill={c.text}>
        {text}
      </SvgText>
    </G>
  );
  const small = (x: number, y: number, text: string, anchor: 'start' | 'middle' | 'end' = 'middle') => (
    <SvgText x={x} y={y} fontSize={10} textAnchor={anchor} fill={c.text}>
      {text}
    </SvgText>
  );
  const top = 34;
  const gap = 118;
  const [a, b] = r.rounds;
  const outY = top + 2 * gap;
  return (
    <Svg width={w} height={outY + 52}>
      <G>
        {small(mid, 12, `after IP: ${r.ip}`)}
        {[a, b].map((x, i) => {
          const y = top + i * gap;
          const first = 4 + 3 * i;
          const last = i === 1;
          return (
            <G key={i}>
              <Line x1={lx} y1={y + 12} x2={lx} y2={y + 41} stroke={c.textMuted} strokeWidth={1.4} />
              <Line x1={rx} y1={y + 12} x2={rx} y2={y + 64} stroke={c.textMuted} strokeWidth={1.4} />
              <Line x1={rx} y1={y + 50} x2={mid + 34} y2={y + 50} stroke={c.textMuted} strokeWidth={1.4} />
              <Line x1={mid - 34} y1={y + 50} x2={lx + 9} y2={y + 50} stroke={c.textMuted} strokeWidth={1.4} />
              <Line x1={lx} y1={y + 59} x2={lx} y2={y + 64} stroke={c.textMuted} strokeWidth={1.4} />
              <Line x1={lx} y1={y + 64} x2={last ? lx : rx} y2={y + gap - 12} stroke={c.textMuted} strokeWidth={1.4} />
              <Line x1={rx} y1={y + 64} x2={last ? rx : lx} y2={y + gap - 12} stroke={c.textMuted} strokeWidth={1.4} />
              <Line x1={mid} y1={y + 23} x2={mid} y2={y + 38} stroke={c.secondary} strokeWidth={1.4} />
              {box(lx, y, x.left, i === 0 ? at === 3 : false, c.accent)}
              {box(rx, y, x.right, i === 0 ? at === 3 : false, c.accent)}
              {small(mid, y + 18, `${x.keyName} ${x.key}`)}
              {box(mid, y + 50, `f = ${x.f}`, at === first || at === first + 1, c.warning, 34)}
              <Circle cx={lx} cy={y + 50} r={9} fill={c.card} stroke={at === first + 2 ? c.text : c.danger} strokeWidth={at === first + 2 ? 2.4 : 1.6} />
              <Path d={`M${lx - 9} ${y + 50}H${lx + 9}M${lx} ${y + 41}V${y + 59}`} stroke={at === first + 2 ? c.text : c.danger} strokeWidth={1.4} />
            </G>
          );
        })}
        {box(lx, outY, b.newLeft, at === 9, c.accent)}
        {box(rx, outY, b.right, at === 9, c.accent)}
        {box(mid, outY + 36, `after inverse IP: ${r.output}`, at === 10, c.secondary, 84)}
      </G>
    </Svg>
  );
}

function Flips({ label, bits, counts, testID }: { label: string; bits: string; counts: number[]; testID: string }) {
  return (
    <Stack gap={space.xs}>
      <T variant="smallStrong">{label}</T>
      <MonoTable label={label} header={['Bit', ...bits.split('').map((_, i) => String(i + 1))]} rows={[['Value', ...bits.split('')], ['Changed', ...counts.map(String)]]} testID={testID} />
    </Stack>
  );
}

export default function SdesLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [key, setKey] = useState(e0.key);
  const [block, setBlock] = useState(e0.block);
  const [decrypt, setDecrypt] = useState(e0.decrypt);
  const [width, setWidth] = useState(320);
  const parsed = parseSdes(key, block, decrypt);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SdesResult>(() => solveSdes(parseSdes(e0.key, e0.block, false).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSdes(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const mean = r.avalancheBlock.reduce((a, b) => a + b, 0) / 8;

  return (
    <Screen title="Simplified DES: two Feistel rounds" subtitle="The structure of DES, small enough to work by hand: an 8-bit block, a 10-bit key and two rounds." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={key === ex.key && block === ex.block && decrypt === ex.decrypt}
                  onPress={() => {
                    setKey(ex.key);
                    setBlock(ex.block);
                    setDecrypt(ex.decrypt);
                  }}
                  testID={`sd-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Encrypt" selected={!decrypt} onPress={() => setDecrypt(false)} testID="sd-encrypt" />
              <Chip label="Decrypt" selected={decrypt} onPress={() => setDecrypt(true)} testID="sd-decrypt" />
            </Row>
            <Input label="Key (10 bits)" value={key} onChangeText={setKey} keyboardType="number-pad" autoCorrect={false} testID="sd-key" />
            <Input label={`${decrypt ? 'Ciphertext' : 'Plaintext'} block (8 bits)`} value={block} onChangeText={setBlock} keyboardType="number-pad" autoCorrect={false} testID="sd-block" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Two Feistel rounds. ${r.rounds.map((x, i) => `Round ${i + 1}: left ${x.left}, right ${x.right}, ${x.keyName}, function output ${x.f}.`).join(' ')} Output ${r.output}.`}
              style={{ alignItems: 'center' }}
            >
              <Ladder r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="0110" label="Left and right halves" />
              <LegendItem color={c.warning} mark="f" label="Function: expand, XOR the key, S-boxes, P4" />
              <LegendItem color={c.danger} mark="⊕" label="XOR into the left half" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Flip one bit</T>
            <T variant="small" testID="sd-avalanche">
              {`Flipping one bit of the block changes ${Number(mean.toFixed(2))} of the 8 output bits on average. A strong cipher changes about half (the avalanche effect); with only two rounds it is uneven.`}
            </T>
            <Flips label="Output bits changed by flipping each bit of the block" bits={r.input.block} counts={r.avalancheBlock} testID="sd-flips" />
            <Flips label="Output bits changed by flipping each bit of the key" bits={r.input.key} counts={r.avalancheKey} testID="sd-keyflips" />
            <T variant="small" testID="sd-brute">
              {`Trying all 1,024 keys finds ${r.keysThatFit} that turn${r.keysThatFit === 1 ? 's' : ''} ${r.input.block} into ${r.output}. One known pair does not settle the key, but a second pair usually does, and a computer tries them all in an instant.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Tables</T>
            <MonoTable label="Permutations" rows={(['P10', 'P8', 'IP', 'EP', 'P4', 'IP_INV'] as const).map((k) => [k === 'IP_INV' ? 'IP⁻¹' : k === 'EP' ? 'E/P' : k, SDES_TABLES[k].join(' ')])} />
            <MonoTable label="S-boxes, one row of each per line" header={['Row', 'S0', 'S1']} rows={SDES_TABLES.S0.map((x, i) => [String(i), x.join(' '), SDES_TABLES.S1[i]!.join(' ')])} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'one round: L, R → L ⊕ f(R, K), R\nthen swap the halves (not after the last)'}
            </T>
            <T variant="small">{'Decryption is the same machine with the round keys in reverse order. XOR undoes itself, so f never has to be reversed, and any function will do.'}</T>
            <T variant="small">{'The S-boxes are the only step that is not linear. Without them the whole cipher could be solved as a set of linear equations.'}</T>
            <T variant="small">{'DES has 16 rounds, 64-bit blocks and a 56-bit key. Its short key is what broke it: brute force took days in 1998. Use AES today.'}</T>
            <T variant="caption" tone="faint">
              {'Simplified DES was designed for teaching by Edward Schaefer (1996). It gives no security at all. In the S-boxes, bits 1 and 4 choose the row and bits 2 and 3 the column.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sdes" />
      </Stack>
    </Screen>
  );
}
