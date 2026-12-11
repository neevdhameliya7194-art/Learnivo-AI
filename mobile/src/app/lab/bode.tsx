import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { bodeAsymDb, bodeExactDb, bodePhase, parseBode, showBode, solveBode, type BodeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'K/s(1+s/2)(1+s/10)', k: '10', n: '1', zeros: '', poles: '2, 10' },
  { label: 'Lead zero at 2', k: '100', n: '1', zeros: '2', poles: '10, 50' },
  { label: 'Type 2 with a zero', k: '20', n: '2', zeros: '1', poles: '20' },
  { label: 'Triple pole', k: '5', n: '0', zeros: '', poles: '1, 1, 1' },
];

/** Decades shown: one below the lowest and one above the highest frequency of interest. */
function decades(r: BodeResult): [number, number] {
  const ws = [...r.input.zeros, ...r.input.poles, r.wgc, r.wpc].filter((w): w is number => w !== null && w > 0);
  if (ws.length === 0) ws.push(1);
  const lo = Math.floor(Math.log10(Math.min(...ws))) - 1;
  const hi = Math.min(Math.ceil(Math.log10(Math.max(...ws))) + 1, lo + 6);
  return [lo, Math.max(hi, lo + 2)];
}

function Plot({ r, width, phase }: { r: BodeResult; width: number; phase: boolean }) {
  const { c } = useTheme();
  const [lo, hi] = decades(r);
  const left = 40;
  const right = width - 10;
  const top = 10;
  const h = 170;
  const bottom = h - 24;
  const N = 160;
  const ws = Array.from({ length: N + 1 }, (_, i) => 10 ** (lo + ((hi - lo) * i) / N));
  const exact = ws.map((w) => (phase ? bodePhase(r.input, w) : bodeExactDb(r.input, w)));
  const asym = phase ? [] : ws.map((w) => bodeAsymDb(r.input, w));
  const all = [...exact, ...asym, 0];
  const step = phase ? 45 : 20;
  let ymax = Math.ceil(Math.max(...all) / step) * step;
  let ymin = Math.floor(Math.min(...all) / step) * step;
  if (phase) {
    ymin = Math.min(ymin, -180);
  } else ymin = Math.max(ymin, ymax - 160);
  if (ymax === ymin) ymax = ymin + step;
  const X = (w: number) => left + ((Math.log10(w) - lo) / (hi - lo)) * (right - left);
  const Y = (v: number) => top + ((ymax - Math.max(ymin, Math.min(ymax, v))) / (ymax - ymin)) * (bottom - top);
  const pts = (vals: number[]) => vals.map((v, i) => `${X(ws[i]!).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const grid: number[] = [];
  for (let v = ymin; v <= ymax + 1e-9; v += step) grid.push(v);
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const ref = phase ? -180 : 0;
  const mark = phase ? r.wpc : r.wgc;
  return (
    <Svg width={width} height={h}>
      {grid.map((v) => (
        <G key={`g${v}`}>
          <Line x1={left} x2={right} y1={Y(v)} y2={Y(v)} stroke={c.border} strokeWidth={v === ref ? 1.6 : 0.6} />
          <SvgText x={left - 4} y={Y(v) + 3} fontSize={9} textAnchor="end" fill={c.text}>
            {showBode(v)}
          </SvgText>
        </G>
      ))}
      {ticks.map((d) => (
        <G key={`t${d}`}>
          <Line x1={X(10 ** d)} x2={X(10 ** d)} y1={top} y2={bottom} stroke={c.border} strokeWidth={0.6} />
          <SvgText x={X(10 ** d)} y={bottom + 12} fontSize={9} textAnchor="middle" fill={c.text}>
            {showBode(10 ** d)}
          </SvgText>
        </G>
      ))}
      {r.corners.map((k) => (
        <Line key={`c${k.w}${k.kind}`} x1={X(k.w)} x2={X(k.w)} y1={top} y2={bottom} stroke={k.kind === 'zero' ? c.secondary : c.danger} strokeWidth={1} strokeDasharray="3 3" />
      ))}
      {phase ? null : <Polyline points={pts(asym)} fill="none" stroke={c.accent} strokeWidth={2.5} />}
      <Polyline points={pts(exact)} fill="none" stroke={phase ? c.accent : c.text} strokeWidth={phase ? 2.5 : 1.5} strokeDasharray={phase ? undefined : '5 3'} />
      {mark !== null && mark >= 10 ** lo && mark <= 10 ** hi ? <Circle cx={X(mark)} cy={Y(ref)} r={4.5} fill={c.warning} stroke={c.text} strokeWidth={1} /> : null}
      <SvgText x={right} y={h - 2} fontSize={9} textAnchor="end" fill={c.text}>
        {'ω, rad/s (log scale)'}
      </SvgText>
      <SvgText x={2} y={h - 2} fontSize={9} fill={c.text}>
        {phase ? 'degrees' : 'dB'}
      </SvgText>
    </Svg>
  );
}

export default function BodeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [k, setK] = useState(e0.k);
  const [n, setN] = useState(e0.n);
  const [zeros, setZeros] = useState(e0.zeros);
  const [poles, setPoles] = useState(e0.poles);
  const [width, setWidth] = useState(320);
  const parsed = parseBode(k, n, zeros, poles);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BodeResult>(() => solveBode(parseBode(e0.k, e0.n, e0.zeros, e0.poles).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBode(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string, pad: boolean) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType={pad ? 'decimal-pad' : 'default'} autoCorrect={false} testID={id} />
    </View>
  );

  return (
    <Screen title="Bode plot" subtitle="Straight-line and exact magnitude, phase, gain and phase crossover, and the gain and phase margins." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={k === e.k && n === e.n && zeros === e.zeros && poles === e.poles}
                  onPress={() => {
                    setK(e.k);
                    setN(e.n);
                    setZeros(e.zeros);
                    setPoles(e.poles);
                  }}
                  testID={`bd-example-${i}`}
                />
              ))}
            </Row>
            <T variant="small">{'G(s) = K (1 + s/z₁)… ÷ [sⁿ (1 + s/p₁)…], with corner frequencies in rad/s.'}</T>
            <Row wrap gap={space.sm}>
              {field('Gain K', k, setK, 'bd-k', true)}
              {field('Poles at the origin, n', n, setN, 'bd-n', true)}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Zero corners z (rad/s)', zeros, setZeros, 'bd-zeros', false)}
              {field('Pole corners p (rad/s)', poles, setPoles, 'bd-poles', false)}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bd-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Magnitude</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Magnitude plot. Starts at a slope of ${showBode(r.startSlope)} dB per decade and ends at ${showBode(r.endSlope)} dB per decade. ${r.wgc === null ? 'No gain crossover.' : `Crosses 0 dB at ${showBode(r.wgc)} radians per second.`}`}
            >
              <Plot r={r} width={width} phase={false} />
            </View>
            <T variant="h3">Phase</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Phase plot. ${r.wpc === null ? 'The phase does not fall through −180 degrees.' : `Phase reaches −180 degrees at ${showBode(r.wpc)} radians per second.`}`}>
              <Plot r={r} width={width} phase />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Straight-line magnitude / phase" />
              <LegendItem color={c.text} mark="┄" label="Exact magnitude" />
              <LegendItem color={c.danger} mark="┆" label="Pole corner" />
              <LegendItem color={c.secondary} mark="┆" label="Zero corner" />
              <LegendItem color={c.warning} mark="●" label="Crossover" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Corner frequencies</T>
            <MonoTable
              label="Each corner frequency with the slope after it and the magnitude there"
              header={['ω rad/s', 'Factor', 'Slope after', 'Asym dB', 'Exact dB']}
              rows={r.corners.map((k2) => [showBode(k2.w), k2.count === 1 ? k2.kind : `${k2.count} ${k2.kind}s`, showBode(k2.slopeAfter), showBode(k2.asym), showBode(k2.exact)])}
              testID="bd-corners"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each pole at the origin gives −20 dB/decade from the start. At a corner the slope changes by +20 dB/decade for a zero and −20 for a pole; the straight line is off by about 3 dB at a single corner.'}</T>
            <T variant="small">{'Phase margin = 180° + phase at the gain crossover (|G| = 1). Gain margin = −|G| in dB at the phase crossover (phase = −180°). Both positive means a stable closed loop.'}</T>
            <T variant="caption" tone="faint">
              {'Real, positive corners only (minimum phase, so the margin rule applies). No quadratic (complex) factors, dead time or right-half-plane zeros. Crossovers are searched from 0.0001 to 1000000 rad/s and the first one is reported.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bode" />
      </Stack>
    </Screen>
  );
}
