import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { FIR_WINDOWS, parseFirwin, showFir, solveFirwin, type FirType, type FirWindow, type FirwinResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  n: string;
  fs: string;
  fc: string;
  type: FirType;
  window: FirWindow;
}

const EXAMPLES: Example[] = [
  { label: 'Audio low-pass, Hamming', n: '21', fs: '8000', fc: '1000', type: 'lowpass', window: 'hamming' },
  { label: 'Rectangular, 51 taps', n: '51', fs: '8000', fc: '1000', type: 'lowpass', window: 'rect' },
  { label: 'High-pass, Blackman', n: '31', fs: '1000', fc: '200', type: 'highpass', window: 'blackman' },
];

const WINDOWS: FirWindow[] = ['rect', 'hann', 'hamming', 'blackman'];
const FLOOR = -100;

/** Magnitude response in dB from 0 to fs/2, with the cut-off and the measured bands. */
function Response({ r, width }: { r: FirwinResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 440));
  const h = 190;
  const left = 40;
  const top = 10;
  const base = 160;
  const half = r.input.fs / 2;
  const X = (f: number) => left + (f / half) * (w - left - 10);
  const Y = (db: number) => top + ((5 - Math.max(FLOOR, Math.min(5, db))) / (5 - FLOOR)) * (base - top);
  const pts = r.response.map((p) => `${X(p.f).toFixed(1)},${Y(p.db).toFixed(1)}`).join(' ');
  const low = r.input.type === 'lowpass';
  const passA = low ? 0 : Math.min(half, r.passEdge);
  const passB = low ? Math.max(0, r.passEdge) : half;
  const stopA = low ? Math.min(half, r.stopEdge) : 0;
  const stopB = low ? half : Math.max(0, r.stopEdge);
  return (
    <Svg width={w} height={h}>
      <G>
        {passB > passA ? <Rect x={X(passA)} y={top} width={X(passB) - X(passA)} height={base - top} fill={c.success} fillOpacity={0.12} /> : null}
        {stopB > stopA ? <Rect x={X(stopA)} y={top} width={X(stopB) - X(stopA)} height={base - top} fill={c.danger} fillOpacity={0.1} /> : null}
        {[0, -20, -40, -60, -80, -100].map((db) => (
          <G key={db}>
            <Line x1={left} y1={Y(db)} x2={w - 10} y2={Y(db)} stroke={c.border} strokeWidth={1} />
            <SvgText x={left - 4} y={Y(db) + 4} fontSize={10} fill={c.text} textAnchor="end">
              {db === 0 ? '0' : `−${-db}`}
            </SvgText>
          </G>
        ))}
        <Line x1={X(r.input.fc)} y1={top} x2={X(r.input.fc)} y2={base} stroke={c.secondary} strokeWidth={2} strokeDasharray="5 4" />
        <Polyline points={pts} stroke={c.accent} strokeWidth={2.5} fill="none" />
        {[0, 0.5, 1].map((k) => (
          <SvgText key={k} x={X(half * k)} y={base + 16} fontSize={10} fill={c.text} textAnchor={k === 0 ? 'start' : k === 1 ? 'end' : 'middle'}>
            {`${showFir(half * k)} Hz`}
          </SvgText>
        ))}
        <SvgText x={left} y={base + 30} fontSize={10} fill={c.text}>
          dB
        </SvgText>
      </G>
    </Svg>
  );
}

/** Stem plot of the windowed coefficients h[n]. */
function Stems({ r, width }: { r: FirwinResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 440));
  const h = 130;
  const mid = 70;
  const max = Math.max(...r.taps.map((t) => Math.abs(t.h)), 1e-9);
  const X = (k: number) => 16 + ((k + 0.5) / r.taps.length) * (w - 32);
  const Y = (v: number) => mid - (v / max) * 56;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={10} y1={mid} x2={w - 10} y2={mid} stroke={c.text} strokeWidth={1} />
        {r.taps.map((t) => (
          <G key={t.n}>
            <Line x1={X(t.n)} y1={mid} x2={X(t.n)} y2={Y(t.h)} stroke={t.n === r.alpha ? c.secondary : c.accent} strokeWidth={2} />
            <Circle cx={X(t.n)} cy={Y(t.h)} r={3} fill={t.n === r.alpha ? c.secondary : c.accent} />
          </G>
        ))}
        <SvgText x={X(r.alpha)} y={h - 4} fontSize={10} fill={c.text} textAnchor="middle">
          {`n = α = ${r.alpha}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function FirwinLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [fs, setFs] = useState(e0.fs);
  const [fc, setFc] = useState(e0.fc);
  const [type, setType] = useState<FirType>(e0.type);
  const [win, setWin] = useState<FirWindow>(e0.window);
  const [width, setWidth] = useState(320);
  const parsed = parseFirwin(n, fs, fc, type, win);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FirwinResult>(() => solveFirwin(parseFirwin(e0.n, e0.fs, e0.fc, e0.type, e0.window).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFirwin(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 96 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="FIR filter design by windowing" subtitle="Linear-phase low-pass and high-pass FIR filters: the ideal sinc response, the window, every coefficient and the magnitude response." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && fs === e.fs && fc === e.fc && type === e.type && win === e.window}
                  onPress={() => {
                    setN(e.n);
                    setFs(e.fs);
                    setFc(e.fc);
                    setType(e.type);
                    setWin(e.window);
                  }}
                  testID={`fw-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Taps N (odd)', n, setN, 'fw-n')}
              {field('Sampling fs (Hz)', fs, setFs, 'fw-fs')}
              {field('Cut-off fc (Hz)', fc, setFc, 'fw-fc')}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Low-pass" selected={type === 'lowpass'} onPress={() => setType('lowpass')} testID="fw-lowpass" />
              <Chip label="High-pass" selected={type === 'highpass'} onPress={() => setType('highpass')} testID="fw-highpass" />
            </Row>
            <Row wrap gap={space.xs}>
              {WINDOWS.map((wn) => (
                <Chip key={wn} label={FIR_WINDOWS[wn].name} selected={win === wn} onPress={() => setWin(wn)} testID={`fw-${wn}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="fw-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Magnitude response</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Magnitude response from 0 to ${showFir(r.input.fs / 2)} hertz. ${r.answer}`}
            >
              <Response r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="|H| in dB" />
              <LegendItem color={c.secondary} mark="╎" label="Cut-off fc" />
              <LegendItem color={c.success} mark="▮" label="Passband" />
              <LegendItem color={c.danger} mark="▮" label="Stopband" />
            </Row>
            <T variant="h3">Coefficients h[n]</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Stem plot of ${r.taps.length} coefficients, symmetric about n = ${r.alpha}.`}>
              <Stems r={r} width={width} />
            </View>
            <MonoTable
              label="Ideal response, window and coefficient for every n"
              header={['n', 'h_d[n]', 'w[n]', 'h[n]']}
              rows={r.taps.map((t) => [String(t.n), showFir(t.ideal), showFir(t.w), showFir(t.h)])}
              testID="fw-taps"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Delay the ideal sinc response by α = (N − 1)/2 and cut it to N samples with a window. Symmetric taps give linear phase: every frequency is delayed by α samples.'}</T>
            <T variant="small">{'The window sets the trade-off: rectangular has the narrowest transition band but only about 21 dB of stopband attenuation; Hann, Hamming and Blackman give more attenuation with a wider transition. More taps narrow the transition but do not improve the attenuation much.'}</T>
            <T variant="caption" tone="faint">
              {'Odd N (type I filters) only. Transition widths are the usual main-lobe estimates (4π/N, 8π/N, 12π/N), and ripple and attenuation are measured outside that band on a 4000-point grid. Kaiser windows, band-pass filters and the frequency-sampling method are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="firwin" />
      </Stack>
    </Screen>
  );
}
