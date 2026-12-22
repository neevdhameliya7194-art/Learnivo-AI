import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { friisFactor, parseNoise, showNoise, solveNoise, type NoiseResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Amplifier at the antenna', stages: 'LNA 15 1.5\nCable -3 3\nAmp 20 4' },
  { label: 'Cable first', stages: 'Cable -3 3\nLNA 15 1.5\nAmp 20 4' },
  { label: 'With a mixer', stages: 'LNA 15 1.5\nFilter -2 2\nMixer -7 7\nIF 30 4' },
];

/** The stages in a row, and under each one the noise figure of the chain up to that point. */
function Chain({ r, width }: { r: NoiseResult; width: number }) {
  const { c } = useTheme();
  const { stages } = r.input;
  const sofar = stages.map((_, i) => 10 * Math.log10(friisFactor(stages.slice(0, i + 1))));
  const slot = width / stages.length;
  const box = Math.min(slot - 12, 84);
  const [top, base] = [96, 206];
  const most = Math.max(...sofar, 0.1);
  return (
    <Svg width={width} height={246}>
      <Line x1={2} y1={34} x2={width - 2} y2={34} stroke={c.textMuted} strokeWidth={2} />
      <Line x1={2} y1={base} x2={width - 2} y2={base} stroke={c.text} strokeWidth={1.2} />
      {stages.map((x, i) => {
        const mid = (i + 0.5) * slot;
        const h = (sofar[i]! / most) * (base - top);
        const old = i ? (sofar[i - 1]! / most) * (base - top) : 0;
        return (
          <G key={x.name}>
            <Rect x={mid - box / 2} y={14} width={box} height={40} rx={6} fill={c.bgElevated} />
            <Rect x={mid - box / 2} y={14} width={box} height={40} rx={6} fill={x.gain >= 0 ? c.secondary : c.warning} fillOpacity={0.18} stroke={x.gain >= 0 ? c.secondary : c.warning} strokeWidth={1.8} />
            <SvgText x={mid} y={31} fontSize={Math.min(12, (box * 1.7) / x.name.length)} fontWeight="700" textAnchor="middle" fill={c.text}>
              {x.name}
            </SvgText>
            <SvgText x={mid} y={46} fontSize={Math.min(11, box / 5)} textAnchor="middle" fill={c.text}>
              {`${x.gain > 0 ? '+' : ''}${showNoise(x.gain)} dB`}
            </SvgText>
            <Rect x={mid - box / 3} y={base - old} width={(box * 2) / 3} height={old} fill={c.accent} fillOpacity={0.25} />
            <Rect x={mid - box / 3} y={base - h} width={(box * 2) / 3} height={Math.max(1, h - old)} fill={c.danger} />
            <SvgText x={mid} y={base - h - 6} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(Number(sofar[i]!.toFixed(2)))}
            </SvgText>
            <SvgText x={mid} y={base + 15} fontSize={11} textAnchor="middle" fill={c.text}>
              {i ? `after ${i + 1}` : 'after 1'}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={width / 2} y={base + 32} fontSize={11} textAnchor="middle" fill={c.text}>
        noise figure of the chain so far, dB
      </SvgText>
    </Svg>
  );
}

export default function NoiseLab() {
  const { c } = useTheme();
  const [stages, setStages] = useState(EXAMPLES[0]!.stages);
  const [bandwidth, setBandwidth] = useState('200');
  const [snr, setSnr] = useState('10');
  const [width, setWidth] = useState(320);
  const parsed = parseNoise({ stages, bandwidth, snr });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NoiseResult>(() => solveNoise(parseNoise({ stages: EXAMPLES[0]!.stages, bandwidth: '200', snr: '10' }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNoise(parsed.values));
  const r = last;

  return (
    <Screen title="Noise figure of a receiver chain" subtitle="Why the first amplifier sits right behind the antenna." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={stages === x.stages} onPress={() => setStages(x.stages)} testID={`nf-example-${i}`} />
              ))}
            </Row>
            <Input label="Stages in order: name, gain (dB), noise figure (dB)" value={stages} onChangeText={setStages} multiline numberOfLines={5} autoCorrect={false} testID="nf-stages" />
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 130 }}>
                <Input label="Bandwidth (kHz)" value={bandwidth} onChangeText={setBandwidth} keyboardType="decimal-pad" testID="nf-bandwidth" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 130 }}>
                <Input label="SNR needed (dB)" value={snr} onChangeText={setSnr} testID="nf-snr" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              A cable or filter that loses 3 dB has a gain of −3 dB and, at room temperature, a noise figure of 3 dB.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chain of ${r.input.stages.map((x) => x.name).join(', ')}. Noise figure after each stage: ${r.input.stages.map((_, i) => `${(10 * Math.log10(friisFactor(r.input.stages.slice(0, i + 1)))).toFixed(2)} dB`).join(', ')}.`}
            >
              <Chain r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="▭" label="Gain" />
              <LegendItem color={c.warning} mark="▭" label="Loss" />
              <LegendItem color={c.danger} mark="■" label="Added by this stage" />
              <LegendItem color={c.accent} mark="■" label="From earlier stages" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Each stage as plain ratios, and its share of the total noise factor"
              header={['stage', 'F', 'G', 'gain before', 'adds']}
              rows={r.input.stages.map((x, i) => [x.name, showNoise(r.parts[i]!.factor), showNoise(r.parts[i]!.gain), showNoise(r.parts[i]!.before), showNoise(r.parts[i]!.adds)])}
              testID="nf-table"
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="nf-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'F = F₁ + (F₂ − 1)/G₁ + (F₃ − 1)/(G₁G₂) + …\nNF = 10 log₁₀ F     Tₑ = 290 (F − 1)'}
            </T>
            <T variant="small">Turn dB into plain ratios before using Friis’ formula. The noise of each stage is divided by all the gain in front of it, so a quiet first stage with enough gain hides what follows. A loss in front does the opposite: it divides the signal and multiplies the noise that counts.</T>
            <T variant="small">The noise figure says how much worse the signal-to-noise ratio is at the output than at the input.</T>
            <T variant="caption" tone="faint">
              Assumes matched stages, one bandwidth throughout and input noise at 290 K. The quietest order looks at noise only: a stage moved past a mixer would have to work at another frequency, and strong signals must not overload what follows.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="noisefig" />
      </Stack>
    </Screen>
  );
}
