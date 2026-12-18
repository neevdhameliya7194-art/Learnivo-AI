import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { BARREL_MODES, parseBarrel, solveBarrel, type BarrelMode, type BarrelResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Arithmetic right by 5', word: '10110011', amount: '5', mode: 'asr' as BarrelMode },
  { label: 'Left by 3 (overflow)', word: '10110011', amount: '3', mode: 'lsl' as BarrelMode },
  { label: 'Rotate 4 bits', word: '1011', amount: '3', mode: 'rol' as BarrelMode },
  { label: '16-bit rotate right by 9', word: '1110000010100001', amount: '9', mode: 'ror' as BarrelMode },
];

/** The word after each stage, with a wire from every output bit to the bit it was taken from. */
function Stages({ r, at, width }: { r: BarrelResult; at: number; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  // Short row labels leave the cells of a 16-bit word wide enough to read on a phone.
  const compact = n === 16;
  const left = compact ? 34 : 64;
  const cell = Math.min(30, (width - left - 4) / n);
  const box = cell - 3;
  const rowGap = 46;
  const top = 6;
  const rows = [r.input.bits, ...r.stages.map((s) => s.out)];
  const height = top + rows.length * rowGap - (rowGap - box) + 8;
  const x = (i: number) => left + i * cell + box / 2;
  const y = (k: number) => top + k * rowGap;
  return (
    <Svg width={width} height={height}>
      <G>
        {r.stages.map((s, k) => {
          if (k + 1 > at) return null;
          return (
            <G key={`w${k}`}>
              {s.from.map((j, i) => {
                const y1 = y(k) + box;
                const y2 = y(k + 1);
                if (j < 0) {
                  return (
                    <SvgText key={i} x={x(i)} y={y2 - 6} fontSize={10} fontWeight="bold" fill={c.danger} textAnchor="middle">
                      {r.input.mode === 'asr' ? 's' : '0'}
                    </SvgText>
                  );
                }
                const wrap = Math.abs(j - i) !== s.by && s.active;
                return <Line key={i} x1={x(j)} y1={y1} x2={x(i)} y2={y2} stroke={!s.active ? c.border : wrap ? c.secondary : c.accent} strokeWidth={s.active ? 1.6 : 1.2} strokeDasharray={wrap ? '3 3' : undefined} />;
              })}
            </G>
          );
        })}
        {rows.map((bits, k) => {
          if (k > at) return null;
          const s = k > 0 ? r.stages[k - 1]! : null;
          return (
            <G key={`r${k}`}>
              <SvgText x={2} y={y(k) + box / 2 + 4} fontSize={compact ? 10 : 11} fontWeight="bold" fill={c.text}>
                {k === 0 ? (compact ? 'In' : 'Input') : compact && !s!.active ? 'skip' : `${s!.active ? '' : 'skip '}by ${s!.by}`}
              </SvgText>
              {bits.map((b, i) => {
                const filled = s?.active && s.from[i]! < 0;
                return (
                  <G key={i}>
                    <Rect x={left + i * cell} y={y(k)} width={box} height={box} rx={3} fill={c.card} />
                    <Rect x={left + i * cell} y={y(k)} width={box} height={box} rx={3} fill={filled ? c.danger : b ? c.accent : c.secondary} fillOpacity={filled ? 0.22 : b ? 0.28 : 0.1} stroke={k === at ? c.accent : c.border} strokeWidth={k === at ? 1.5 : 1} />
                    <SvgText x={x(i)} y={y(k) + box / 2 + 4} fontSize={Math.min(13, box * 0.75)} fontWeight="bold" fill={c.text} textAnchor="middle">
                      {String(b)}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function BarrelLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [word, setWord] = useState(e0.word);
  const [amount, setAmount] = useState(e0.amount);
  const [mode, setMode] = useState<BarrelMode>(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseBarrel({ word, amount, mode });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BarrelResult>(() => solveBarrel(parseBarrel(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBarrel(parsed.values));
  const r = last;
  const s = useStepper(r.stages.length + 1, JSON.stringify(r.input));
  const note = s.index === 0 ? `Input ${r.input.bits.join('')}, shift amount ${r.input.amount} = ${r.input.amount.toString(2).padStart(r.stages.length, '0')} in binary: one stage per amount bit.` : r.stages[s.index - 1]!.note;

  return (
    <Screen title="Barrel shifter" subtitle="Shift or rotate a word by any amount in one pass: log₂ n stages of multiplexers, each shifting by 1, 2, 4, 8 … when its bit of the amount is 1." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={word === e.word && amount === e.amount && mode === e.mode}
                  onPress={() => {
                    setWord(e.word);
                    setAmount(e.amount);
                    setMode(e.mode);
                  }}
                  testID={`bs-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {BARREL_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`bs-mode-${m.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 2 }}>
                <Input label="Word in binary (4, 8 or 16 bits)" value={word} onChangeText={setWord} keyboardType="number-pad" autoCorrect={false} style={{ fontFamily: 'monospace' }} testID="bs-word" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Shift amount" value={amount} onChangeText={setAmount} keyboardType="number-pad" testID="bs-amount" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="bs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bs-meaning">
              {r.meaning}
            </T>
            {r.lost.length ? <T variant="small" testID="bs-lost">{`Bits shifted out and lost: ${r.lost.join('')}.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Stage by stage</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Barrel shifter, ${r.n} bits. ${note}`}
            >
              <Stages r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="╱" label="Wire through a shifting stage" />
              <LegendItem color={c.secondary} mark="┆" label="Wire that wraps round (rotate)" />
              <LegendItem color={c.danger} mark="■" label={r.input.mode === 'asr' ? 'Fill bit (s = copy of the sign bit)' : 'Fill bit 0'} />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Stage k shifts by 2^k or passes the word through, chosen by bit k of the amount, so any amount from 0 to n − 1 takes the same log₂ n multiplexer delays: n log₂ n two-input multiplexers in all.'}</T>
            <T variant="small">{'Logical left by k multiplies by 2^k (keeping the low n bits); logical right divides an unsigned number by 2^k; arithmetic right copies the sign bit and divides a signed number by 2^k, rounding towards −∞. Arithmetic and logical left shifts are the same.'}</T>
            <T variant="small">{'A rotation keeps every bit, so rotating left by k and then by n − k gives the word back.'}</T>
            <T variant="caption" tone="faint">
              {'Words of 4, 8 or 16 bits and one direction per shifter. Real processors may combine left and right in one shifter (reversing the bits), add carry flags, or use a crossbar or funnel shifter instead.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="barrel" />
      </Stack>
    </Screen>
  );
}
