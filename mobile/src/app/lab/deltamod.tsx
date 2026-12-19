import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { DELTAMOD_EXAMPLES, parseDeltaMod, showDeltaMod, solveDeltaMod, type DeltaModResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** One message period: the sine, the staircase that the bits rebuild, and the bits along the bottom. */
function Wave({ r, width }: { r: DeltaModResult; width: number }) {
  const { c } = useTheme();
  const h = 200;
  const plotH = 160;
  const s = r.samples;
  const top = Math.max(r.input.am, ...s.map((p) => Math.abs(p.mq))) * 1.08;
  const end = s.at(-1)!.t;
  const X = (t: number) => 14 + (t / end) * (width - 28);
  const Y = (v: number) => 10 + ((top - v) / (2 * top)) * (plotH - 20);
  const sine = Array.from({ length: 121 }, (_, i) => {
    const t = (end * i) / 120;
    return `${X(t).toFixed(1)},${Y(r.input.am * Math.sin(2 * Math.PI * r.input.fm * t)).toFixed(1)}`;
  }).join(' ');
  const stairs: string[] = [];
  let prev = 0;
  s.forEach((p, i) => {
    const next = s[i + 1]?.t ?? end;
    stairs.push(`${X(p.t).toFixed(1)},${Y(prev).toFixed(1)}`, `${X(p.t).toFixed(1)},${Y(p.mq).toFixed(1)}`, `${X(next).toFixed(1)},${Y(p.mq).toFixed(1)}`);
    prev = p.mq;
  });
  const cell = (width - 28) / s.length;
  return (
    <Svg width={width} height={h}>
      <Line x1={14} y1={Y(0)} x2={width - 14} y2={Y(0)} stroke={c.textFaint} strokeWidth={1} />
      <Polyline points={sine} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="5 3" />
      <Polyline points={stairs.join(' ')} fill="none" stroke={c.accent} strokeWidth={2} strokeLinejoin="round" />
      {s.length <= 80 ? (
        <G>
          {s.map((p, i) => (
            <Rect key={i} x={14 + i * cell} y={plotH + 6} width={Math.max(1, cell - 1)} height={14} fill={p.bit ? c.accent : c.textFaint} fillOpacity={p.bit ? 0.85 : 0.3} />
          ))}
        </G>
      ) : null}
      <SvgText x={14} y={h - 2} fontSize={10} fill={c.text}>
        {s.length <= 80 ? 'bits: tall colour = 1, faint = 0' : `${s.length} bits (too many to draw)`}
      </SvgText>
    </Svg>
  );
}

export default function DeltaModLab() {
  const { c } = useTheme();
  const e0 = DELTAMOD_EXAMPLES[0]!;
  const [am, setAm] = useState(e0.am);
  const [fm, setFm] = useState(e0.fm);
  const [fs, setFs] = useState(e0.fs);
  const [step, setStep] = useState(e0.step);
  const [width, setWidth] = useState(320);
  const parsed = parseDeltaMod(am, fm, fs, step);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DeltaModResult>(() => solveDeltaMod(parseDeltaMod(e0.am, e0.fm, e0.fs, e0.step).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDeltaMod(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 96 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Delta modulation" subtitle="Send one bit per sample: up a step or down a step. See when the staircase keeps up with a sine, when it suffers slope overload and when it hunts with granular noise." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {DELTAMOD_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={am === e.am && fm === e.fm && fs === e.fs && step === e.step}
                  onPress={() => {
                    setAm(e.am);
                    setFm(e.fm);
                    setFs(e.fs);
                    setStep(e.step);
                  }}
                  testID={`dm-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Amplitude Am (V)', am, setAm, 'dm-am')}
              {field('Frequency fm (Hz)', fm, setFm, 'dm-fm')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Sampling fs (kHz)', fs, setFs, 'dm-fs')}
              {field('Step Δ (V)', step, setStep, 'dm-step')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="dm-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One message period</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A sine of amplitude ${showDeltaMod(r.input.am)} V and the staircase rebuilt from ${r.samples.length} bits. ${r.overload ? 'The staircase cannot climb fast enough and falls behind on the steep parts.' : 'The staircase follows the sine within one step.'} Largest gap ${showDeltaMod(r.maxError)} V.`}
            >
              <Wave r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="- -" label="Message sine" />
              <LegendItem color={c.accent} mark="—" label="Staircase from the bits" />
              <LegendItem color={c.accent} mark="■" label="Bit 1 (step up)" />
            </Row>
            <T variant="small" testID="dm-bits">
              {`First bits: ${r.bits}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'No slope overload when Δ·fs ≥ 2π·fm·Am: the staircase must climb at least as fast as the steepest part of the sine.'}</T>
            <T variant="small">{'A bigger step cures slope overload but raises granular noise (power Δ²/3) where the signal is flat; a higher fs helps both, and every doubling of fs gains about 9 dB of SNR.'}</T>
            <T variant="caption" tone="faint">
              {'Linear delta modulation of a single sine, starting from a staircase at 0. Real coders use adaptive step sizes (ADM) and other signals; the SNR formula assumes the amplitude at the overload limit and an ideal filter of bandwidth W = fm.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="deltamod" />
      </Stack>
    </Screen>
  );
}
