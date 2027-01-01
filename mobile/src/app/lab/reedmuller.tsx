import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRm, solveRm, type RmResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const PLAIN = [false, false, false, false];
const EXAMPLES: { label: string; table: string; neg: boolean[] }[] = [
  { label: 'Majority', table: '00010111', neg: PLAIN },
  { label: 'Sum bit', table: '01101001', neg: PLAIN },
  { label: 'NOR, plain', table: '10000000', neg: PLAIN },
  { label: 'NOR, complemented', table: '10000000', neg: [true, true, true, false] },
  { label: 'Prime numbers 0–15', table: '0011010100010100', neg: PLAIN },
];

/** The columns of the butterfly. A line joins the two rows that give each new lower value. */
function Butterfly({ r, step, width }: { r: RmResult; step: number; width: number }) {
  const { c } = useTheme();
  const rows = r.input.table.length;
  const n = r.vars.length;
  const h = rows > 8 ? 24 : 30;
  const top = 28;
  const left = n > 3 ? 52 : 44;
  const right = width - 52;
  const x = (k: number) => left + 14 + (k * (right - left - 28)) / n;
  const y = (i: number) => top + i * h + h / 2;
  const cell = 11;
  const done = step === n;
  return (
    <Svg width={width} height={top + rows * h + 6}>
      <SvgText x={left - 14} y={16} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        {r.vars.join('')}
      </SvgText>
      {r.frames.map((f, k) => (
        <SvgText key={k} x={x(k)} y={16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {f.variable ?? 'F'}
        </SvgText>
      ))}
      <SvgText x={right + 10} y={16} fontSize={12} fontWeight="700" fill={c.text}>
        term
      </SvgText>
      {r.input.table.map((_, i) => (
        <SvgText key={i} x={left - 14} y={y(i) + 4} fontSize={12} textAnchor="end" fill={c.text}>
          {i.toString(2).padStart(n, '0')}
        </SvgText>
      ))}
      {r.frames.slice(1, step + 1).map((f, k) => (
        <G key={k}>
          {f.pairs.map((p) => (
            <G key={p.from}>
              <Line x1={x(k) + cell} y1={y(p.from)} x2={x(k + 1) - cell} y2={y(p.to)} stroke={k + 1 === step ? c.accent : c.textMuted} strokeWidth={k + 1 === step ? 2 : 1} strokeOpacity={k + 1 === step ? 1 : 0.45} />
              <Line x1={x(k) + cell} y1={y(p.to)} x2={x(k + 1) - cell} y2={y(p.to)} stroke={k + 1 === step ? c.accent : c.textMuted} strokeWidth={k + 1 === step ? 2 : 1} strokeOpacity={k + 1 === step ? 1 : 0.45} />
            </G>
          ))}
        </G>
      ))}
      {r.frames.slice(0, step + 1).map((f, k) => (
        <G key={k}>
          {f.column.map((v, i) => {
            const now = k === step;
            const color = v ? c.warning : c.textMuted;
            return (
              <G key={i}>
                <Rect x={x(k) - cell} y={y(i) - cell} width={2 * cell} height={2 * cell} rx={5} fill={c.card} />
                <Rect x={x(k) - cell} y={y(i) - cell} width={2 * cell} height={2 * cell} rx={5} fill={color} fillOpacity={v ? 0.3 : 0.1} stroke={color} strokeWidth={now ? 2 : 1} />
                <SvgText x={x(k)} y={y(i) + 4.5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {v}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
      {done
        ? r.names.map((name, i) => (
            <SvgText key={i} x={right + 10} y={y(i) + 4} fontSize={name.length > 6 ? 10 : 13} fontWeight={r.coeffs[i] ? '700' : '400'} fill={c.text}>
              {r.coeffs[i] ? name : '–'}
            </SvgText>
          ))
        : null}
    </Svg>
  );
}

export default function ReedMullerLab() {
  const { c } = useTheme();
  const [table, setTable] = useState(EXAMPLES[0]!.table);
  const [neg, setNeg] = useState<boolean[]>(PLAIN);
  const [width, setWidth] = useState(320);
  const parsed = parseRm(table, neg);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RmResult>(() => solveRm(parseRm(EXAMPLES[0]!.table, PLAIN).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRm(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, r);
  const same = (a: boolean[], b: boolean[]) => a.every((v, i) => v === b[i]);

  return (
    <Screen title="Reed–Muller form" subtitle="Any logic function written with AND and XOR only." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={x.table === table && same(x.neg, neg)}
                  onPress={() => {
                    setTable(x.table);
                    setNeg(x.neg);
                  }}
                  testID={`rm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Output column of the truth table, from 00…0 to 11…1" value={table} onChangeText={setTable} keyboardType="number-pad" autoCorrect={false} testID="rm-table" />
            <T variant="caption" tone="faint">
              4, 8 or 16 values. A is the first (most significant) input. Tap an input to use it complemented everywhere:
            </T>
            <Row wrap gap={space.xs}>
              {r.vars.map((v, i) => (
                <Chip key={v} label={neg[i] ? `${v}′ complemented` : `${v} plain`} selected={neg[i]!} onPress={() => setNeg(neg.map((x, j) => (j === i ? !x : x)))} testID={`rm-var-${v}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              testID="rm-butterfly"
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Column after ${s.index} rounds: ${r.frames[s.index]!.column.join(' ')}.`}
            >
              <Butterfly r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="1" label="value 1" />
              <LegendItem color={c.textMuted} mark="0" label="value 0" />
              <LegendItem color={c.accent} mark="⊕" label="two rows joined by XOR" />
            </Row>
            <StepControls s={s} note={r.frames[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Reading the result</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="rm-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'F = F₀ ⊕ A·(F₀ ⊕ F₁)     plain A\nF = F₁ ⊕ A′·(F₀ ⊕ F₁)    complemented A\nx ⊕ x = 0,  x ⊕ 1 = x′'}
            </T>
            <T variant="small">F₀ is the function with A = 0 and F₁ with A = 1. Doing this for every input, one after another, gives the whole form.</T>
            <T variant="small">Once you decide which inputs are complemented, a function has exactly one Reed–Muller form. So two circuits are equal when their forms are equal.</T>
            <T variant="small">Adders and parity checkers become very short this way. Functions with a single 1, such as NOR, need the right choice of complemented inputs.</T>
            <T variant="caption" tone="faint">
              Each input is used in one way only, plain or complemented. Forms that mix both can be shorter still; they are not covered. The number of terms is a simple measure; the real cost depends on the gates of the chip.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="reedmuller" />
      </Stack>
    </Screen>
  );
}
