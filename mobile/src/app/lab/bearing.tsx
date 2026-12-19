import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { bearingL10, fmtBearing, parseBearing, solveBearing, type BearingResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { kind: string; C: string; Fr: string; Fa: string; X: string; Y: string; N: string; R: string; L: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Ball bearing, radial load', f: { kind: 'ball', C: '35.1', Fr: '5', Fa: '0', X: '1', Y: '0', N: '1000', R: '90', L: '5000' } },
  { label: 'Radial and axial load', f: { kind: 'ball', C: '30.7', Fr: '4', Fa: '1.5', X: '0.56', Y: '1.6', N: '1440', R: '90', L: '3000' } },
  { label: 'Roller bearing', f: { kind: 'roller', C: '60', Fr: '8', Fa: '0', X: '1', Y: '0', N: '750', R: '90', L: '20000' } },
  { label: '99% reliability', f: { kind: 'ball', C: '35.1', Fr: '5', Fa: '0', X: '1', Y: '0', N: '1000', R: '99', L: '5000' } },
  { label: 'Too small a bearing', f: { kind: 'ball', C: '12', Fr: '4', Fa: '0', X: '1', Y: '0', N: '3000', R: '90', L: '10000' } },
];

const f4 = fmtBearing;

/** A section through the bearing: outer and inner rings, rolling elements, and the radial and axial load arrows. */
function BearingPicture({ r, width }: { r: BearingResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 224;
  const cx = w * 0.4;
  const cy = 112;
  const ro = 74;
  const ri = 40;
  const rm = (ro + ri) / 2;
  const elements = 10;
  const radialLen = r.input.Fr > 0 ? 18 + 40 * (r.radialPart / r.P) : 0;
  const axialLen = r.input.Fa > 0 ? 18 + 40 * (r.axialPart / r.P) : 0;
  return (
    <Svg width={w} height={h}>
      <Circle cx={cx} cy={cy} r={ro} fill={c.secondary} fillOpacity={0.15} stroke={c.secondary} strokeWidth={2} />
      <Circle cx={cx} cy={cy} r={ro - 10} fill={c.card} stroke={c.secondary} strokeWidth={1.2} />
      <Circle cx={cx} cy={cy} r={ri + 10} fill={c.accent} fillOpacity={0.15} stroke={c.accent} strokeWidth={1.2} />
      <Circle cx={cx} cy={cy} r={ri} fill={c.card} stroke={c.accent} strokeWidth={2} />
      <Circle cx={cx} cy={cy} r={ri - 12} fill={c.text} fillOpacity={0.25} />
      <G>
        {Array.from({ length: elements }, (_, k) => {
          const a = (2 * Math.PI * k) / elements;
          const x = cx + rm * Math.cos(a);
          const y = cy + rm * Math.sin(a);
          return r.input.kind === 'ball' ? (
            <Circle key={k} cx={x} cy={y} r={8} fill={c.warning} fillOpacity={0.6} stroke={c.text} strokeWidth={1} />
          ) : (
            <Rect key={k} x={x - 6} y={y - 6} width={12} height={12} rx={2} fill={c.warning} fillOpacity={0.6} stroke={c.text} strokeWidth={1} transform={`rotate(${(a * 180) / Math.PI} ${x} ${y})`} />
          );
        })}
      </G>
      {radialLen > 0 ? (
        <G>
          <Line x1={cx} y1={cy - ro - 4 - radialLen / 2} x2={cx} y2={cy - 6} stroke={c.danger} strokeWidth={3} />
          <Path d={`M ${cx - 7} ${cy - 14} L ${cx} ${cy - 3} L ${cx + 7} ${cy - 14} Z`} fill={c.danger} />
        </G>
      ) : null}
      {axialLen > 0 ? (
        <G>
          <Line x1={cx + ro + 14 + axialLen} y1={cy + ro + 18} x2={cx + ro + 18} y2={cy + ro + 18} stroke={c.danger} strokeWidth={3} strokeDasharray="6 3" />
          <Path d={`M ${cx + ro + 26} ${cy + ro + 11} L ${cx + ro + 14} ${cy + ro + 18} L ${cx + ro + 26} ${cy + ro + 25} Z`} fill={c.danger} />
          <SvgText x={cx + ro + 22} y={cy + ro + 8} fontSize={10} fontWeight="bold" fill={c.text}>
            {`Fa ${f4(r.input.Fa)} kN`}
          </SvgText>
        </G>
      ) : null}
      <SvgText x={cx - 8} y={cy - ro - radialLen / 2 + 6} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
        {`Fr ${f4(r.input.Fr)} kN`}
      </SvgText>
      <SvgText x={Math.min(cx + ro + 14, w - 110)} y={30} fontSize={11} fontWeight="bold" fill={c.text}>
        {`P = ${f4(r.P)} kN`}
      </SvgText>
      <SvgText x={Math.min(cx + ro + 14, w - 110)} y={46} fontSize={10} fill={c.text}>
        {`C = ${f4(r.input.C)} kN`}
      </SvgText>
      <SvgText x={Math.min(cx + ro + 14, w - 110)} y={62} fontSize={10} fill={c.text}>
        {`C/P = ${f4(r.ratio)}`}
      </SvgText>
      <SvgText x={cx} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        {r.input.kind === 'ball' ? 'ball bearing' : 'roller bearing'}
      </SvgText>
    </Svg>
  );
}

/** Life in hours (logarithmic) against the equivalent load, with the required life and the largest load for it. */
function LifeCurve({ r, width }: { r: BearingResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 210;
  const left = 46;
  const bottom = h - 30;
  const top = 12;
  const right = w - 10;
  const pMax = Math.max(r.P, r.Pmax) * 2;
  const pMin = pMax / 8;
  const hours = (P: number) => r.a1 * bearingL10(r.input.C, P, r.input.kind) * (1e6 / (60 * r.input.N));
  const hiLog = Math.ceil(Math.log10(hours(pMin)));
  const loLog = Math.floor(Math.log10(hours(pMax)));
  const X = (P: number) => left + ((P - pMin) / (pMax - pMin)) * (right - left);
  const Y = (L: number) => bottom - ((Math.log10(L) - loLog) / Math.max(1, hiLog - loLog)) * (bottom - top);
  const pts: string[] = [];
  for (let i = 0; i <= 100; i++) {
    const P = pMin + ((pMax - pMin) * i) / 100;
    pts.push(`${i ? 'L' : 'M'} ${X(P).toFixed(1)} ${Y(hours(P)).toFixed(1)}`);
  }
  const decades: number[] = [];
  for (let k = loLog; k <= hiLog; k++) decades.push(k);
  const step = Math.max(1, Math.ceil(decades.length / 6));
  const reqY = Y(r.input.Lreq);
  return (
    <Svg width={w} height={h}>
      {decades.filter((_, i) => i % step === 0).map((k) => (
        <G key={k}>
          <Line x1={left} y1={Y(10 ** k)} x2={right} y2={Y(10 ** k)} stroke={c.textMuted} strokeWidth={0.5} strokeDasharray="2 4" />
          <SvgText x={left - 4} y={Y(10 ** k) + 3} fontSize={9} textAnchor="end" fill={c.text}>
            {k >= 0 && k <= 6 ? String(10 ** k) : `1e${k}`}
          </SvgText>
        </G>
      ))}
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={bottom} x2={left} y2={top} stroke={c.textMuted} strokeWidth={1} />
      {reqY >= top && reqY <= bottom ? (
        <G>
          <Line x1={left} y1={reqY} x2={right} y2={reqY} stroke={c.warning} strokeWidth={1.5} strokeDasharray="6 4" />
          <SvgText x={left + 4} y={reqY - 4} fontSize={9} fill={c.text}>
            {`required ${f4(r.input.Lreq)} h`}
          </SvgText>
          <Line x1={X(r.Pmax)} y1={reqY} x2={X(r.Pmax)} y2={bottom} stroke={c.warning} strokeWidth={1} strokeDasharray="3 3" />
        </G>
      ) : null}
      <Path d={pts.join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Circle cx={X(r.P)} cy={Y(r.Lh)} r={5} fill={r.ok ? c.accent : c.danger} />
      <SvgText x={Math.min(X(r.P) + 8, right - 100)} y={Y(r.Lh) - 8} fontSize={10} fontWeight="bold" fill={c.text}>
        {`${f4(r.Lh)} h at ${f4(r.P)} kN`}
      </SvgText>
      <SvgText x={right} y={bottom + 14} fontSize={9} textAnchor="end" fill={c.text}>
        {`${f4(pMax)} kN`}
      </SvgText>
      <SvgText x={left} y={bottom + 14} fontSize={9} fill={c.text}>
        {`${f4(pMin)} kN`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 26} fontSize={10} textAnchor="middle" fill={c.text}>
        equivalent load P (kN); life in hours on a log scale
      </SvgText>
    </Svg>
  );
}

export default function BearingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseBearing(f.kind, f.C, f.Fr, f.Fa, f.X, f.Y, f.N, f.R, f.L);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BearingResult>(() => solveBearing(parseBearing(e0.f.kind, e0.f.C, e0.f.Fr, e0.f.Fa, e0.f.X, e0.f.Y, e0.f.N, e0.f.R, e0.f.L).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBearing(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 110, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={testID} />
    </View>
  );

  return (
    <Screen title="Rolling bearing life" subtitle="The rating life of a ball or roller bearing: equivalent load from radial and axial loads, L10 = (C/P)^p, life in hours, the effect of reliability, and the load rating a required life needs." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`brg-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Ball (p = 3)" selected={f.kind === 'ball'} onPress={() => setF({ ...f, kind: 'ball' })} testID="brg-ball" />
              <Chip label="Roller (p = 10/3)" selected={f.kind === 'roller'} onPress={() => setF({ ...f, kind: 'roller' })} testID="brg-roller" />
            </Row>
            <Row wrap gap={space.sm}>
              {field('Load rating C (kN)', 'C', 'brg-c')}
              {field('Radial load Fr (kN)', 'Fr', 'brg-fr')}
              {field('Axial load Fa (kN)', 'Fa', 'brg-fa')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Radial factor X', 'X', 'brg-x')}
              {field('Thrust factor Y', 'Y', 'brg-y')}
              {field('Speed N (rpm)', 'N', 'brg-n')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Reliability (%)', 'R', 'brg-r')}
              {field('Required life (hours)', 'L', 'brg-l')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="brg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="brg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The bearing and its loads</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A ${r.input.kind} bearing with a radial load of ${f4(r.input.Fr)} kN and an axial load of ${f4(r.input.Fa)} kN; equivalent load ${f4(r.P)} kN against a rating of ${f4(r.input.C)} kN.`}
              style={{ alignItems: 'center' }}
            >
              <BearingPicture r={r} width={width} />
            </View>
            <T variant="h3">Life against load</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Life in hours falls steeply as the load grows. At ${f4(r.P)} kN the life is ${f4(r.Lh)} hours; the required ${f4(r.input.Lreq)} hours allows at most ${f4(r.Pmax)} kN.`}
              style={{ alignItems: 'center' }}
            >
              <LifeCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="○" label="outer ring" />
              <LegendItem color={c.accent} mark="○" label="inner ring" />
              <LegendItem color={c.warning} mark="●" label="rolling elements" />
              <LegendItem color={c.danger} mark="→" label="loads" />
              <LegendItem color={c.secondary} mark="—" label="life curve" />
              <LegendItem color={c.warning} mark="- -" label="required life" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Bearing life working"
              header={['Quantity', 'Value']}
              rows={[
                ['X·Fr (kN)', f4(r.radialPart)],
                ['Y·Fa (kN)', f4(r.axialPart)],
                ['Equivalent load P (kN)', f4(r.P)],
                ['C / P', f4(r.ratio)],
                ['Life exponent p', r.input.kind === 'ball' ? '3' : '10/3'],
                ['L10 (million rev)', f4(r.L10)],
                ['L10 (hours)', f4(r.L10h)],
                ['Reliability factor a1', f4(r.a1)],
                ['Adjusted life (hours)', f4(r.Lh)],
                ['Required life (million rev)', f4(r.reqRevs)],
                ['C needed (kN)', f4(r.Creq)],
                ['Largest load for it (kN)', f4(r.Pmax)],
              ]}
              testID="brg-working"
            />
            <T variant="small" testID="brg-double">
              {`Doubling the load divides the life by 2^${r.input.kind === 'ball' ? '3' : '(10/3)'} = ${f4(r.doubling)}; halving it multiplies the life by the same factor.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The dynamic load rating C is the load at which 90% of a large group of identical bearings survive one million revolutions. L10 = (C/P)^p million revolutions, with p = 3 for ball bearings (point contact) and 10/3 for roller bearings (line contact).'}</T>
            <T variant="small">{'Radial and axial loads are combined into one equivalent radial load P = X·Fr + Y·Fa. X and Y come from the catalogue and depend on Fa/Fr; when Fa/Fr is small, X = 1 and Y = 0.'}</T>
            <T variant="small">{'Life is very sensitive to load: a ball bearing loaded twice as hard lasts one eighth as long. To choose a bearing, turn the required hours into million revolutions and find the C that gives them.'}</T>
            <T variant="caption" tone="faint">{'Uses the basic rating life of ISO 281 with the reliability factors a1 of ISO 281:2007 (90% 1, 95% 0.64, 96% 0.55, 97% 0.47, 98% 0.37, 99% 0.25). Lubrication, contamination, temperature, shock (load) factors, varying loads and the static rating C0 are not covered; X and Y must be read from the catalogue for the bearing and Fa/Fr.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="bearing" />
      </Stack>
    </Screen>
  );
}
