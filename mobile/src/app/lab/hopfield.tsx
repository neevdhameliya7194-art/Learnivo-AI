import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { fmtHopfield, parseHopfield, solveHopfield, type HopfieldResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { patterns: string; probe: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Recall from one wrong bit', f: { patterns: '11110000\n10101010', probe: '11100000' } },
  { label: 'A spurious memory', f: { patterns: '101001010\n011100111\n010101001', probe: '111101101' } },
  { label: 'The complement is stored too', f: { patterns: '11110000\n10101010', probe: '01011101' } },
  { label: 'Too many patterns', f: { patterns: '00010001\n11000101\n11000111\n01000101', probe: '11000000' } },
];

const f4 = fmtHopfield;

/** Rows of neuron cells: the stored patterns, the start, the state at this step and the final state. */
function StateRows({ r, current, active, width }: { r: HopfieldResult; current: string; active: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const left = 78;
  const cell = Math.min(22, (w - left - 40) / r.n);
  const rowH = cell + 10;
  const rows = [
    ...r.input.patterns.map((p, k) => ({ label: `pattern ${k + 1}`, bits: p, kind: 'pattern' as const })),
    { label: 'start', bits: r.input.probe, kind: 'probe' as const },
    { label: 'this step', bits: current, kind: 'now' as const },
    { label: 'final', bits: r.final, kind: 'final' as const },
  ];
  const h = rows.length * rowH + 22;
  const x0 = left;
  return (
    <Svg width={w} height={h}>
      {Array.from({ length: r.n }, (_, i) => (
        <SvgText key={`n${i}`} x={x0 + i * cell + cell / 2} y={11} fontSize={9} textAnchor="middle" fill={c.text}>
          {String(i + 1)}
        </SvgText>
      ))}
      {rows.map((row, k) => {
        const y = 16 + k * rowH;
        const tint = row.kind === 'pattern' ? c.secondary : row.kind === 'final' ? c.accent : c.warning;
        return (
          <G key={row.label}>
            <SvgText x={left - 6} y={y + cell / 2 + 4} fontSize={10} textAnchor="end" fill={c.text} fontWeight={row.kind === 'now' ? 'bold' : 'normal'}>
              {row.label}
            </SvgText>
            {[...row.bits].map((b, i) => (
              <G key={i}>
                <Rect
                  x={x0 + i * cell + 1}
                  y={y}
                  width={cell - 2}
                  height={cell}
                  rx={3}
                  fill={b === '1' ? tint : c.card}
                  fillOpacity={b === '1' ? 0.45 : 1}
                  stroke={row.kind === 'now' && i === active ? c.danger : tint}
                  strokeWidth={row.kind === 'now' && i === active ? 2.5 : 1}
                />
                <SvgText x={x0 + i * cell + cell / 2} y={y + cell / 2 + 4} fontSize={10} textAnchor="middle" fill={c.text}>
                  {b === '1' ? '+' : '−'}
                </SvgText>
              </G>
            ))}
            {row.kind === 'pattern' ? (
              <SvgText x={x0 + r.n * cell + 6} y={y + cell / 2 + 4} fontSize={9} fill={c.text}>
                {`d = ${r.finalDistances[k]}`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

/** Energy after every neuron visit. */
function EnergyLine({ r, at, width }: { r: HopfieldResult; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 150;
  const left = 40;
  const right = w - 10;
  const top = 12;
  const bottom = h - 26;
  const es = [r.startEnergy, ...r.visits.map((v) => v.energy)];
  const lo = Math.min(...es);
  const hi = Math.max(...es);
  const span = hi - lo || 1;
  const X = (k: number) => left + (k / Math.max(1, es.length - 1)) * (right - left);
  const Y = (e: number) => top + ((hi - e) / span) * (bottom - top);
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={left - 4} y={top + 4} fontSize={9} textAnchor="end" fill={c.text}>
        {f4(hi)}
      </SvgText>
      <SvgText x={left - 4} y={bottom} fontSize={9} textAnchor="end" fill={c.text}>
        {f4(lo)}
      </SvgText>
      <Polyline points={es.map((e, k) => `${X(k)},${Y(e)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
      <Circle cx={X(at + 1)} cy={Y(es[at + 1]!)} r={4.5} fill={c.danger} />
      <SvgText x={(left + right) / 2} y={h - 8} fontSize={10} textAnchor="middle" fill={c.text}>
        neuron visits in order (energy on the vertical axis)
      </SvgText>
    </Svg>
  );
}

export default function HopfieldLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseHopfield(f.patterns, f.probe);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HopfieldResult>(() => solveHopfield(parseHopfield(e0.f.patterns, e0.f.probe).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHopfield(parsed.values));
  const r = last;
  const s = useStepper(r.visits.length, JSON.stringify(r.input));
  const visit = r.visits[s.index]!;

  return (
    <Screen title="Hopfield network" subtitle="An associative memory: store patterns with the Hebb rule, start from a noisy pattern and update one neuron at a time until the energy stops falling." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`hf-example-${k}`} />
              ))}
            </Row>
            <Input label="Patterns to store: one per line, as 0s and 1s" value={f.patterns} onChangeText={(v) => setF({ ...f, patterns: v })} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 96 }} testID="hf-patterns" />
            <Input label="Starting state (a noisy pattern)" value={f.probe} onChangeText={(v) => setF({ ...f, probe: v })} autoCapitalize="none" autoCorrect={false} testID="hf-probe" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hf-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One neuron at a time</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Stored patterns ${r.input.patterns.join(', ')}. Start ${r.input.probe}, state after this step ${visit.state}, final ${r.final}.`}
              style={{ alignItems: 'center' }}
            >
              <StateRows r={r} current={visit.state} active={visit.neuron - 1} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="stored pattern (+ is bit 1)" />
              <LegendItem color={c.warning} mark="■" label="start and current state" />
              <LegendItem color={c.accent} mark="■" label="final state" />
              <LegendItem color={c.danger} mark="□" label="neuron being updated" />
            </Row>
            <T variant="caption" tone="muted">d is the number of bits where the final state differs from each pattern.</T>
            <StepControls s={s} note={visit.note} />
            <View accessible accessibilityRole="image" accessibilityLabel={`Energy falls from ${f4(r.startEnergy)} to ${f4(r.finalEnergy)} and never rises.`} style={{ alignItems: 'center' }}>
              <EnergyLine r={r} at={s.index} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Flips and weights</T>
            <MonoTable
              label="Neurons that flipped"
              header={['sweep', 'neuron', 'net', 'state after', 'E']}
              rows={r.flips.length ? r.flips.map((x) => [String(x.sweep), String(x.neuron), f4(x.net), x.state, f4(x.energy)]) : [['—', '—', '—', r.final, f4(r.finalEnergy)]]}
              testID="hf-flips"
            />
            {r.n <= 10 ? (
              <MonoTable label="Weight matrix" header={['', ...Array.from({ length: r.n }, (_, j) => String(j + 1))]} rows={r.weights.map((row, i) => [String(i + 1), ...row.map((v) => f4(v))])} testID="hf-weights" />
            ) : (
              <T variant="small" tone="muted">The weight matrix is shown for networks of up to 10 neurons.</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Hebb rule: w(i,j) = Σ x(i)·x(j) over the stored patterns (bits as ±1), w(i,i) = 0. The weights are symmetric, so the energy E = −½ Σ Σ w(i,j)·s(i)·s(j) can only fall when one neuron updates.'}</T>
            <T variant="small">{'Each stored pattern is meant to be a valley of the energy, so a nearby noisy start rolls down to it. The inverse of every pattern is a valley too, and mixtures of patterns can make spurious valleys.'}</T>
            <T variant="small">{'For random patterns a network of n neurons reliably holds only about 0.138n of them; with more, the stored patterns stop being stable.'}</T>
            <T variant="caption" tone="faint">{'Asynchronous updates in the fixed order 1, 2, …, n with no thresholds; a neuron whose net input is 0 keeps its state. Other update orders, synchronous updates or thresholds can end in a different state.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="hopfield" />
      </Stack>
    </Screen>
  );
}
