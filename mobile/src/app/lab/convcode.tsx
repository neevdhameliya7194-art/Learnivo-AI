import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { convStateName, parseConvCode, solveConvCode, type ConvCodeResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two wrong bits', m: '1011', g: '7 5', e: '3 8' },
  { label: 'No errors', m: '1011', g: '7 5', e: '' },
  { label: 'Too many errors', m: '1011', g: '7 5', e: '1 2 3' },
  { label: 'Eight states', m: '11010', g: '15 17', e: '4 11' },
];

/** The trellis: states down, steps across, the kept branch into every state and the winning path. */
function Trellis({ r, step, width }: { r: ConvCodeResult; step: number; width: number }) {
  const { c } = useTheme();
  const steps = r.bits.length;
  const done = step > steps;
  const shown = Math.min(step, steps);
  const [left, top] = [38, 50];
  const rowH = r.states > 4 ? 34 : 46;
  const X = (t: number) => left + 12 + (t * (width - left - 26)) / steps;
  const Y = (s: number) => top + 14 + s * rowH;
  const flipped = (t: number, i: number) => r.input.flips.includes(t * r.n + i + 1);
  const small = X(1) - X(0) < 30;
  return (
    <Svg width={width} height={top + r.states * rowH + 6}>
      {r.received.map((group, t) => (
        <G key={`r${t}`}>
          <SvgText x={(X(t) + X(t + 1)) / 2} y={16} fontSize={small ? 11 : 13} fontWeight={t + 1 === step ? '700' : '400'} textAnchor="middle" fill={c.text}>
            {group}
          </SvgText>
          <SvgText x={(X(t) + X(t + 1)) / 2} y={31} fontSize={small ? 11 : 13} fontWeight="700" textAnchor="middle" fill={c.danger}>
            {[...group].some((_, i) => flipped(t, i)) ? [...group].map((_, i) => (flipped(t, i) ? '×' : '·')).join('') : ''}
          </SvgText>
        </G>
      ))}
      {Array.from({ length: r.states }, (_, s) => (
        <SvgText key={`s${s}`} x={2} y={Y(s) + 4} fontSize={12} fontWeight="700" fill={c.text}>
          {convStateName(s, r.K)}
        </SvgText>
      ))}
      {r.columns.slice(1, shown + 1).map((column, t) =>
        column.map((cell, s) =>
          cell.metric === null ? null : (
            <G key={`e${t}-${s}`}>
              {cell.other ? <Line x1={X(t)} y1={Y(cell.other.from)} x2={X(t + 1)} y2={Y(s)} stroke={c.textMuted} strokeWidth={1.2} strokeDasharray="3 4" /> : null}
              <Line x1={X(t)} y1={Y(cell.from)} x2={X(t + 1)} y2={Y(s)} stroke={c.secondary} strokeWidth={2} />
            </G>
          ),
        ),
      )}
      {done ? r.path.slice(1).map((s, t) => <Line key={`p${t}`} x1={X(t)} y1={Y(r.path[t]!)} x2={X(t + 1)} y2={Y(s)} stroke={c.accent} strokeWidth={5} />) : null}
      {r.columns.slice(0, shown + 1).map((column, t) =>
        column.map((cell, s) => {
          if (cell.metric === null) return null;
          const won = done && r.path[t] === s;
          return (
            <G key={`n${t}-${s}`}>
              <Circle cx={X(t)} cy={Y(s)} r={10} fill={c.card} stroke={won ? c.accent : c.secondary} strokeWidth={won ? 3 : 1.5} />
              <SvgText x={X(t)} y={Y(s) + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                {cell.metric}
              </SvgText>
            </G>
          );
        }),
      )}
    </Svg>
  );
}

export default function ConvCodeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseConvCode(f.m, f.g, f.e);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ConvCodeResult>(() => solveConvCode(parseConvCode(e0.m, e0.g, e0.e).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveConvCode(parsed.values));
  const r = last;
  const s = useStepper(r.notes.length, JSON.stringify(r.input));
  const column = r.columns[Math.min(s.index, r.bits.length)]!;

  return (
    <Screen title="Convolutional code" subtitle="Bits that lean on their neighbours, and a decoder that finds the most likely path through them." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`cv-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Message bits" value={f.m} onChangeText={(m) => setF({ ...f, m })} autoCorrect={false} testID="cv-message" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Generators (octal)" value={f.g} onChangeText={(g) => setF({ ...f, g })} autoCorrect={false} testID="cv-gens" />
              </View>
            </Row>
            <Input label="Sent bits that arrive wrong (positions from 1)" value={f.e} onChangeText={(e) => setF({ ...f, e })} autoCorrect={false} placeholder="none" testID="cv-flips" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted">
              Received bits are on top, with × under a wrong one. The number in a circle counts the wrong bits on the best path to that state.
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Trellis with ${r.states} states after step ${Math.min(s.index, r.bits.length)} of ${r.bits.length}. ${column.map((x, i) => (x.metric === null ? '' : `State ${convStateName(i, r.K)}: ${x.metric}.`)).filter(Boolean).join(' ')}`}
            >
              <Trellis r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="kept branch" />
              <LegendItem color={c.textMuted} mark="- -" label="branch given up" />
              <LegendItem color={c.accent} mark="━" label="winning path (last step)" />
            </Row>
            <StepControls s={s} note={r.notes[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cv-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'states = 2^(K − 1)\nsurely corrects ⌊(d_free − 1) / 2⌋ errors'}
            </T>
            <T variant="small">Two paths that meet in a state have the same future. So only the better one is kept, and the work grows with the number of states, not with the 2^L possible messages.</T>
            <T variant="small">Errors that are spread out are repaired one after another. A burst of errors is hard for this code, so real links shuffle the bits first (interleaving).</T>
            <T variant="caption" tone="faint">
              Hard decisions: every received bit is a plain 0 or 1. Real receivers also use how sure they are of each bit, which gains about 2 dB. Zeros are added so that the path ends in the all-zero state. On a tie the branch found first is kept.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="convcode" />
      </Stack>
    </Screen>
  );
}
