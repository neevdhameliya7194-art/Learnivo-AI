import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { DESCFN_PERIODS, dfElement, dfPlant, parseDf, showDf, solveDf, type DfKind, type DescFnResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Setup {
  kind: DfKind;
  m: string;
  d: string;
  k: string;
  t1: string;
  t2: string;
  start: string;
}
const EXAMPLES: (Setup & { label: string })[] = [
  { label: 'On–off relay', kind: 'relay', m: '1', d: '1', k: '10', t1: '1', t2: '0.5', start: '1' },
  { label: 'Dead zone, big start', kind: 'dead', m: '2', d: '1', k: '3', t1: '1', t2: '0.5', start: '3' },
  { label: 'Dead zone, small start', kind: 'dead', m: '2', d: '1', k: '3', t1: '1', t2: '0.5', start: '1.05' },
  { label: 'Saturated amplifier', kind: 'sat', m: '1', d: '1', k: '6', t1: '1', t2: '0.5', start: '0.5' },
];
const KINDS: { id: DfKind; name: string }[] = [
  { id: 'relay', name: 'Relay' },
  { id: 'dead', name: 'Relay with dead zone' },
  { id: 'sat', name: 'Saturation' },
];
const KEYS = ['kind', 'm', 'd', 'k', 't1', 't2', 'start'] as const;

/** Output of the element against its input. */
function Element({ r }: { r: DescFnResult }) {
  const { c } = useTheme();
  const { kind, m, d } = r.input;
  const span = kind === 'relay' ? 1 : d * 2.5;
  const x = (v: number) => 80 + (v / span) * 66;
  const y = (v: number) => 50 - (v / m) * 32;
  const e = 1e-9;
  const pts = kind === 'relay' ? [-span, -e, e, span] : kind === 'dead' ? [-span, -d - e, -d + e, d - e, d + e, span] : [-span, -d, d, span];
  return (
    <Svg width={160} height={100}>
      <Line x1={8} y1={50} x2={152} y2={50} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={80} y1={6} x2={80} y2={94} stroke={c.textMuted} strokeWidth={1} />
      <Polyline points={pts.map((v) => `${x(v)},${y(dfElement(kind, m, d, v))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
      <SvgText x={74} y={18} fontSize={12} textAnchor="end" fill={c.text}>
        M
      </SvgText>
      {kind !== 'relay' ? (
        <SvgText x={x(d)} y={66} fontSize={12} textAnchor="middle" fill={c.text}>
          d
        </SvgText>
      ) : null}
    </Svg>
  );
}

function Nyquist({ r, width }: { r: DescFnResult; width: number }) {
  const { c } = useTheme();
  const { kind, m, d } = r.input;
  const h = 230;
  // The locus −1/N starts here and runs along the negative real axis; for the dead zone it turns round here.
  const turn = kind === 'relay' ? 0 : kind === 'dead' ? (Math.PI * d) / (2 * m) : d / m;
  const span = Math.max(2 * r.gain, Math.min(turn * 1.3, 6 * r.gain));
  const scale = (width - 20) / (span * 1.3);
  const x = (v: number) => 10 + (v + span) * scale;
  const y = (v: number) => h / 2 - v * scale;
  const curve = Array.from({ length: 200 }, (_, i) => dfPlant(r.input, r.w * 10 ** (-1.5 + i / 60))).filter((p) => p.re > -span && Math.abs(y(p.im) - h / 2) < h / 2 - 4);
  return (
    <Svg width={width} height={h}>
      <Line x1={10} y1={h / 2} x2={width - 10} y2={h / 2} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={x(0)} y1={6} x2={x(0)} y2={h - 6} stroke={c.textMuted} strokeWidth={1} />
      {turn < span ? <Line x1={10} y1={h / 2} x2={x(-turn)} y2={h / 2} stroke={c.warning} strokeWidth={5} /> : null}
      <Polyline points={curve.map((p) => `${x(p.re)},${y(p.im)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.5} />
      <Circle cx={x(-r.gain)} cy={h / 2} r={6} fill={r.cycles.length ? c.accent : c.card} stroke={c.text} strokeWidth={1.5} />
      <SvgText x={x(-r.gain)} y={h / 2 + 24} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {showDf(-r.gain, 3)}
      </SvgText>
      <SvgText x={x(0) + 5} y={h / 2 + 16} fontSize={12} fill={c.text}>
        0
      </SvgText>
    </Svg>
  );
}

function Wave({ r, width }: { r: DescFnResult; width: number }) {
  const { c } = useTheme();
  const h = 180;
  const end = r.wave.at(-1)!.t;
  const top = Math.max(...r.wave.map((p) => Math.abs(p.y)), ...r.cycles.map((k) => k.x)) * 1.08;
  const x = (t: number) => 44 + (t / end) * (width - 54);
  const y = (v: number) => (h - 20) / 2 - (v / top) * ((h - 28) / 2);
  return (
    <Svg width={width} height={h}>
      <Line x1={44} y1={y(0)} x2={width - 10} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      {r.cycles.map((k) => (
        <G key={k.x}>
          {[k.x, -k.x].map((v) => (
            <Line key={v} x1={44} y1={y(v)} x2={width - 10} y2={y(v)} stroke={k.stable ? c.accent : c.warning} strokeWidth={2} strokeDasharray={k.stable ? '6,4' : '2,4'} />
          ))}
          <SvgText x={40} y={y(k.x) + 4} fontSize={12} textAnchor="end" fill={c.text}>
            {showDf(k.x, 3)}
          </SvgText>
        </G>
      ))}
      <Polyline points={r.wave.map((p) => `${x(p.t)},${y(p.y)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
      <SvgText x={44} y={h - 4} fontSize={12} fill={c.text}>
        0 s
      </SvgText>
      <SvgText x={width - 10} y={h - 4} fontSize={12} textAnchor="end" fill={c.text}>
        {`${showDf(end, 3)} s`}
      </SvgText>
    </Svg>
  );
}

export default function DescribingFunctionLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Setup>(EXAMPLES[0]!);
  const [width, setWidth] = useState(320);
  const parsed = parseDf(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<DescFnResult>(() => solveDf(parseDf(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveDf(parsed.values));
  const steady = r.cycles.find((k) => k.stable);
  const { kind } = r.input;
  const field = (key: Exclude<keyof Setup, 'kind'>, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={t[key]} onChangeText={(v) => setT({ ...t, [key]: v })} testID={`df-${key}`} />
    </View>
  );
  const sim =
    steady && r.simW && r.simX > steady.x * 0.5
      ? `In the simulation it swings with amplitude ${showDf(r.simX, 3)} at ${showDf(r.simW, 3)} rad/s after ${DESCFN_PERIODS} periods.`
      : r.rest !== null
        ? `In the simulation the swing dies out and the output rests at ${showDf(Math.abs(r.rest) < 0.002 * Math.abs(r.input.start) ? 0 : r.rest, 3)}${kind === 'dead' ? ', inside the dead zone' : ''}.`
        : `In the simulation the largest swing left after ${DESCFN_PERIODS} periods is ${showDf(r.simX, 3)}.`;

  return (
    <Screen title="Describing function" subtitle="Why a loop with a relay hunts round its target, and how far." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={KEYS.every((k) => t[k] === e[k])} onPress={() => setT(e)} testID={`df-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Nonlinear element</T>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.id} label={k.name} selected={t.kind === k.id} onPress={() => setT({ ...t, kind: k.id })} testID={`df-${k.id}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('m', 'Level M')}
              {t.kind === 'relay' ? null : field('d', t.kind === 'dead' ? 'Dead zone ±d' : 'Linear to ±d')}
              {field('start', 'Start value')}
            </Row>
            <T variant="smallStrong">Plant G(s) = K ÷ (s(1 + T₁s)(1 + T₂s))</T>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('k', 'K')}
              {field('t1', 'T₁ (s)')}
              {field('t2', 'T₂ (s)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="df-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="df-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="df-sim">
              {sim}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Output of the loop over ${DESCFN_PERIODS} periods. ${sim}`}>
              <Wave r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="simulated output" />
              {steady ? <LegendItem color={c.accent} mark="- -" label="predicted amplitude" /> : null}
              {r.cycles.length > 1 ? <LegendItem color={c.warning} mark="···" label="border: smaller dies out" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the curves cross</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Nyquist curve of the plant. It crosses the negative real axis at ${showDf(-r.gain)}. ${r.cycles.length ? 'That point lies on the line −1/N.' : 'That point is not on the line −1/N.'}`}>
              <Nyquist r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="G(jω)" />
              <LegendItem color={c.warning} mark="—" label="−1/N(X)" />
            </Row>
            <MonoTable
              label="Limit cycles"
              header={['amplitude X', 'ω (rad/s)', 'stable']}
              rows={r.cycles.length ? r.cycles.map((k) => [showDf(k.x), showDf(r.w), k.stable ? 'yes' : 'no']) : [['none', '—', '—']]}
              testID="df-table"
            />
            <View accessible accessibilityRole="image" accessibilityLabel={`Characteristic of the element: ${KINDS.find((k) => k.id === kind)!.name}.`}>
              <Element r={r} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'limit cycle: G(jω) = −1/N(X)\n\nrelay: N = 4M/(πX)\ndead zone, X > d:\n  N = 4M/(πX)·√(1 − (d/X)²)\nsaturation, X > d, s = d/X:\n  N = (2M/πd)(asin s + s√(1 − s²))'}
            </T>
            <T variant="small">N(X) is the gain for the fundamental wave only. It falls when the swing grows, unlike the gain of a linear part.</T>
            <T variant="small">{'At this plant the crossing is at ω = 1/√(T₁T₂), and there |G| = K·T₁T₂/(T₁ + T₂).'}</T>
            <T variant="small">A cycle is stable if a slightly larger swing lowers N so far that it shrinks again.</T>
            <T variant="caption" tone="faint">
              An approximation: it takes the input of the element as a pure sine, which is good because this plant damps the harmonics. Compare it with the simulation. Elements with hysteresis or backlash also shift the phase and are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="descfn" />
      </Stack>
    </Screen>
  );
}
