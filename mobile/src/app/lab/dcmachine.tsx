import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseDcMachine, sig4, solveDcMachine, type DcMachineMode, type DcMachineResult, type DcWinding } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  mode: DcMachineMode;
  winding: DcWinding;
  poles: string;
  z: string;
  flux: string;
  ra: string;
  ia: string;
  rpm: string;
  volts: string;
}

const EXAMPLES: Example[] = [
  { label: 'Motor on 230 V', mode: 'motor', winding: 'lap', poles: '4', z: '600', flux: '0.02', ra: '0.5', ia: '40', rpm: '1000', volts: '230' },
  { label: 'Wave-wound generator', mode: 'generator', winding: 'wave', poles: '4', z: '500', flux: '0.025', ra: '0.2', ia: '50', rpm: '600', volts: '230' },
  { label: 'Heavily loaded motor', mode: 'motor', winding: 'wave', poles: '6', z: '300', flux: '0.03', ra: '0.25', ia: '80', rpm: '1000', volts: '220' },
];

/** Equivalent armature circuit: EMF source, armature resistance and the terminals, with the current direction. */
function ArmatureCircuit({ r, width }: { r: DcMachineResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const h = 170;
  const motor = r.input.mode === 'motor';
  const cx = 70;
  const top = 40;
  const bottom = 140;
  const right = w - 40;
  const resX = cx + 60;
  const resW = 80;
  // Current flows into the + terminal for a motor (from the supply) and out of it for a generator.
  const arrowX = (resX + resW + right) / 2;
  const dir = motor ? -1 : 1;
  return (
    <Svg width={w} height={h}>
      <Line x1={cx} y1={top} x2={resX} y2={top} stroke={c.text} strokeWidth={1.5} />
      <Line x1={resX + resW} y1={top} x2={right} y2={top} stroke={c.text} strokeWidth={1.5} />
      <Line x1={cx} y1={bottom} x2={right} y2={bottom} stroke={c.text} strokeWidth={1.5} />
      <Line x1={cx} y1={top} x2={cx} y2={(top + bottom) / 2 - 24} stroke={c.text} strokeWidth={1.5} />
      <Line x1={cx} y1={(top + bottom) / 2 + 24} x2={cx} y2={bottom} stroke={c.text} strokeWidth={1.5} />
      <G>
        <Circle cx={cx} cy={(top + bottom) / 2} r={24} fill={c.accent} fillOpacity={0.18} stroke={c.accent} strokeWidth={2} />
        <SvgText x={cx} y={(top + bottom) / 2 + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {motor ? 'Eb' : 'E'}
        </SvgText>
        <SvgText x={cx - 30} y={(top + bottom) / 2 + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {`${sig4(r.emf)} V`}
        </SvgText>
      </G>
      <G>
        <Rect x={resX} y={top - 9} width={resW} height={18} fill={c.secondary} fillOpacity={0.18} stroke={c.secondary} strokeWidth={2} />
        <SvgText x={resX + resW / 2} y={top + 4} fontSize={10} textAnchor="middle" fill={c.text}>
          {`Ra ${sig4(r.input.ra)} Ω`}
        </SvgText>
        <SvgText x={resX + resW / 2} y={top - 15} fontSize={10} textAnchor="middle" fill={c.text}>
          {`drop ${sig4(r.drop)} V`}
        </SvgText>
      </G>
      <G>
        <Polygon points={`${arrowX + dir * 8},${top} ${arrowX - dir * 6},${top - 6} ${arrowX - dir * 6},${top + 6}`} fill={c.danger} />
        <SvgText x={arrowX} y={top + 20} fontSize={10} textAnchor="middle" fill={c.text}>
          {`Ia ${sig4(r.input.ia)} A`}
        </SvgText>
      </G>
      <Circle cx={right} cy={top} r={4} fill={c.text} />
      <Circle cx={right} cy={bottom} r={4} fill={c.text} />
      <SvgText x={right + 4} y={top - 8} fontSize={12} fontWeight="bold" fill={c.text}>
        +
      </SvgText>
      <SvgText x={right + 4} y={bottom + 16} fontSize={12} fontWeight="bold" fill={c.text}>
        −
      </SvgText>
      <SvgText x={right - 6} y={(top + bottom) / 2 + 4} fontSize={11} textAnchor="end" fill={c.text}>
        {`V = ${sig4(r.terminal)} V`}
      </SvgText>
      <SvgText x={right - 6} y={(top + bottom) / 2 + 20} fontSize={10} textAnchor="end" fill={c.text}>
        {motor ? 'supply' : 'to the load'}
      </SvgText>
      <SvgText x={cx} y={h - 6} fontSize={10} textAnchor="middle" fill={c.text}>
        {`${sig4(r.speed)} rpm`}
      </SvgText>
    </Svg>
  );
}

/** One bar split into the EMF and the armature drop: their sum or difference is the terminal voltage. */
function VoltageBar({ r, width }: { r: DcMachineResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const big = Math.max(r.emf, r.terminal);
  const scale = (w - 20) / big;
  const small = Math.min(r.emf, r.terminal);
  return (
    <Svg width={w} height={56}>
      <Rect x={10} y={8} width={small * scale} height={22} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={1.5} />
      <Rect x={10 + small * scale} y={8} width={Math.max(0, r.drop * scale)} height={22} fill={c.danger} fillOpacity={0.3} stroke={c.danger} strokeWidth={1.5} />
      <SvgText x={10} y={46} fontSize={10} fill={c.text}>
        {r.input.mode === 'motor' ? `V ${sig4(r.terminal)} = Eb ${sig4(r.emf)} + Ia·Ra ${sig4(r.drop)}` : `E ${sig4(r.emf)} = V ${sig4(r.terminal)} + Ia·Ra ${sig4(r.drop)}`}
      </SvgText>
    </Svg>
  );
}

export default function DcMachineLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<DcMachineMode>(e0.mode);
  const [winding, setWinding] = useState<DcWinding>(e0.winding);
  const [poles, setPoles] = useState(e0.poles);
  const [z, setZ] = useState(e0.z);
  const [flux, setFlux] = useState(e0.flux);
  const [ra, setRa] = useState(e0.ra);
  const [ia, setIa] = useState(e0.ia);
  const [rpm, setRpm] = useState(e0.rpm);
  const [volts, setVolts] = useState(e0.volts);
  const [width, setWidth] = useState(320);
  const parsed = parseDcMachine(mode, winding, poles, z, flux, ra, ia, rpm, volts);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DcMachineResult>(() => solveDcMachine(parseDcMachine(e0.mode, e0.winding, e0.poles, e0.z, e0.flux, e0.ra, e0.ia, e0.rpm, e0.volts).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDcMachine(parsed.values));
  const r = last;
  const motor = r.input.mode === 'motor';

  const load = (e: Example) => {
    setMode(e.mode);
    setWinding(e.winding);
    setPoles(e.poles);
    setZ(e.z);
    setFlux(e.flux);
    setRa(e.ra);
    setIa(e.ia);
    setRpm(e.rpm);
    setVolts(e.volts);
  };

  return (
    <Screen title="Back EMF: DC motor and generator" subtitle="The EMF equation for lap and wave windings, back EMF and speed of a DC motor, terminal voltage of a DC generator, and the armature torque and power." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && winding === e.winding && poles === e.poles && z === e.z && flux === e.flux && ra === e.ra && ia === e.ia && (e.mode === 'motor' ? volts === e.volts : rpm === e.rpm)}
                  onPress={() => load(e)}
                  testID={`dcm-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Motor" selected={mode === 'motor'} onPress={() => setMode('motor')} testID="dcm-mode-motor" />
              <Chip label="Generator" selected={mode === 'generator'} onPress={() => setMode('generator')} testID="dcm-mode-generator" />
              <Chip label="Lap winding" selected={winding === 'lap'} onPress={() => setWinding('lap')} testID="dcm-lap" />
              <Chip label="Wave winding" selected={winding === 'wave'} onPress={() => setWinding('wave')} testID="dcm-wave" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Poles P" value={poles} onChangeText={setPoles} keyboardType="number-pad" testID="dcm-poles" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Conductors Z" value={z} onChangeText={setZ} keyboardType="number-pad" testID="dcm-z" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Flux per pole φ (Wb)" value={flux} onChangeText={setFlux} keyboardType="decimal-pad" testID="dcm-flux" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Armature Ra (Ω)" value={ra} onChangeText={setRa} keyboardType="decimal-pad" testID="dcm-ra" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Armature current Ia (A)" value={ia} onChangeText={setIa} keyboardType="decimal-pad" testID="dcm-ia" />
              </View>
              <View style={{ flex: 1 }}>
                {mode === 'motor' ? (
                  <Input label="Supply V (volts)" value={volts} onChangeText={setVolts} keyboardType="decimal-pad" testID="dcm-volts" />
                ) : (
                  <Input label="Speed N (rpm)" value={rpm} onChangeText={setRpm} keyboardType="decimal-pad" testID="dcm-rpm" />
                )}
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dcm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="dcm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{motor ? 'Armature circuit of the motor' : 'Armature circuit of the generator'}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${motor ? 'Back' : 'Generated'} EMF ${sig4(r.emf)} volts in series with armature resistance ${sig4(r.input.ra)} ohms carrying ${sig4(r.input.ia)} amps ${motor ? 'from the supply' : 'to the load'}; terminal voltage ${sig4(r.terminal)} volts at ${sig4(r.speed)} rpm.`}
            >
              <ArmatureCircuit r={r} width={width} />
              <VoltageBar r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label={motor ? 'Back EMF Eb' : 'Generated EMF E'} />
              <LegendItem color={c.secondary} mark="■" label="Armature resistance" />
              <LegendItem color={c.danger} mark="▶" label="Armature current and drop" />
            </Row>
            <MonoTable
              label="Quantities of the machine"
              header={['Quantity', 'Value']}
              rows={[
                ['parallel paths A', `${r.paths} (${r.input.winding})`],
                [motor ? 'back EMF Eb = V − Ia·Ra' : 'E = PφZN/(60A)', `${sig4(r.emf)} V`],
                [motor ? 'speed N = 60A·Eb/(PφZ)' : 'speed N', `${sig4(r.speed)} rpm`],
                [motor ? 'supply V' : 'terminal V = E − Ia·Ra', `${sig4(r.terminal)} V`],
                ['torque T = PφZ·Ia/(2πA)', `${sig4(r.torque)} N·m`],
                ['power converted E·Ia', `${sig4(r.developed)} W`],
                ['copper loss Ia²·Ra', `${sig4(r.copperLoss)} W`],
                [motor ? 'input V·Ia' : 'output V·Ia', `${sig4(r.terminalPower)} W`],
                [motor ? 'armature efficiency Eb/V' : 'armature efficiency V/E', `${sig4(r.efficiency * 100)} %`],
              ]}
              testID="dcm-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'E = PφZN/(60A): each of the Z/A conductors in series in one path cuts P·φ webers every revolution. A lap winding has A = P parallel paths, a wave winding always 2, so a wave winding gives P/2 times the EMF with fewer, larger-current paths.'}</T>
            <T variant="small">{'In a motor the induced EMF opposes the supply (back EMF), V = Eb + Ia·Ra, so speed N ∝ Eb/φ: weaken the field and the motor speeds up. In a generator V = E − Ia·Ra, so the terminal voltage falls as the load current rises.'}</T>
            <T variant="small">{'Torque T = PφZ·Ia/(2πA) depends only on flux and armature current, and T·ω = E·Ia is the power converted between electrical and mechanical form.'}</T>
            <T variant="caption" tone="faint">
              {'Brush contact drop, armature reaction and the shunt field current are neglected, and the efficiency shown counts only the armature copper loss, not iron, friction or field losses.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dcmachine" />
      </Stack>
    </Screen>
  );
}
