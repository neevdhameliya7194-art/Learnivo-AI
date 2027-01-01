import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { BMI_LIMITS, parseBitmapIndex, solveBitmapIndex, type BmiResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'CSE in year 2', a: 'branch: CSE ECE CSE ME ECE CSE ME CSE', b: 'year: 1 2 2 3 1 2 1 3', q: 'branch = CSE AND year = 2' },
  { label: 'ME or first year', a: 'branch: CSE ECE CSE ME ECE CSE ME CSE', b: 'year: 1 2 2 3 1 2 1 3', q: 'branch = ME OR year = 1' },
  { label: 'Not CSE, not ECE', a: 'branch: CSE ECE CSE ME ECE CSE ME CSE', b: 'year: 1 2 2 3 1 2 1 3', q: 'NOT (branch = CSE OR branch = ECE)' },
  { label: 'Orders: paid UPI or card', a: 'status: paid due paid paid due paid due paid paid due paid paid', b: 'mode: UPI card UPI cash UPI card card UPI cash UPI card UPI', q: 'status = paid AND (mode = UPI OR mode = card)' },
];

/** Every bitmap the query reads or makes, one row of cells per step; the last one is the result. */
function Bitmaps({ r, width }: { r: BmiResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const cell = Math.min(20, (w - 4) / r.rows);
  const lineH = cell + 22;
  const top = r.rows <= 16 ? 14 : 0;
  const h = top + r.steps.length * lineH + 4;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.rows <= 16
          ? Array.from({ length: r.rows }, (_, i) => (
              <SvgText key={i} x={2 + i * cell + cell / 2} y={10} fontSize={9} fill={c.text} textAnchor="middle">
                {String(i + 1)}
              </SvgText>
            ))
          : null}
        {r.steps.map((s, k) => {
          const y = top + k * lineH;
          const last = k === r.steps.length - 1;
          const color = last ? c.accent : c.secondary;
          return (
            <G key={s.label}>
              <SvgText x={2} y={y + 13} fontSize={11} fontWeight={last ? 'bold' : 'normal'} fill={c.text}>
                {s.label.length > 48 ? `${s.label.slice(0, 47)}…` : s.label}
              </SvgText>
              {[...s.bits].map((b, i) => (
                <Rect key={i} x={2 + i * cell} y={y + 18} width={cell - 2} height={cell - 2} fill={b === '1' ? color : c.text} fillOpacity={b === '1' ? 0.55 : 0.06} stroke={b === '1' ? color : c.textMuted} strokeWidth={1} />
              ))}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function BitmapIndexLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [q, setQ] = useState(e0.q);
  const [width, setWidth] = useState(320);
  const parsed = parseBitmapIndex(a, b, q);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BmiResult>(() => solveBitmapIndex(parseBitmapIndex(e0.a, e0.b, e0.q).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBitmapIndex(parsed.values));
  const r = last;

  return (
    <Screen title="Bitmap index" subtitle="One bitmap per column value, one bit per row: answer AND, OR and NOT queries by combining bits instead of reading rows." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && q === e.q}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setQ(e.q);
                  }}
                  testID={`bmi-example-${i}`}
                />
              ))}
            </Row>
            <Input label="First column (name: one value per row)" value={a} onChangeText={setA} testID="bmi-a" autoCapitalize="none" autoCorrect={false} />
            <Input label="Second column (name: one value per row)" value={b} onChangeText={setB} testID="bmi-b" autoCapitalize="none" autoCorrect={false} />
            <Input label="Query (AND, OR, NOT, brackets)" value={q} onChangeText={setQ} testID="bmi-q" autoCapitalize="none" autoCorrect={false} />
            <T variant="caption" tone="faint">{`Up to ${BMI_LIMITS.maxRows} rows and ${BMI_LIMITS.maxValues} different values a column.`}</T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bmi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bmi-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bmi-size">
              {`Both indexes take ${r.rows} × (${r.index[0].values.length} + ${r.index[1].values.length}) = ${r.indexBits} bits; lists of ${BMI_LIMITS.ridBits}-bit row ids would take 2 × ${r.rows} × ${BMI_LIMITS.ridBits} = ${r.ridBits} bits.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The bitmaps, step by step</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.steps.map((s) => `${s.label}: ${s.bits}`).join('. ')}. Matching rows: ${r.matches.join(', ') || 'none'}.`}
            >
              <Bitmaps r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="1 bit: the row has it" />
              <LegendItem color={c.accent} mark="■" label="1 bit in the result" />
              <LegendItem color={c.textMuted} mark="□" label="0 bit" />
            </Row>
            {r.steps.map((s, i) => (
              <T key={s.label} variant="small" testID={`bmi-step-${i}`}>
                {`${s.label}: ${s.note}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The two indexes</T>
            {r.index.map((col, ci) => (
              <Stack key={col.name} gap={space.xs}>
                <T variant="smallStrong">{`Index on ${col.name}`}</T>
                {col.values.map((v, i) => (
                  <T key={v} variant="mono" testID={`bmi-index-${ci}-${i}`}>
                    {`${v}: ${col.bitmaps[i]}`}
                  </T>
                ))}
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A bitmap index keeps, for each value of a column, a string of bits with one bit per row. Every row has a 1 in exactly one bitmap of each column.'}</T>
            <T variant="small">{'AND, OR and NOT become bitwise operations on whole machine words, so a query over many conditions is fast, and COUNT is just the number of 1 bits.'}</T>
            <T variant="small">{'It suits columns with few distinct values (branch, year, gender, status) in data that is mostly read, such as a data warehouse. With many distinct values the bitmaps grow, and updates must change several bitmaps.'}</T>
            <T variant="caption" tone="faint">
              {'Real systems compress the bitmaps (run-length or word-aligned codes) and map bit positions to row ids. Size here is uncompressed and ignores the per-value header.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bitmapidx" />
      </Stack>
    </Screen>
  );
}
