import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtExergy, parseExergy, solveExergy, type ExergyMode, type ExergyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { mode: ExergyMode; q: string; t1: string; t2: string; t0: string; m: string; c: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: '1000 kJ, 500 °C to 300 °C', f: { mode: 'transfer', q: '1000', t1: '500', t2: '300', t0: '30', m: '1', c: '4.187' } },
  { label: 'Furnace gas to steam', f: { mode: 'transfer', q: '1000', t1: '1000', t2: '250', t0: '27', m: '1', c: '4.187' } },
  { label: '2 kg water at 90 °C', f: { mode: 'body', q: '1000', t1: '90', t2: '25', t0: '25', m: '2', c: '4.187' } },
  { label: '10 kg steel at 500 °C', f: { mode: 'body', q: '1000', t1: '500', t2: '30', t0: '30', m: '10', c: '0.5' } },
];

const H = 210;
const PAD = { l: 44, r: 12, t: 14, b: 28 };

/** T–s axes: areas under the heat's temperature are energy; the part below T0 is unavailable. */
function TsDiagram({ r, width }: { r: ExergyResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const sMax = Math.max(r.ds2, r.ds1) * 1.12;
  const tMax = r.T1 * 1.08;
  const x = (s: number) => PAD.l + (plotW * s) / sMax;
  const y = (t: number) => PAD.t + plotH * (1 - t / tMax);
  const base = y(0);
  const body = r.input.mode === 'body';
  const curve = body
    ? Array.from({ length: 41 }, (_, i) => {
        const s = (r.dsBody * i) / 40;
        return `${i ? 'L' : 'M'}${x(s)},${y(r.T1 * Math.exp(-s / (r.input.m * r.input.c)))}`;
      }).join(' ')
    : '';
  return (
    <Svg width={w} height={H}>
      {body ? (
        <G>
          <Path d={`${curve} L${x(r.dsBody)},${y(r.T0)} L${x(0)},${y(r.T0)} Z`} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1.5} />
          <Rect x={x(0)} y={y(r.T0)} width={x(r.dsBody) - x(0)} height={base - y(r.T0)} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1} />
        </G>
      ) : (
        <G>
          <Rect x={x(0)} y={y(r.T0)} width={x(r.ds1) - x(0)} height={base - y(r.T0)} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1} />
          <Rect x={x(0)} y={y(r.T1)} width={x(r.ds1) - x(0)} height={y(r.T0) - y(r.T1)} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1.5} />
          {r.sgen > 0 ? <Rect x={x(r.ds1)} y={y(r.T0)} width={x(r.ds2) - x(r.ds1)} height={base - y(r.T0)} fill={c.danger} fillOpacity={0.3} stroke={c.danger} strokeWidth={1} /> : null}
          <Rect x={x(0)} y={y(r.T2)} width={x(r.ds2) - x(0)} height={base - y(r.T2)} fill="none" stroke={c.warning} strokeWidth={2} strokeDasharray="5 3" />
        </G>
      )}
      <G>
        <Line x1={PAD.l} y1={base} x2={w - PAD.r} y2={base} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={base} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={PAD.l} y1={y(r.T0)} x2={w - PAD.r} y2={y(r.T0)} stroke={c.text} strokeWidth={1} strokeDasharray="2 3" />
        <SvgText x={PAD.l - 4} y={y(r.T1) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {body ? 'T' : 'T1'}
        </SvgText>
        {body || r.sgen === 0 || y(r.T0) - y(r.T2) < 11 || y(r.T2) - y(r.T1) < 11 ? null : (
          <SvgText x={PAD.l - 4} y={y(r.T2) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            T2
          </SvgText>
        )}
        <SvgText x={PAD.l - 4} y={y(r.T0) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          T0
        </SvgText>
        <SvgText x={w - PAD.r} y={H - 8} fontSize={10} textAnchor="end" fill={c.textMuted}>
          entropy s (kJ/K)
        </SvgText>
        <SvgText x={PAD.l + 2} y={H - 8} fontSize={10} fill={c.textMuted}>
          0
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ExergyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseExergy(f.mode, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ExergyResult>(() => solveExergy(parseExergy(e0.f.mode, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveExergy(parsed.values));
  const r = last;
  const body = r.input.mode === 'body';
  const set = (k: keyof Fields) => (v: string) => setF({ ...f, [k]: v });

  return (
    <Screen title="Available energy and irreversibility" subtitle="Only part of any heat can become work, and every time heat flows downhill in temperature some of that part is lost for good." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`ex-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Heat flowing between temperatures" selected={f.mode === 'transfer'} onPress={() => setF({ ...f, mode: 'transfer' })} testID="ex-mode-transfer" />
              <Chip label="A hot body cooling down" selected={f.mode === 'body'} onPress={() => setF({ ...f, mode: 'body' })} testID="ex-mode-body" />
            </Row>
            <Row wrap gap={space.sm}>
              {f.mode === 'transfer' ? (
                <View style={{ flexBasis: 100, flexGrow: 1 }}>
                  <Input label="Heat Q (kJ)" value={f.q} onChangeText={set('q')} keyboardType="decimal-pad" testID="ex-q" />
                </View>
              ) : (
                <>
                  <View style={{ flexBasis: 100, flexGrow: 1 }}>
                    <Input label="Mass m (kg)" value={f.m} onChangeText={set('m')} keyboardType="decimal-pad" testID="ex-m" />
                  </View>
                  <View style={{ flexBasis: 100, flexGrow: 1 }}>
                    <Input label="c (kJ/kg·K)" value={f.c} onChangeText={set('c')} keyboardType="decimal-pad" testID="ex-c" />
                  </View>
                </>
              )}
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label={f.mode === 'transfer' ? 'Source t1 (°C)' : 'Body t (°C)'} value={f.t1} onChangeText={set('t1')} keyboardType="numbers-and-punctuation" testID="ex-t1" />
              </View>
              {f.mode === 'transfer' ? (
                <View style={{ flexBasis: 100, flexGrow: 1 }}>
                  <Input label="Receiver t2 (°C)" value={f.t2} onChangeText={set('t2')} keyboardType="numbers-and-punctuation" testID="ex-t2" />
                </View>
              ) : null}
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Surroundings t0 (°C)" value={f.t0} onChangeText={set('t0')} keyboardType="numbers-and-punctuation" testID="ex-t0" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ex-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ex-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">On T–s axes</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                body
                  ? `Temperature against entropy: the body's cooling curve from ${fmtExergy(r.T1)} K down to ${fmtExergy(r.T0)} K; the area above T0 is ${fmtExergy(r.ae1)} kJ available, the rectangle below is ${fmtExergy(r.ue1)} kJ unavailable.`
                  : `Temperature against entropy: the heat at T1 is a rectangle of ${fmtExergy(r.q)} kJ, ${fmtExergy(r.ae1)} kJ above T0. At T2 the same heat is a wider, lower rectangle whose extra strip below T0, ${fmtExergy(r.loss)} kJ, is the available energy lost.`
              }
              style={{ alignItems: 'center' }}
            >
              <TsDiagram r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="AE" label="available" />
              <LegendItem color={c.secondary} mark="UE" label="unavailable" />
              {body ? null : <LegendItem color={c.danger} mark="lost" label="lost in the transfer" />}
              {body ? null : <LegendItem color={c.warning} mark="T2" label="the same heat at T2" />}
            </Row>
            <Stack gap={2} testID="ex-working">
              {r.working.map((line) => (
                <T key={line} variant="small">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Available energy is the most work a reversible engine could get from the heat while rejecting to the surroundings at T0: Q·(1 − T0/T). The rest, T0·Q/T, must be rejected whatever the engine.'}</T>
            <T variant="small">{'Heat passing from T1 to a lower T2 keeps its amount but loses quality: entropy Q/T2 − Q/T1 is generated and T0 times it (Gouy–Stodola) is available energy gone for good. Large temperature differences in boilers and heat exchangers waste it.'}</T>
            <T variant="small">{'For a body cooling from T, add up the small heats: available = m·c·[(T − T0) − T0·ln(T/T0)].'}</T>
            <T variant="caption" tone="faint">{'Heat only, with constant specific heat and no change of phase. The exergy of a flowing stream, with enthalpy and pressure terms, is not covered here.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="exergy" />
      </Stack>
    </Screen>
  );
}
