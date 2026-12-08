import { useState } from 'react';
import { View } from 'react-native';
import { parseSecond, showEng, solveSecond, stepResponse, type SecondMode, type SecondResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

interface Fields {
  a: string;
  b: string;
  c: string;
  zeta: string;
  wn: string;
  gain: string;
}
const BLANK: Fields = { a: '6', b: '25', c: '25', zeta: '0.5', wn: '4', gain: '1' };
const EXAMPLES: { label: string; mode: SecondMode; f: Fields }[] = [
  { label: '25 / (s² + 6s + 25)', mode: 'coeff', f: { ...BLANK } },
  { label: 'ζ = 0.5, ωn = 4', mode: 'zeta', f: { ...BLANK } },
  { label: 'Critically damped', mode: 'coeff', f: { ...BLANK, a: '10', b: '25', c: '50' } },
  { label: 'Overdamped', mode: 'coeff', f: { ...BLANK, a: '11', b: '10', c: '10' } },
  { label: 'Undamped', mode: 'zeta', f: { ...BLANK, zeta: '0', wn: '2', gain: '3' } },
];
const sameFields = (x: Fields, y: Fields) => (Object.keys(x) as (keyof Fields)[]).every((k) => x[k] === y[k]);

interface Shown {
  key: string;
  r: SecondResult;
}
const solve = (mode: SecondMode, f: Fields): { shown?: Shown; error?: string } => {
  const p = parseSecond(mode, f);
  if (!p.input) return { error: p.error };
  return { shown: { key: `${mode}|${p.input.zeta}|${p.input.wn}|${p.input.gain}`, r: solveSecond(p.input) } };
};
/** Ten sample times covering the interesting part of the response. */
const sampleTimes = (r: SecondResult): number[] => {
  const settle = r.lines.find((l) => l.id === 'ts2')?.value;
  const end = settle ?? (4 * Math.PI) / r.input.wn;
  return Array.from({ length: 11 }, (_, i) => (end * 1.25 * i) / 10);
};

export default function SecondOrderLab() {
  const [mode, setMode] = useState<SecondMode>(EXAMPLES[0]!.mode);
  const [f, setF] = useState<Fields>(EXAMPLES[0]!.f);
  const now = solve(mode, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0]!.mode, EXAMPLES[0]!.f).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const field = (key: keyof Fields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 140 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="numbers-and-punctuation" autoCorrect={false} testID={`second-${key}`} />
    </View>
  );

  return (
    <Screen title="Second-order response" subtitle="Damping ratio, natural frequency and the step-response specifications of K·ωn² / (s² + 2ζωn·s + ωn²)." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && sameFields(f, e.f)}
                  onPress={() => {
                    setMode(e.mode);
                    setF(e.f);
                  }}
                  testID={`second-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="From the transfer function" selected={mode === 'coeff'} onPress={() => setMode('coeff')} testID="second-mode-coeff" />
              <Chip label="From ζ and ωn" selected={mode === 'zeta'} onPress={() => setMode('zeta')} testID="second-mode-zeta" />
            </Row>
            {mode === 'coeff' ? (
              <>
                <T variant="small">{'G(s) = c / (s² + a·s + b)'}</T>
                <Row wrap gap={space.sm}>
                  {field('c', 'Numerator c')}
                  {field('a', 'Coefficient of s, a')}
                  {field('b', 'Constant term, b')}
                </Row>
              </>
            ) : (
              <Row wrap gap={space.sm}>
                {field('zeta', 'Damping ratio ζ')}
                {field('wn', 'Natural frequency ωn (rad/s)')}
                {field('gain', 'Gain K (optional)')}
              </Row>
            )}
            {now.error ? (
              <T variant="small" tone="danger" testID="second-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'If the s² term has a coefficient other than 1, divide the whole transfer function by it first. For a unity-feedback loop, use the closed-loop transfer function.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="second-answer" accessibilityLiveRegion="polite">
              {r.kindText}
            </T>
            <T variant="small" testID="second-params">
              ζ = {showEng(r.input.zeta)}, ωn = {showEng(r.input.wn)} rad/s
            </T>
            {r.input.from.map((l, i) => (
              <T key={i} variant="small" tone="muted" testID={`second-from-${i}`}>
                {l}
              </T>
            ))}
            <T variant="small" testID="second-poles">
              {r.polesText}
            </T>
            <T variant="small" testID="second-final">
              {r.finalText}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Specifications</T>
            <MonoTable header={['Quantity', 'Value']} rows={r.lines.map((l) => [l.name, l.text])} label="Each time-domain specification and its value" testID="second-table" />
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`second-line-${l.id}`}>
                {l.name} = {l.formula} = {l.text}
              </T>
            ))}
            <T variant="small" tone="muted" testID="second-note">
              {r.note}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The response at a few times</T>
            <MonoTable
              header={['t (s)', 'y(t)']}
              rows={sampleTimes(r).map((t) => [showEng(Number(t.toPrecision(4))), showEng(Number(stepResponse(r.input, t).toPrecision(4)))])}
              label="The output of the system for a unit step input at eleven times"
              testID="second-samples"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'ζ decides the shape: below 1 the response overshoots and rings, at 1 it is the fastest without overshoot, above 1 it is sluggish. ωn sets the speed.'}</T>
            <T variant="small">{'Overshoot depends only on ζ: about 16% at ζ = 0.5 and under 5% at ζ = 0.7. Peak time is π/ωd and the 2% settling time is about 4/(ζωn).'}</T>
            <T variant="caption" tone="faint">
              {'These formulas are for the standard second-order system with no zeros. A zero in the numerator or a third pole changes the overshoot and the times. Some books define rise time as 10% to 90%, which gives a smaller number than the 0 to 100% value here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="second" />
      </Stack>
    </Screen>
  );
}
