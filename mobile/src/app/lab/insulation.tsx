import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { insulationLoss, parseInsulation, showInsulation, solveInsulation, type InsulationResult, type InsulationShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; shape: InsulationShape; r1: string; t: string; k: string; h: string; ti: string; tinf: string }[] = [
  { label: 'Thin wire, plastic cover', shape: 'cylinder', r1: '1.5', t: '2', k: '0.15', h: '12', ti: '80', tinf: '30' },
  { label: 'Steam pipe, glass wool', shape: 'cylinder', r1: '50', t: '40', k: '0.04', h: '10', ti: '200', tinf: '25' },
  { label: 'Small sphere', shape: 'sphere', r1: '7', t: '10', k: '0.05', h: '10', ti: '60', tinf: '20' },
  { label: 'Chilled water line', shape: 'cylinder', r1: '10', t: '10', k: '0.04', h: '10', ti: '-10', tinf: '30' },
];

const SHAPES: { shape: InsulationShape; label: string }[] = [
  { shape: 'cylinder', label: 'Pipe or wire (cylinder)' },
  { shape: 'sphere', label: 'Sphere' },
];

const s4 = showInsulation;

/** A cross-section of the insulated pipe, and the heat flow against outer radius. */
function InsulationPicture({ r, width }: { r: InsulationResult; width: number }) {
  const { c } = useTheme();
  const { r1 } = r.input;
  // Cross-section, scaled so the outer radius fits.
  const box = Math.min(150, Math.max(110, width * 0.36));
  const side = width >= box + 220;
  const cx = box / 2;
  const cy = box / 2 + 6;
  const k = (box / 2 - 12) / Math.max(r.r2, r1);
  // Heat flow against outer radius, from r1 to past the break-even or critical radius.
  const px = side ? box + 14 : 0;
  const py = side ? 0 : box + 18;
  const pw = side ? width - box - 14 : width;
  const ph = 170;
  const left = px + 44;
  const top = py + 18;
  const plotW = pw - 44 - 10;
  const plotH = ph - 50;
  // A far-off break-even radius (metres for a thin wire) would squash the peak, so the axis stops near 6 r_c.
  const rMax = Math.max(r.r2, Math.min(r.breakEven ?? 0, 6 * Math.max(r.rc, r1)), r.rc, r1) * 1.25 + 1e-9;
  const sign = Math.sign(r.qBare) || 1;
  const pts: { x: number; q: number }[] = [];
  for (let i = 0; i <= 100; i++) {
    const x = r1 + ((rMax - r1) * i) / 100;
    pts.push({ x, q: sign * insulationLoss(r.input, x) });
  }
  const qHi = Math.max(...pts.map((p) => p.q)) * 1.1;
  const qLo = Math.min(...pts.map((p) => p.q), 0);
  const X = (x: number) => left + ((x - r1) / (rMax - r1)) * plotW;
  const Y = (q: number) => top + plotH - ((q - qLo) / (qHi - qLo)) * plotH;
  // Where insulation is worse than bare: from r1 to the break-even radius, or everywhere if it never pays back.
  const worse = r.rc <= r1 ? 0 : r.breakEven === null ? plotW : Math.min(X(r.breakEven), left + plotW) - left;
  const mark = (x: number, color: string, key: string) => <Circle key={key} cx={X(x)} cy={Y(sign * insulationLoss(r.input, x))} r={4.5} fill={color} stroke={c.card} strokeWidth={1.5} />;
  return (
    <Svg width={width} height={side ? Math.max(box + 12, ph) : box + 18 + ph}>
      <G>
        <Circle cx={cx} cy={cy} r={r.r2 * k + 6} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3 3" />
        <Circle cx={cx} cy={cy} r={r.r2 * k} fill={c.warning} fillOpacity={0.25} stroke={c.text} strokeWidth={1.2} />
        <Circle cx={cx} cy={cy} r={r1 * k} fill={c.danger} fillOpacity={0.35} stroke={c.text} strokeWidth={1.2} />
        {r.rc * k < box / 2 ? <Circle cx={cx} cy={cy} r={r.rc * k} fill="none" stroke={c.accent} strokeWidth={2} strokeDasharray="6 4" /> : null}
        <SvgText x={cx} y={10} fontSize={10} textAnchor="middle" fill={c.text}>
          {`r1 ${s4(r1)} → r2 ${s4(r.r2)} mm`}
        </SvgText>
        <SvgText x={cx} y={cy + 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`${s4(r.input.ti)} °C`}
        </SvgText>
        <SvgText x={cx} y={box + 8} fontSize={10} textAnchor="middle" fill={c.text}>
          {`air ${s4(r.input.tinf)} °C`}
        </SvgText>
      </G>
      <G>
        <Rect x={left} y={top} width={worse} height={plotH} fill={c.danger} fillOpacity={0.08} />
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={Y(0)} x2={left + plotW} y2={Y(0)} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={Y(sign * r.qBare)} x2={left + plotW} y2={Y(sign * r.qBare)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="4 3" />
        {r.rc > r1 && r.rc < rMax ? <Line x1={X(r.rc)} y1={top} x2={X(r.rc)} y2={top + plotH} stroke={c.accent} strokeWidth={1.5} strokeDasharray="6 4" /> : null}
        <Polyline points={pts.map((p) => `${X(p.x).toFixed(1)},${Y(p.q).toFixed(1)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
        {mark(r1, c.danger, 'bare')}
        {r.breakEven !== null && r.breakEven <= rMax ? mark(r.breakEven, c.textMuted, 'even') : null}
        {r.r2 <= rMax ? mark(r.r2, c.warning, 'now') : null}
        <SvgText x={left - 4} y={Y(sign * r.qBare) + 3} fontSize={9} textAnchor="end" fill={c.text}>
          {s4(Math.abs(r.qBare))}
        </SvgText>
        <SvgText x={left + 4} y={top - 6} fontSize={10} fill={c.text}>
          {r.input.shape === 'cylinder' ? '|Q| (W/m)' : '|Q| (W)'}
        </SvgText>
        <SvgText x={left + plotW} y={top + plotH + 16} fontSize={10} textAnchor="end" fill={c.text}>
          {`outer radius (mm), ${s4(r1)} to ${s4(rMax)}`}
        </SvgText>
        {r.rc > r1 && r.rc < rMax ? (
          <SvgText x={X(r.rc) + 4} y={top + 12} fontSize={10} fill={c.text}>
            {`r_c = ${s4(r.rc)}`}
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

export default function InsulationLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [shape, setShape] = useState<InsulationShape>(e0.shape);
  const [r1, setR1] = useState(e0.r1);
  const [t, setT] = useState(e0.t);
  const [k, setK] = useState(e0.k);
  const [h, setH] = useState(e0.h);
  const [ti, setTi] = useState(e0.ti);
  const [tinf, setTinf] = useState(e0.tinf);
  const [width, setWidth] = useState(320);
  const parsed = parseInsulation(shape, r1, t, k, h, ti, tinf);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InsulationResult>(() => solveInsulation(parseInsulation(e0.shape, e0.r1, e0.t, e0.k, e0.h, e0.ti, e0.tinf).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInsulation(parsed.values));
  const r = last;
  const per = r.input.shape === 'cylinder' ? 'W per metre' : 'W';
  const field = (label: string, value: string, set: (x: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Insulation and the critical radius" subtitle="When lagging a pipe, wire or sphere raises its heat loss, and how thick it must be to save heat." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={shape === x.shape && r1 === x.r1 && t === x.t && k === x.k && h === x.h && ti === x.ti && tinf === x.tinf}
                  onPress={() => {
                    setShape(x.shape);
                    setR1(x.r1);
                    setT(x.t);
                    setK(x.k);
                    setH(x.h);
                    setTi(x.ti);
                    setTinf(x.tinf);
                  }}
                  testID={`ins-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SHAPES.map((x) => (
                <Chip key={x.shape} label={x.label} selected={shape === x.shape} onPress={() => setShape(x.shape)} testID={`ins-shape-${x.shape}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Bare radius r1 (mm)', r1, setR1, 'ins-r1')}
              {field('Insulation thickness (mm)', t, setT, 'ins-t')}
              {field('Insulation k (W/m·K)', k, setK, 'ins-k')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Outside h (W/m²·K)', h, setH, 'ins-h')}
              {field('Surface Ti (°C)', ti, setTi, 'ins-ti')}
              {field('Air T∞ (°C)', tinf, setTinf, 'ins-tinf')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ins-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ins-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ins-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Heat flow against outer radius</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A cross-section with the bare radius ${s4(r.input.r1)} millimetres, insulation out to ${s4(r.r2)} millimetres and the critical radius ${s4(r.rc)} millimetres. A curve of heat flow against outer radius: bare ${s4(Math.abs(r.qBare))} ${per}, with insulation ${s4(Math.abs(r.q))} ${per}${r.rc > r.input.r1 ? `, peaking at ${s4(Math.abs(r.qMax))} at the critical radius` : ', falling all the way'}.`}
            >
              <InsulationPicture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="●" label="Bare surface" />
              <LegendItem color={c.warning} mark="●" label="With this insulation" />
              <LegendItem color={c.accent} mark="┅" label="Critical radius" />
              <LegendItem color={c.secondary} mark="━" label="Heat flow as the layer thickens" />
              {r.breakEven !== null ? <LegendItem color={c.textMuted} mark="●" label={`Break-even at ${s4(r.breakEven)} mm`} /> : null}
            </Row>
            <T variant="caption" tone="faint">
              The shaded band is where insulation makes things worse than bare. The dashed level line is the bare heat flow.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Insulation adds a conduction resistance that grows with thickness, but its larger outer surface lowers the convection resistance. Their sum is smallest, and the heat loss largest, at the critical radius.'}</T>
            <T variant="small">{'Cylinder: r_c = k/h. Sphere: r_c = 2k/h. Below r_c, a thin layer increases the loss; above it, every extra millimetre helps.'}</T>
            <T variant="small">{'That is why thin electric wires are cooled better by their plastic cover, while steam pipes (radius far above r_c for good insulation) are always helped by lagging.'}</T>
            <T variant="caption" tone="faint">
              {'Steady one-dimensional conduction; constant k and h (h really changes with diameter); radiation and the pipe wall’s own resistance ignored; the pipe surface is held at Ti.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="insulation" />
      </Stack>
    </Screen>
  );
}
