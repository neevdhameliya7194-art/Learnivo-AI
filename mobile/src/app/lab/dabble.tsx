import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseDabble, solveDabble, type DabbleResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '255', bits: '11111111' },
  { label: '180', bits: '10110100' },
  { label: '723 (10 bits)', bits: '1011010011' },
  { label: '65535 (16 bits)', bits: '1111111111111111' },
];

const PLACES = ['Ones', 'Tens', 'Hundreds', 'Thousands', 'Ten-thousands'];
const nib = (d: number) => d.toString(2).padStart(4, '0');

/** The shift register row by row: BCD digit groups then the binary bits still to come in. */
function Register({ r, width }: { r: DabbleResult; width: number }) {
  const { c } = useTheme();
  const cw = 8;
  const labelW = 58;
  const groupW = 4 * cw + 10;
  const n = r.input.bits.length;
  const natural = labelW + r.digitCount * groupW + 8 + n * cw + 8;
  const rowH = 18;
  const top = 22;
  const naturalH = top + (r.rows.length + 1) * rowH + 6;
  const w = Math.min(width, natural);
  const scale = w / natural;
  const binX = labelW + r.digitCount * groupW + 8;
  const rows = [{ label: 'Start', digits: Array<number>(r.digitCount).fill(0), rest: r.input.bits, added: [] as number[] }, ...r.rows.map((row) => ({ label: row.action === 'add' ? 'Add 3' : `Shift ${row.shift}`, digits: row.digits, rest: row.rest, added: row.added }))];
  return (
    <Svg width={w} height={naturalH * scale} viewBox={`0 0 ${natural} ${naturalH}`}>
      <G>
        {Array.from({ length: r.digitCount }, (_, i) => (
          <SvgText key={`h${i}`} x={labelW + i * groupW + 2 * cw} y={14} fontSize={9} fill={c.text} textAnchor="middle">
            {PLACES[r.digitCount - 1 - i]}
          </SvgText>
        ))}
        <SvgText x={binX} y={14} fontSize={9} fill={c.text}>
          Binary
        </SvgText>
        <Line x1={binX - 5} y1={top - 4} x2={binX - 5} y2={naturalH - 4} stroke={c.textMuted} strokeWidth={1} />
        {rows.map((row, k) => {
          const y = top + k * rowH;
          return (
            <G key={`r${k}`}>
              <SvgText x={0} y={y + 12} fontSize={10} fill={c.text} fontWeight={row.label === 'Add 3' ? '700' : '400'}>
                {row.label}
              </SvgText>
              {row.digits.map((d, i) => (
                <G key={`d${i}`}>
                  {row.added.includes(i) ? <Rect x={labelW + i * groupW - 2} y={y} width={4 * cw + 4} height={rowH - 2} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={1} rx={3} /> : null}
                  <SvgText x={labelW + i * groupW} y={y + 12} fontSize={11} fontFamily="monospace" fill={c.text}>
                    {nib(d)}
                  </SvgText>
                </G>
              ))}
              <SvgText x={binX} y={y + 12} fontSize={11} fontFamily="monospace" fill={c.secondary}>
                {row.rest}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function DabbleLab() {
  const { c } = useTheme();
  const [bits, setBits] = useState(EXAMPLES[0]!.bits);
  const [width, setWidth] = useState(320);
  const parsed = parseDabble(bits);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DabbleResult>(() => solveDabble({ bits: EXAMPLES[0]!.bits }));
  if (parsed.values && parsed.values.bits !== last.input.bits) setLast(solveDabble(parsed.values));
  const r = last;

  return (
    <Screen title="Shift-and-add-3 (double dabble)" subtitle="Turn a binary number into decimal digits with only shifts and add-3 corrections, the way a hardware converter does it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={bits === e.bits} onPress={() => setBits(e.bits)} testID={`dd-example-${i}`} />
              ))}
            </Row>
            <Input label="Binary number (up to 16 bits)" value={bits} onChangeText={setBits} autoCapitalize="none" testID="dd-bits" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="dd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The shift register</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.bits.length} shifts of the register, with ${r.corrections} add-3 corrections highlighted, ending with BCD ${r.bcd}.`}
            >
              <Register r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Digit that had 3 added" />
              <LegendItem color={c.secondary} mark="—" label="Binary bits still to shift in" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs} testID="dd-steps">
            <T variant="h3">Corrections</T>
            {r.rows.filter((row) => row.action === 'add').length ? (
              r.rows
                .filter((row) => row.action === 'add')
                .map((row) => (
                  <T key={row.shift} variant="small">
                    {row.note}
                  </T>
                ))
            ) : (
              <T variant="small">No digit ever reached 5 before a shift, so no correction was needed.</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Shift left once per binary bit. Before each shift, add 3 to every BCD digit that is 5 or more. After n shifts the BCD digits hold the number in decimal.'}</T>
            <T variant="small">{'Why 3: a digit of 5 or more becomes 10 or more after the shift. Adding 3 first is the same as adding 6 afterwards, which skips the six unused codes 1010–1111 and carries 1 into the next digit.'}</T>
            <T variant="small">{'An n-bit number needs as many BCD digits as 2ⁿ − 1 has decimal digits: 3 for 8 bits, 5 for 16 bits.'}</T>
            <T variant="caption" tone="faint">
              {'Unsigned whole numbers only. In hardware each add-3 step is a small combinational block, so the converter is a grid of these blocks or one shift register with a counter; the reverse conversion (BCD to binary) shifts right and subtracts 3.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dabble" />
      </Stack>
    </Screen>
  );
}
