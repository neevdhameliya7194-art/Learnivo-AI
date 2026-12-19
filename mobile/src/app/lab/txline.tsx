import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtCx, fmtPolar, fmtTxLine, parseTxLine, solveTxLine, TXLINE_MODELS, type TxCx, type TxLineResult, type TxModel } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  model: TxModel;
  kv: string;
  mw: string;
  pf: string;
  lead: boolean;
  r: string;
  x: string;
  b: string;
}

const EXAMPLES: Example[] = [
  { label: '33 kV short line', model: 'short', kv: '33', mw: '10', pf: '0.8', lead: false, r: '5', x: '20', b: '' },
  { label: '132 kV, nominal-π', model: 'pi', kv: '132', mw: '50', pf: '0.8', lead: false, r: '20', x: '52', b: '315' },
  { label: 'Same line, nominal-T', model: 'tee', kv: '132', mw: '50', pf: '0.8', lead: false, r: '20', x: '52', b: '315' },
  { label: '220 kV, leading load', model: 'pi', kv: '220', mw: '100', pf: '0.9', lead: true, r: '15', x: '80', b: '560' },
];

const MODELS: TxModel[] = ['short', 'pi', 'tee'];
const f = fmtTxLine;

/** Capacitor to neutral drawn downward from (x, y). */
function Cap({ x, y, color, label }: { x: number; y: number; color: string; label: string }) {
  return (
    <G>
      <Line x1={x} y1={y} x2={x} y2={y + 16} stroke={color} strokeWidth={1.5} />
      <Line x1={x - 9} y1={y + 16} x2={x + 9} y2={y + 16} stroke={color} strokeWidth={2} />
      <Line x1={x - 9} y1={y + 21} x2={x + 9} y2={y + 21} stroke={color} strokeWidth={2} />
      <Line x1={x} y1={y + 21} x2={x} y2={y + 36} stroke={color} strokeWidth={1.5} />
      <SvgText x={x + 12} y={y + 22} fontSize={9} fill={color}>
        {label}
      </SvgText>
    </G>
  );
}

/** Series impedance box from x1 to x2 on the wire at y. */
function ZBox({ x1, x2, y, color, label }: { x1: number; x2: number; y: number; color: string; label: string }) {
  return (
    <G>
      <Rect x={x1} y={y - 8} width={x2 - x1} height={16} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={1.5} />
      <SvgText x={(x1 + x2) / 2} y={y - 12} fontSize={9} textAnchor="middle" fill={color}>
        {label}
      </SvgText>
    </G>
  );
}

/** The per-phase equivalent circuit of the chosen model. */
function Model({ r, width }: { r: TxLineResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const y = 34;
  const gy = 70;
  const l = 30;
  const rt = w - 30;
  const m = r.input.model;
  const z = `${f(r.input.r)} + j${f(r.input.x)} Ω`;
  return (
    <Svg width={w} height={98}>
      <Line x1={l} y1={y} x2={rt} y2={y} stroke={c.text} strokeWidth={1.5} />
      <Line x1={l} y1={gy} x2={rt} y2={gy} stroke={c.text} strokeWidth={1.5} />
      {m === 'tee' ? (
        <G>
          <ZBox x1={l + 30} x2={w / 2 - 20} y={y} color={c.accent} label="Z/2" />
          <ZBox x1={w / 2 + 20} x2={rt - 30} y={y} color={c.accent} label="Z/2" />
          <Cap x={w / 2} y={y} color={c.secondary} label="Y" />
        </G>
      ) : (
        <ZBox x1={w / 2 - 50} x2={w / 2 + 50} y={y} color={c.accent} label={`Z = ${z}`} />
      )}
      {m === 'pi' ? (
        <G>
          <Cap x={l + 30} y={y} color={c.secondary} label="Y/2" />
          <Cap x={rt - 30} y={y} color={c.secondary} label="Y/2" />
        </G>
      ) : null}
      <SvgText x={l} y={y - 8} fontSize={10} fontWeight="bold" fill={c.text}>
        Vs
      </SvgText>
      <SvgText x={rt} y={y - 8} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
        Vr
      </SvgText>
      <SvgText x={w / 2} y={gy + 16} fontSize={9} textAnchor="middle" fill={c.text}>
        {m === 'tee' ? `Z = ${z}, neutral` : 'neutral'}
      </SvgText>
    </Svg>
  );
}

/** Phasors from the origin: voltages to one scale, currents to another. */
function Phasors({ r, width }: { r: TxLineResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const ox = 24;
  const reach = w - ox - 34;
  const vMax = Math.max(Math.hypot(...r.vs), Math.hypot(...r.vr));
  const iMax = Math.max(r.isMag, Math.hypot(...r.ir));
  const arrows: { p: TxCx; k: number; color: string; name: string; dash?: string }[] = [
    { p: r.vr, k: reach / vMax, color: c.accent, name: 'Vr' },
    { p: r.vs, k: reach / vMax, color: c.accent, name: 'Vs', dash: '5 3' },
    { p: r.ir, k: (0.75 * reach) / iMax, color: c.secondary, name: 'Ir' },
    { p: r.is, k: (0.75 * reach) / iMax, color: c.secondary, name: 'Is', dash: '5 3' },
  ];
  // The height fits the phasors: room above the axis for the highest tip and below for the lowest.
  const up = Math.max(0, ...arrows.map((a) => a.p[1] * a.k));
  const down = Math.max(0, ...arrows.map((a) => -a.p[1] * a.k));
  const oy = up + 22;
  const h = up + down + 44;
  return (
    <Svg width={w} height={h}>
      <Line x1={ox} y1={oy} x2={w - 8} y2={oy} stroke={c.border} strokeWidth={1} />
      <Line x1={ox} y1={6} x2={ox} y2={h - 6} stroke={c.border} strokeWidth={1} />
      {arrows.map((a) => {
        const x = ox + a.p[0] * a.k;
        const y = oy - a.p[1] * a.k;
        const ang = Math.atan2(oy - y, x - ox);
        const hx = (t: number) => x - 8 * Math.cos(ang + t);
        const hy = (t: number) => y + 8 * Math.sin(ang + t);
        return (
          <G key={a.name}>
            <Line x1={ox} y1={oy} x2={x} y2={y} stroke={a.color} strokeWidth={2} strokeDasharray={a.dash} />
            <Path d={`M ${x},${y} L ${hx(0.4)},${hy(0.4)} M ${x},${y} L ${hx(-0.4)},${hy(-0.4)}`} stroke={a.color} strokeWidth={2} />
            <SvgText x={x + 4} y={y + (a.dash ? -6 : 14)} fontSize={10} fontWeight="bold" fill={c.text}>
              {a.name}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function TxLineLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [model, setModel] = useState<TxModel>(e0.model);
  const [kv, setKv] = useState(e0.kv);
  const [mw, setMw] = useState(e0.mw);
  const [pf, setPf] = useState(e0.pf);
  const [lead, setLead] = useState(e0.lead);
  const [rr, setR] = useState(e0.r);
  const [x, setX] = useState(e0.x);
  const [b, setB] = useState(e0.b);
  const [width, setWidth] = useState(320);
  const parsed = parseTxLine(model, kv, mw, pf, lead, rr, x, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TxLineResult>(() => solveTxLine(parseTxLine(e0.model, e0.kv, e0.mw, e0.pf, e0.lead, e0.r, e0.x, e0.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTxLine(parsed.values));
  const r = last;
  // C is tiny in siemens, so the table shows it in µS to stay narrow on a phone.
  const cMicro: TxCx = [r.c[0] * 1e6, r.c[1] * 1e6];
  const load = (e: Example) => {
    setModel(e.model);
    setKv(e.kv);
    setMw(e.mw);
    setPf(e.pf);
    setLead(e.lead);
    setR(e.r);
    setX(e.x);
    setB(e.b);
  };

  return (
    <Screen title="Transmission line performance" subtitle="A three-phase line as a short, nominal-π or nominal-T circuit: ABCD constants, sending-end voltage and current, regulation and efficiency." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={model === e.model && kv === e.kv && mw === e.mw && pf === e.pf && lead === e.lead && rr === e.r && x === e.x && b === e.b} onPress={() => load(e)} testID={`tl-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODELS.map((m) => (
                <Chip key={m} label={TXLINE_MODELS[m].name} selected={model === m} onPress={() => setModel(m)} testID={`tl-model-${m}`} />
              ))}
            </Row>
            <Input label="Receiving-end line voltage (kV)" value={kv} onChangeText={setKv} keyboardType="decimal-pad" testID="tl-kv" />
            <Input label="Load (MW, three-phase)" value={mw} onChangeText={setMw} keyboardType="decimal-pad" testID="tl-mw" />
            <Input label="Load power factor" value={pf} onChangeText={setPf} keyboardType="decimal-pad" testID="tl-pf" />
            <Row wrap gap={space.xs}>
              <Chip label="Lagging" selected={!lead} onPress={() => setLead(false)} testID="tl-lag" />
              <Chip label="Leading" selected={lead} onPress={() => setLead(true)} testID="tl-lead" />
            </Row>
            <Input label="Resistance per phase R (Ω)" value={rr} onChangeText={setR} keyboardType="decimal-pad" testID="tl-r" />
            <Input label="Reactance per phase X (Ω)" value={x} onChangeText={setX} keyboardType="decimal-pad" testID="tl-x" />
            {model !== 'short' ? <Input label="Total shunt susceptance per phase B (µS)" value={b} onChangeText={setB} keyboardType="decimal-pad" testID="tl-b" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="tl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`1. ${TXLINE_MODELS[r.input.model].name} circuit, per phase`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${TXLINE_MODELS[r.input.model].name} equivalent circuit: ${TXLINE_MODELS[r.input.model].abcd}.`}
              style={{ alignItems: 'center' }}
            >
              <Model r={r} width={width} />
            </View>
            <T variant="small">{TXLINE_MODELS[r.input.model].abcd}</T>
            <MonoTable
              label="ABCD constants"
              header={['', 'Rectangular', 'Polar']}
              rows={[
                ['A', fmtCx(r.a), fmtPolar(r.a)],
                ['B (Ω)', fmtCx(r.bb), fmtPolar(r.bb)],
                ['C (µS)', fmtCx(cMicro), fmtPolar(cMicro)],
                ['D', fmtCx(r.d), fmtPolar(r.d)],
              ]}
              testID="tl-abcd"
            />
            <T variant="small" testID="tl-check">{`Check: AD − BC = ${fmtCx(r.det)}.`}</T>
            <T variant="h3">2. Sending end</T>
            <T variant="small" testID="tl-working">
              {`Vr = ${fmtPolar(r.vr)} kV per phase, Ir = ${fmtPolar(r.ir)} A. Vs = A·Vr + B·Ir = ${fmtPolar(r.vs)} kV per phase (${f(r.vsLine)} kV line). Is = C·Vr + D·Ir = ${fmtPolar(r.is)} A.`}
            </T>
            <T variant="small" testID="tl-power">
              {`Sending power ${f(r.ps)} MW and ${f(r.qs)} Mvar; loss ${f(r.loss)} MW; efficiency ${f(r.input.mw)}/${f(r.ps)} = ${f(r.efficiency)}%. No-load receiving voltage |Vs|/|A| = ${f(r.vrNoLoad)} kV, so regulation = (${f(r.vrNoLoad)} − ${f(r.input.kv)})/${f(r.input.kv)} = ${f(r.regulation)}%.`}
            </T>
            <T variant="h3">3. Phasor diagram</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Phasors: Vr ${fmtPolar(r.vr)} kV, Vs ${fmtPolar(r.vs)} kV, Ir ${fmtPolar(r.ir)} A, Is ${fmtPolar(r.is)} A.`}
              style={{ alignItems: 'center' }}
            >
              <Phasors r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="voltages (Vs dashed)" />
              <LegendItem color={c.secondary} mark="→" label="currents, own scale (Is dashed)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Short lines (up to about 80 km) ignore the shunt capacitance; medium lines (about 80 to 250 km) lump it as nominal-π or nominal-T. Every model satisfies AD − BC = 1, and A = D because the line is symmetrical.'}</T>
            <T variant="small">{'Regulation compares the receiving voltage at no load, |Vs|/|A|, with the full-load value. A lagging load gives a large positive regulation; a leading load can make it negative. With |A| < 1, a lightly loaded long line lets the receiving voltage rise above the sending voltage: the Ferranti effect.'}</T>
            <T variant="small">{'Efficiency is the received power over the sending power; the difference is the I²R loss in the series resistance.'}</T>
            <T variant="caption" tone="faint">{'Balanced three-phase, per-phase star equivalent, lumped constants. Long lines (over about 250 km) need the distributed model with cosh and sinh, which this lab does not cover. The phasor diagram draws voltages and currents to separate scales.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="txline" />
      </Stack>
    </Screen>
  );
}
