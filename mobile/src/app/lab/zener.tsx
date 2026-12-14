import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseZener, showZener, solveZener, zenerAt, type ZenerPoint, type ZenerResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  vinMin: string;
  vinMax: string;
  vz: string;
  rs: string;
  rl: string;
  izMin: string;
  pzMax: string;
}

const EXAMPLES: Example[] = [
  { label: 'Regulates', vinMin: '15', vinMax: '20', vz: '10', rs: '200', rl: '1000', izMin: '5', pzMax: '0.5' },
  { label: 'Drops out', vinMin: '12', vinMax: '20', vz: '10', rs: '200', rl: '500', izMin: '5', pzMax: '0.5' },
  { label: 'Overloads', vinMin: '15', vinMax: '28', vz: '10', rs: '200', rl: '1000', izMin: '5', pzMax: '0.5' },
  { label: '5.1 V logic supply', vinMin: '9', vinMax: '12', vz: '5.1', rs: '100', rl: '250', izMin: '2', pzMax: '0.4' },
];

const STATUS: Record<ZenerPoint['status'], string> = { off: 'Zener off', low: 'Below Iz(min)', ok: 'Regulating', over: 'Over the power rating' };

/** The shunt regulator: supply, Rs along the top, the Zener and the load across the output. */
function Schematic({ p }: { p: ZenerPoint }) {
  const { c } = useTheme();
  const zColor = p.status === 'ok' ? c.accent : p.status === 'off' ? c.textFaint : c.danger;
  return (
    <Svg width={320} height={190}>
      <G>
        {/* Supply */}
        <Circle cx={40} cy={100} r={20} fill="none" stroke={c.text} strokeWidth={2} />
        <SvgText x={40} y={96} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
          +
        </SvgText>
        <SvgText x={40} y={112} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
          −
        </SvgText>
        <SvgText x={40} y={140} fontSize={11} fill={c.text} textAnchor="middle">
          {`${showZener(p.vin)} V`}
        </SvgText>
        <Line x1={40} y1={80} x2={40} y2={30} stroke={c.text} strokeWidth={2} />
        <Line x1={40} y1={120} x2={40} y2={165} stroke={c.text} strokeWidth={2} />
        {/* Rs */}
        <Line x1={40} y1={30} x2={90} y2={30} stroke={c.text} strokeWidth={2} />
        <Rect x={90} y={22} width={60} height={16} fill="none" stroke={c.secondary} strokeWidth={2.5} />
        <SvgText x={120} y={16} fontSize={11} fill={c.text} textAnchor="middle">
          {`Rs, Is = ${showZener(p.is)} mA`}
        </SvgText>
        <Line x1={150} y1={30} x2={270} y2={30} stroke={c.text} strokeWidth={2} />
        {/* Zener, cathode up (reverse biased) */}
        <Line x1={180} y1={30} x2={180} y2={86} stroke={c.text} strokeWidth={2} />
        <Path d="M168,110 L192,110 L180,90 Z" fill={zColor} fillOpacity={0.35} stroke={zColor} strokeWidth={2} />
        <Path d="M166,94 L168,90 L192,90 L194,86" fill="none" stroke={zColor} strokeWidth={2.5} />
        <Line x1={180} y1={110} x2={180} y2={165} stroke={c.text} strokeWidth={2} />
        <SvgText x={164} y={104} fontSize={11} fill={c.text} textAnchor="end">
          {`Iz = ${showZener(p.iz)} mA`}
        </SvgText>
        {/* Load */}
        <Line x1={270} y1={30} x2={270} y2={70} stroke={c.text} strokeWidth={2} />
        <Rect x={262} y={70} width={16} height={56} fill="none" stroke={c.warning} strokeWidth={2.5} />
        <Line x1={270} y1={126} x2={270} y2={165} stroke={c.text} strokeWidth={2} />
        <SvgText x={262} y={58} fontSize={11} fill={c.text} textAnchor="end">
          {`IL = ${showZener(p.il)} mA`}
        </SvgText>
        <Line x1={40} y1={165} x2={270} y2={165} stroke={c.text} strokeWidth={2} />
        <SvgText x={225} y={183} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
          {`VL = ${showZener(p.vl)} V`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** Output voltage against input voltage, with the working range shaded. */
function Transfer({ r, width }: { r: ZenerResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const h = 180;
  const L = 36;
  const R = 12;
  const top = 12;
  const bottom = 30;
  const vMax = r.input.vinMax * 1.15;
  const yMax = r.input.vz * 1.25;
  const X = (v: number) => L + (v / vMax) * (w - L - R);
  const Y = (v: number) => top + (1 - v / yMax) * (h - top - bottom);
  const pts = Array.from({ length: 121 }, (_, i) => {
    const vin = (i / 120) * vMax;
    return `${X(vin)},${Y(zenerAt(r.input, vin).vl)}`;
  }).join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={X(r.input.vinMin)} y={top} width={X(r.input.vinMax) - X(r.input.vinMin)} height={h - top - bottom} fill={c.accent} fillOpacity={0.12} />
        <Line x1={L} y1={h - bottom} x2={w - R} y2={h - bottom} stroke={c.text} strokeWidth={1} />
        <Line x1={L} y1={top} x2={L} y2={h - bottom} stroke={c.text} strokeWidth={1} />
        <Line x1={L} y1={Y(r.input.vz)} x2={w - R} y2={Y(r.input.vz)} stroke={c.border} strokeWidth={1} strokeDasharray="4 4" />
        <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={3} />
        {[r.low, r.high].map((p, i) => (
          <Circle key={i} cx={X(p.vin)} cy={Y(p.vl)} r={5} fill={p.status === 'ok' ? c.accent : c.danger} />
        ))}
        <SvgText x={L - 4} y={Y(r.input.vz) + 4} fontSize={11} fill={c.text} textAnchor="end">
          {showZener(r.input.vz)}
        </SvgText>
        <SvgText x={L - 4} y={h - bottom + 4} fontSize={11} fill={c.text} textAnchor="end">
          0
        </SvgText>
        {[r.input.vinMin, r.input.vinMax].map((v, i) => (
          <SvgText key={i} x={X(v)} y={h - bottom + 16} fontSize={11} fill={c.text} textAnchor="middle">
            {`${showZener(v)} V`}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function ZenerLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [vinMin, setVinMin] = useState(e0.vinMin);
  const [vinMax, setVinMax] = useState(e0.vinMax);
  const [vz, setVz] = useState(e0.vz);
  const [rs, setRs] = useState(e0.rs);
  const [rl, setRl] = useState(e0.rl);
  const [izMin, setIzMin] = useState(e0.izMin);
  const [pzMax, setPzMax] = useState(e0.pzMax);
  const [atMax, setAtMax] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseZener(vinMin, vinMax, vz, rs, rl, izMin, pzMax);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ZenerResult>(() => solveZener(parseZener(e0.vinMin, e0.vinMax, e0.vz, e0.rs, e0.rl, e0.izMin, e0.pzMax).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveZener(parsed.values));
  const r = last;
  const p = atMax ? r.high : r.low;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 100 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Zener diode regulator" subtitle="Series resistor and Zener shunt regulator: currents, Zener power, drop-out and overload over a range of input voltages." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={vinMin === e.vinMin && vinMax === e.vinMax && vz === e.vz && rs === e.rs && rl === e.rl && izMin === e.izMin && pzMax === e.pzMax}
                  onPress={() => {
                    setVinMin(e.vinMin);
                    setVinMax(e.vinMax);
                    setVz(e.vz);
                    setRs(e.rs);
                    setRl(e.rl);
                    setIzMin(e.izMin);
                    setPzMax(e.pzMax);
                  }}
                  testID={`zn-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Smallest input (V)', vinMin, setVinMin, 'zn-vinmin')}
              {field('Largest input (V)', vinMax, setVinMax, 'zn-vinmax')}
              {field('Zener voltage Vz (V)', vz, setVz, 'zn-vz')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Series Rs (Ω)', rs, setRs, 'zn-rs')}
              {field('Load RL (Ω)', rl, setRl, 'zn-rl')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Iz(min) (mA)', izMin, setIzMin, 'zn-izmin')}
              {field('Power rating Pz (W)', pzMax, setPzMax, 'zn-pz')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="zn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="zn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="zn-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circuit</T>
            <Row wrap gap={space.xs}>
              <Chip label={`At ${showZener(r.input.vinMin)} V`} selected={!atMax} onPress={() => setAtMax(false)} testID="zn-at-min" />
              <Chip label={`At ${showZener(r.input.vinMax)} V`} selected={atMax} onPress={() => setAtMax(true)} testID="zn-at-max" />
            </Row>
            <T variant="smallStrong" testID="zn-status">
              {`${STATUS[p.status]} at ${showZener(p.vin)} V`}
            </T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`At ${showZener(p.vin)} volts: series current ${showZener(p.is)} milliamps, Zener current ${showZener(p.iz)} milliamps, load current ${showZener(p.il)} milliamps, output ${showZener(p.vl)} volts.`}>
              <Schematic p={p} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▭" label="Series resistor Rs" />
              <LegendItem color={c.warning} mark="▯" label="Load RL" />
              <LegendItem color={c.accent} mark="▼" label="Zener regulating" />
              <LegendItem color={c.danger} mark="▼" label="Zener outside its limits" />
            </Row>
            <T variant="h3">Output against input</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The output follows the divider Vin × RL ÷ (Rs + RL) until it reaches ${showZener(r.input.vz)} volts, then stays there. The shaded band is the input range ${showZener(r.input.vinMin)} to ${showZener(r.input.vinMax)} volts.`}>
              <Transfer r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Output VL" />
              <LegendItem color={c.border} mark="┅" label="Vz" />
              <LegendItem color={c.accent} mark="■" label="Input range" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Check first that the diode conducts: Vin × RL ÷ (Rs + RL) must reach Vz. Then Is = (Vin − Vz) ÷ Rs, IL = Vz ÷ RL and Iz = Is − IL.'}</T>
            <T variant="small">{'The worst cases: the lowest input with the heaviest load decides the largest Rs (Iz must not fall below Iz(min)); the highest input with the lightest load decides the smallest Rs (Pz = Vz × Iz must stay within the rating).'}</T>
            <T variant="small">{'The Zener soaks up the changes: as Vin rises, the extra current flows through the diode, not the load.'}</T>
            <T variant="caption" tone="faint">
              {'An ideal Zener: a fixed Vz once it conducts, no internal (dynamic) resistance, temperature drift or reverse leakage. Real outputs rise slightly with the Zener current.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="zener" />
      </Stack>
    </Screen>
  );
}
