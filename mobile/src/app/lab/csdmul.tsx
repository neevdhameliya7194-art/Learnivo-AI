import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { csdShow, parseCsd, solveCsd, type CsdResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  constant: string;
  x: string;
}
const EXAMPLES: { label: string; form: Form }[] = [
  { label: '× 231', form: { constant: '231', x: '5' } },
  { label: '× 7', form: { constant: '7', x: '-12' } },
  { label: '× 85: nothing to save', form: { constant: '85', x: '3' } },
  { label: '× 4095', form: { constant: '4095', x: '10' } },
];
const show = csdShow;
const read = (f: Form) => parseCsd(f.constant, f.x);

function Digits({ r, width, done }: { r: CsdResult; width: number; done: number }) {
  const { c } = useTheme();
  const n = r.csd.length;
  const w = Math.max(270, Math.min(width, 560));
  const left = 48;
  const cell = Math.min(34, (w - left - 2) / n);
  const rows = [
    { name: 'Binary', digits: r.binary, shown: n },
    { name: 'CSD', digits: r.csd, shown: done },
  ];
  return (
    <Svg width={w} height={104}>
      <G>
        <SvgText x={left - 6} y={14} fontSize={10} textAnchor="end" fill={c.text}>
          Shift
        </SvgText>
        {r.csd.map((_, i) => (
          <SvgText key={i} x={left + cell * (i + 0.5)} y={14} fontSize={cell < 16 ? 8.5 : 10} textAnchor="middle" fill={c.text}>
            {String(n - 1 - i)}
          </SvgText>
        ))}
        {rows.map((row, k) => (
          <G key={row.name}>
            <SvgText x={left - 6} y={42 + k * 42} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
              {row.name}
            </SvgText>
            {row.digits.map((d, i) => {
              const hidden = n - i > row.shown;
              const col = hidden || d === 0 ? c.textMuted : d > 0 ? c.accent : c.warning;
              const now = k === 1 && n - i === row.shown;
              return (
                <G key={i}>
                  <Rect x={left + cell * i + 0.8} y={24 + k * 42} width={cell - 1.6} height={28} rx={3} fill={col} fillOpacity={hidden || d === 0 ? 0.04 : 0.24} stroke={now ? c.text : col} strokeWidth={now ? 2.2 : 1} strokeDasharray={hidden ? '3,3' : undefined} />
                  {hidden ? null : (
                    <SvgText x={left + cell * (i + 0.5)} y={42 + k * 42} fontSize={cell < 16 ? 9.5 : 12} fontWeight={d === 0 ? '400' : '700'} textAnchor="middle" fill={c.text}>
                      {show(d)}
                    </SvgText>
                  )}
                </G>
              );
            })}
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function CsdLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(EXAMPLES[0]!.form);
  const [width, setWidth] = useState(320);
  const parsed = read(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CsdResult>(() => solveCsd(read(EXAMPLES[0]!.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCsd(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));

  return (
    <Screen title="Canonical signed digits" subtitle="Multiply by a constant with no multiplier: a few shifts, additions and subtractions." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={JSON.stringify(form) === JSON.stringify(ex.form)} onPress={() => setForm(ex.form)} testID={`cs-example-${i}`} />
              ))}
            </Row>
            <Input label="Constant" value={form.constant} onChangeText={(t) => setForm({ ...form, constant: t })} autoCorrect={false} testID="cs-constant" />
            <Input label="x" value={form.x} onChangeText={(t) => setForm({ ...form, x: t })} autoCorrect={false} testID="cs-x" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Binary digits of ${r.input.constant}: ${r.binary.join(' ')}. Canonical signed digits: ${r.csd.map((d) => (d < 0 ? 'minus 1' : String(d))).join(' ')}. The last ${s.index + 1} are worked out so far.`}
            >
              <Digits r={r} width={width} done={s.index + 1} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="1: add the shifted x" />
              <LegendItem color={c.warning} mark="■" label="−1: subtract it" />
              <LegendItem color={c.textMuted} mark="- -" label="Not worked out yet" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`${r.input.constant} × ${show(r.input.x)} by shifting`}</T>
            <MonoTable
              label="Terms added in canonical signed digit form"
              header={['Term', 'Value']}
              rows={[...r.csdTerms.map((t) => [`${t.sign < 0 ? '−' : '+'} x${t.shift ? ` << ${t.shift}` : ''}`, show(t.value)]), ['Total', show(r.product)]]}
              testID="cs-terms"
            />
            <MonoTable
              label="Binary and canonical signed digit form compared"
              header={['Form', 'Non-zero digits', 'Adders']}
              rows={[
                ['Binary', String(r.binaryTerms.length), String(r.binaryAdders)],
                ['CSD', String(r.csdTerms.length), String(r.csdAdders)],
              ]}
              testID="cs-compare"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'n even        digit 0,   n → n/2\nn mod 4 = 1   digit 1,   n → (n − 1)/2\nn mod 4 = 3   digit −1,  n → (n + 1)/2'}
            </T>
            <T variant="small">{"A run of 1s costs one adder for each 1 after the first. Written as a larger power minus a smaller one, 1111 = 10000 − 1, it costs a single subtraction."}</T>
            <T variant="small">{"No two non-zero digits touch, so at most about half the digits are non-zero. On average it is about a third, against a half in plain binary."}</T>
            <T variant="small">{"A shift by a fixed amount is only wiring, so the adders are the cost. FIR filters with fixed coefficients are often built this way."}</T>
            <T variant="caption" tone="faint">
              {"One constant on its own. Sharing partial results can save more: 45x = 9(5x) needs only 2 adders, while CSD needs 3. A subtractor is counted as one adder, and the width of each adder is not considered."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="csdmul" />
      </Stack>
    </Screen>
  );
}
