import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { analyseProcess, carnot, checkProcess, diesel, GASES, otto, PROCESS_INFO, sig4, type Cycle, type EndKind, type GasId, type Process, type ProcessInput } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, MAX_CONTENT_WIDTH, space } from '@/theme/tokens';

type Tab = 'process' | 'cycle';
const num = (text: string) => {
  const t = text.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};
const PROCESSES: Process[] = ['isothermal', 'isobaric', 'isochoric', 'adiabatic', 'polytropic'];
const END_LABEL: Record<EndKind, string> = { P: 'Final pressure P₂ (kPa)', V: 'Final volume V₂ (m³)', T: 'Final temperature T₂ (K)' };
const START: ProcessInput = { gas: GASES.air, mass: 1, p1: 100, t1: 300, process: 'isothermal', n: 1.3, end: 'P', value: 500 };

function ProcessTab() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const [gas, setGas] = useState<GasId>('air');
  const [mass, setMass] = useState('1');
  const [p1, setP1] = useState('100');
  const [t1, setT1] = useState('300');
  const [process, setProcess] = useState<Process>('isothermal');
  const [nText, setNText] = useState('1.3');
  const [end, setEnd] = useState<EndKind>('P');
  const [value, setValue] = useState('500');
  const x: ProcessInput = { gas: GASES[gas], mass: num(mass), p1: num(p1), t1: num(t1), process, n: process === 'polytropic' ? num(nText) : 1.3, end, value: num(value) };
  const problem = [x.mass, x.p1, x.t1, x.value].some(Number.isNaN) ? 'Type every value as a number.' : checkProcess(x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [a, setA] = useState<ProcessInput>(START);
  if (!problem && (Object.keys(x) as (keyof ProcessInput)[]).some((k) => x[k] !== a[k])) setA(x);
  const r = analyseProcess(a);
  const info = PROCESS_INFO[a.process];
  const pick = (p: Process) => {
    setProcess(p);
    // Move off a final-state choice the new process cannot use.
    if (PROCESS_INFO[p].fixed === end) setEnd(end === 'P' ? 'V' : 'P');
  };

  const w = Math.min(width, MAX_CONTENT_WIDTH) - space.lg * 4;
  const h = 200;
  const vs = r.curve.map((q) => q.v);
  const ps = r.curve.map((q) => q.p);
  const [v0, v1] = [Math.min(...vs), Math.max(...vs)];
  const [p0, p1v] = [Math.min(...ps), Math.max(...ps)];
  const X = (v: number) => 44 + (v1 === v0 ? 0.5 : (v - v0) / (v1 - v0)) * (w - 70);
  const Y = (p: number) => h - 34 - (p1v === p0 ? 0.5 : (p - p0) / (p1v - p0)) * (h - 60);
  const s1 = { x: X(r.v1), y: Y(r.p1) };
  const s2 = { x: X(r.v2), y: Y(r.p2) };
  const sign = (v: number, on: string, by: string) => (Math.abs(v) < 5e-10 ? '' : v > 0 ? ` (${by})` : ` (${on})`);

  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <T variant="smallStrong">Gas</T>
          <Row wrap gap={space.xs}>
            {(Object.keys(GASES) as GasId[]).map((g) => (
              <Chip key={g} label={GASES[g].name} selected={gas === g} onPress={() => setGas(g)} testID={`thermo-gas-${g}`} />
            ))}
          </Row>
          <Row wrap gap={space.sm}>
            <View style={{ flex: 1, minWidth: 96 }}>
              <Input label="Mass (kg)" value={mass} onChangeText={setMass} keyboardType="decimal-pad" testID="thermo-mass" />
            </View>
            <View style={{ flex: 1, minWidth: 96 }}>
              <Input label="P₁ (kPa)" value={p1} onChangeText={setP1} keyboardType="decimal-pad" testID="thermo-p1" />
            </View>
            <View style={{ flex: 1, minWidth: 96 }}>
              <Input label="T₁ (K)" value={t1} onChangeText={setT1} keyboardType="decimal-pad" testID="thermo-t1" />
            </View>
          </Row>
          <T variant="smallStrong">Process</T>
          <Row wrap gap={space.xs}>
            {PROCESSES.map((p) => (
              <Chip key={p} label={PROCESS_INFO[p].name} selected={process === p} onPress={() => pick(p)} testID={`thermo-process-${p}`} />
            ))}
          </Row>
          {process === 'polytropic' ? <Input label="Polytropic index n" value={nText} onChangeText={setNText} keyboardType="decimal-pad" testID="thermo-n" /> : null}
          <T variant="smallStrong">The final state is given by its</T>
          <Row wrap gap={space.xs}>
            {(['P', 'V', 'T'] as const)
              .filter((k) => PROCESS_INFO[process].fixed !== k)
              .map((k) => (
                <Chip key={k} label={k === 'P' ? 'Pressure' : k === 'V' ? 'Volume' : 'Temperature'} selected={end === k} onPress={() => setEnd(k)} testID={`thermo-end-${k}`} />
              ))}
          </Row>
          <Input label={END_LABEL[end]} value={value} onChangeText={setValue} keyboardType="decimal-pad" testID="thermo-value" />
          {problem ? (
            <T variant="small" tone="danger" testID="thermo-error" accessibilityLiveRegion="polite">
              {problem} Showing the last answer that worked.
            </T>
          ) : null}
        </Stack>
      </Card>

      <Card accent>
        <Stack gap={space.sm}>
          <Row wrap>
            <T variant="h3" style={{ flex: 1 }} testID="thermo-work" accessibilityLiveRegion="polite">
              W = {sig4(r.work)} kJ{sign(r.work, 'done on the gas', 'done by the gas')}
            </T>
            <Badge label={info.name} />
          </Row>
          <T variant="bodyStrong" testID="thermo-heat">
            Q = {sig4(r.heat)} kJ{sign(r.heat, 'rejected', 'supplied')}, ΔU = {sig4(r.dU)} kJ, ΔH = {sig4(r.dH)} kJ, ΔS = {sig4(r.dS)} kJ/K
          </T>
          <T variant="small" testID="thermo-states">
            State 1: {sig4(r.p1)} kPa, {sig4(r.v1)} m³, {sig4(r.t1)} K. State 2: {sig4(r.p2)} kPa, {sig4(r.v2)} m³, {sig4(r.t2)} K.
          </T>
          <View accessible accessibilityRole="image" accessibilityLabel={`Pressure against volume: from ${sig4(r.p1)} kPa at ${sig4(r.v1)} cubic metres to ${sig4(r.p2)} kPa at ${sig4(r.v2)} cubic metres. ${info.law}.`}>
            <Svg width={w} height={h}>
              <Line x1={36} y1={h - 26} x2={w - 12} y2={h - 26} stroke={c.border} strokeWidth={1} />
              <Line x1={36} y1={h - 26} x2={36} y2={10} stroke={c.border} strokeWidth={1} />
              <SvgText x={22} y={20} fontSize={12} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text} textAnchor="middle">
                P
              </SvgText>
              <SvgText x={w - 16} y={h - 8} fontSize={12} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text} textAnchor="middle">
                V
              </SvgText>
              <Polyline points={r.curve.map((q) => `${X(q.v)},${Y(q.p)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
              <Circle cx={s1.x} cy={s1.y} r={5} fill={c.card} stroke={c.text} strokeWidth={2} />
              <Circle cx={s2.x} cy={s2.y} r={5} fill={c.text} />
              <SvgText x={s1.x + 9} y={s1.y - 8} fontSize={12} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text}>
                1
              </SvgText>
              <SvgText x={s2.x + 9} y={s2.y - 8} fontSize={12} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text}>
                2
              </SvgText>
            </Svg>
          </View>
          <T variant="caption" tone="muted">
            {info.name}: {info.law}. The sketch shows the shape of the path; its axes are not to scale from zero.
          </T>
        </Stack>
      </Card>

      <Card>
        <Stack gap={space.xs}>
          <T variant="h3">Working</T>
          <T variant="caption" tone="muted">
            {a.gas.name}: R = {a.gas.R}, cv = {a.gas.cv}, cp = {sig4(r.cp)} kJ/kg·K, γ = {sig4(r.gamma)}
          </T>
          {r.steps.map((s, i) => (
            <T key={i} variant="small" testID="thermo-step">
              {i + 1}. {s}
            </T>
          ))}
          <T variant="caption" tone="faint">
            Work done by the gas is positive, and heat supplied to the gas is positive. A closed system, an ideal gas and constant specific heats are assumed. For °C, add 273.15 to get K.
          </T>
        </Stack>
      </Card>
    </>
  );
}

function CycleTab() {
  const [cycle, setCycle] = useState<Cycle>('carnot');
  const [th, setTh] = useState('800');
  const [tl, setTl] = useState('300');
  const [r, setR] = useState('8');
  const [rc, setRc] = useState('2');
  const [gamma, setGamma] = useState('1.4');
  const out = cycle === 'carnot' ? carnot(num(th), num(tl)) : cycle === 'otto' ? otto(num(r), num(gamma)) : diesel(num(r), num(rc), num(gamma));
  const names: Record<Cycle, string> = { carnot: 'Carnot', otto: 'Otto', diesel: 'Diesel' };
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {(['carnot', 'otto', 'diesel'] as const).map((k) => (
              <Chip
                key={k}
                label={names[k]}
                selected={cycle === k}
                onPress={() => {
                  setCycle(k);
                  if (k === 'diesel' && r === '8') setR('18');
                  if (k === 'otto' && r === '18') setR('8');
                }}
                testID={`thermo-cycle-${k}`}
              />
            ))}
          </Row>
          {cycle === 'carnot' ? (
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Source temperature T_H (K)" value={th} onChangeText={setTh} keyboardType="decimal-pad" testID="thermo-th" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Sink temperature T_L (K)" value={tl} onChangeText={setTl} keyboardType="decimal-pad" testID="thermo-tl" />
              </View>
            </Row>
          ) : (
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Compression ratio r" value={r} onChangeText={setR} keyboardType="decimal-pad" testID="thermo-r" />
              </View>
              {cycle === 'diesel' ? (
                <View style={{ flex: 1, minWidth: 110 }}>
                  <Input label="Cut-off ratio r_c" value={rc} onChangeText={setRc} keyboardType="decimal-pad" testID="thermo-rc" />
                </View>
              ) : null}
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="γ" value={gamma} onChangeText={setGamma} keyboardType="decimal-pad" testID="thermo-gamma" />
              </View>
            </Row>
          )}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          {'error' in out ? (
            <T variant="body" tone="danger" testID="thermo-cycle-error" accessibilityLiveRegion="polite">
              {out.error}
            </T>
          ) : (
            <>
              <T variant="h3" testID="thermo-efficiency" accessibilityLiveRegion="polite">
                {names[cycle]} efficiency = {sig4(out.efficiency * 100)}%
              </T>
              {out.steps.map((s, i) => (
                <T key={i} variant="small" testID="thermo-cycle-step">
                  {i + 1}. {s}
                </T>
              ))}
            </>
          )}
          <T variant="caption" tone="faint">
            {cycle === 'carnot' ? 'No engine between these two temperatures can do better. Temperatures must be in kelvin.' : 'Air-standard analysis: air as an ideal gas with constant specific heats, and every process reversible. A real engine is well below this.'}
          </T>
        </Stack>
      </Card>
    </>
  );
}

export default function ThermoLab() {
  const [tab, setTab] = useState<Tab>('process');
  return (
    <Screen title="Thermodynamics" subtitle="Ideal-gas processes with work, heat and entropy, and the efficiency of the Carnot, Otto and Diesel cycles." back>
      <Stack gap={space.md}>
        <Segmented<Tab>
          options={[
            { value: 'process', label: 'Gas process' },
            { value: 'cycle', label: 'Cycle efficiency' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'process' ? <ProcessTab /> : <CycleTab />}
        <PractiseLink topics="gaswork,cycle" />
      </Stack>
    </Screen>
  );
}
