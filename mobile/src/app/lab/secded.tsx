import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { parseSecded, solveSecded, type SecdedResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Single error', data: '11000100', flips: '5' },
  { label: 'Double error', data: '11000100', flips: '3 9' },
  { label: 'Error in P', data: '1011', flips: '8' },
  { label: 'No error', data: '1101001110100101', flips: '' },
];

const CELL = 28;
const LEFT = 64;

/** The stored word cell by cell (written and read), then one row per check showing the positions it covers. */
function Word({ r }: { r: SecdedResult }) {
  const { c } = useTheme();
  const kindColor = (k: SecdedResult['kinds'][number]) => (k === 'check' ? c.secondary : k === 'overall' ? c.warning : c.accent);
  const W = LEFT + r.total * CELL + 56;
  const rowY = (i: number) => 22 + i * (CELL + 6);
  const checkRows = r.checks.length + 1;
  const H = rowY(2 + checkRows) + 4;
  const x = (p: number) => LEFT + (p - 1) * CELL;
  const cells = (word: number[], y: number, flagged: boolean) =>
    word.map((b, i) => {
      const flipped = flagged && r.input.flips.includes(i + 1);
      return (
        <G key={i}>
          <Rect x={x(i + 1) + 1} y={y} width={CELL - 2} height={CELL} rx={4} fill={kindColor(r.kinds[i]!)} fillOpacity={0.2} stroke={flipped ? c.danger : kindColor(r.kinds[i]!)} strokeWidth={flipped ? 2.5 : 1} />
          <SvgText x={x(i + 1) + CELL / 2} y={y + CELL / 2 + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
            {String(b)}
          </SvgText>
        </G>
      );
    });
  return (
    <Svg width={W} height={H}>
      {r.kinds.map((k, i) => (
        <SvgText key={i} x={x(i + 1) + CELL / 2} y={14} fontSize={10} textAnchor="middle" fill={c.textMuted}>
          {k === 'check' ? `C${i + 1}` : k === 'overall' ? 'P' : String(i + 1)}
        </SvgText>
      ))}
      <SvgText x={4} y={rowY(0) + CELL / 2 + 4} fontSize={11} fill={c.text}>
        Written
      </SvgText>
      {cells(r.written, rowY(0), false)}
      <SvgText x={4} y={rowY(1) + CELL / 2 + 4} fontSize={11} fill={c.text}>
        Read
      </SvgText>
      {cells(r.received, rowY(1), true)}
      {[...r.checks.map((ch) => ({ name: `C${ch.weight}`, covers: ch.covers, fails: ch.syndromeBit === 1, color: c.secondary })), { name: 'P', covers: Array.from({ length: r.total }, (_, i) => i + 1), fails: r.overallFails === 1, color: c.warning }].map((row, j) => {
        const y = rowY(2 + j) + CELL / 2;
        return (
          <G key={row.name}>
            <SvgText x={4} y={y + 4} fontSize={11} fontWeight="700" fill={c.text}>
              {row.name}
            </SvgText>
            {row.covers.map((p) => (
              <Circle key={p} cx={x(p) + CELL / 2} cy={y} r={5} fill={row.color} fillOpacity={0.85} />
            ))}
            <SvgText x={x(r.total) + CELL + 8} y={y + 4} fontSize={11} fontWeight="700" fill={row.fails ? c.danger : c.text}>
              {row.fails ? 'fails' : 'ok'}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function SecdedLab() {
  const [data, setData] = useState(EXAMPLES[0]!.data);
  const [flips, setFlips] = useState(EXAMPLES[0]!.flips);
  const parsed = parseSecded(data, flips);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SecdedResult>(() => solveSecded(parseSecded(EXAMPLES[0]!.data, EXAMPLES[0]!.flips).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSecded(parsed.values));
  const r = last;
  const { c } = useTheme();
  const synBits = r.checks
    .map((ch) => ch.syndromeBit)
    .reverse()
    .join('');

  return (
    <Screen title="SEC-DED memory ECC" subtitle="A Hamming code plus one overall parity bit: correct any single-bit error in a memory word and detect any double error." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={data === e.data && flips === e.flips}
                  onPress={() => {
                    setData(e.data);
                    setFlips(e.flips);
                  }}
                  testID={`sd-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Data bits to store (1 to 32)" value={data} onChangeText={setData} keyboardType="number-pad" autoCorrect={false} testID="sd-data" />
            <Input label="Bits flipped in memory (positions, blank for none)" value={flips} onChangeText={setFlips} autoCorrect={false} testID="sd-flips" />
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
            <T variant="small" testID="sd-syndrome">
              {`Syndrome C${r.checks.map((ch) => ch.weight).reverse().join(' C')} = ${synBits} = ${r.syndrome}; overall check P = ${r.overallFails}.`}
            </T>
            <T variant="small" testID="sd-data-out">
              {r.dataOut ? `Data read out: ${r.dataOut.join('')}` : 'Data read out: none (uncorrectable error reported).'}
            </T>
            <ScrollView horizontal focusable>
              <View
                accessible
                accessibilityRole="image"
                accessibilityLabel={`The ${r.total}-bit word as written ${r.written.join('')} and as read ${r.received.join('')}. Check bits at positions ${r.checks.map((ch) => ch.weight).join(', ')}, overall parity at ${r.total}. Failing checks: ${[...r.checks.filter((ch) => ch.syndromeBit).map((ch) => `C${ch.weight}`), ...(r.overallFails ? ['P'] : [])].join(', ') || 'none'}.`}
              >
                <Word r={r} />
              </View>
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="C" label="Check bit (even parity)" />
              <LegendItem color={c.accent} mark="d" label="Data bit" />
              <LegendItem color={c.warning} mark="P" label="Overall parity" />
              <LegendItem color={c.danger} mark="▢" label="Flipped in memory" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable label="Every check bit" header={['Check', 'Covers', 'Written', 'On read']} rows={[...r.checks.map((ch) => [`C${ch.weight}`, ch.covers.join(' '), String(ch.bit), ch.syndromeBit ? 'fails' : 'ok']), ['P', `1–${r.total}`, String(r.overallBit), r.overallFails ? 'fails' : 'ok']]} testID="sd-table" />
            {r.lines.map((l, i) => (
              <T key={i} variant="small" style={{ fontFamily: 'monospace' }} testID={`sd-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Check bits: the fewest k with 2^k ≥ m + k + 1, then one more for SEC-DED. 64-bit memory words need 7 + 1 = 8, which is why ECC DIMMs are 72 bits wide.'}</T>
            <T variant="small">{'C = 0, P = 0: no error. C ≠ 0, P = 1: one error at bit C, flip it. C = 0, P = 1: the P bit itself. C ≠ 0, P = 0: two errors, report but do not correct.'}</T>
            <T variant="caption" tone="faint">
              {'The code only promises single correction and double detection. Three errors can look like one and be "corrected" to the wrong data, and four can cancel out completely. Check bits use even parity at positions 1, 2, 4, 8… and P sits at the end, as in Mano; other books number from the right or put P at position 0.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="secded" />
      </Stack>
    </Screen>
  );
}
