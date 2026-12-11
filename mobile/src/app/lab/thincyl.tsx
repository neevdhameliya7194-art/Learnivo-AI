import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseThin, showThin, solveThin, THIN_SHAPES, type ThinFields, type ThinResult, type ThinShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; shape: ThinShape; f: ThinFields };
const STEEL = { modulus: '200', poisson: '0.3' };
const EXAMPLES: Ex[] = [
  { label: 'Seamless boiler shell', shape: 'cylinder', f: { pressure: '2.5', diameter: '800', thickness: '10', length: '3', ...STEEL, allowable: '120', etaL: '1', etaC: '1' } },
  { label: 'Riveted tank', shape: 'cylinder', f: { pressure: '1.5', diameter: '1500', thickness: '12', length: '3', ...STEEL, allowable: '100', etaL: '0.8', etaC: '0.5' } },
  { label: 'Gas sphere', shape: 'sphere', f: { pressure: '1.2', diameter: '1000', thickness: '6', length: '3', ...STEEL, allowable: '120', etaL: '1', etaC: '1' } },
  { label: 'Welded sphere', shape: 'sphere', f: { pressure: '1.5', diameter: '2000', thickness: '10', length: '3', ...STEEL, allowable: '120', etaL: '0.75', etaC: '1' } },
  { label: 'Too thick to be thin', shape: 'cylinder', f: { pressure: '2.5', diameter: '100', thickness: '10', length: '3', ...STEEL, allowable: '120', etaL: '1', etaC: '1' } },
];
const keyOf = (shape: ThinShape, f: ThinFields) => JSON.stringify([shape, f]);

/** Cross-section with the pressure pushing out and the wall stress holding it in, then the stresses against the allowable. */
function Picture({ r, width }: { r: ThinResult; width: number }) {
  const { c } = useTheme();
  const height = 210;
  const cx = 82;
  const cy = 100;
  const R = 58;
  // Draw the wall thicker than to scale so it can be seen, but keep its proportion within limits.
  const wall = Math.min(14, Math.max(3, (r.input.thickness / r.input.diameter) * 2 * R * 4));
  const arrows = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + Math.PI / 8);
  // Bars on the right.
  const left = 180;
  const labelW = 32;
  const x0 = left + labelW;
  const x1 = width - 12;
  const rows = [
    { label: r.input.shape === 'sphere' ? 'σ' : 'σh', v: r.hoop, color: c.accent },
    ...(r.input.shape === 'cylinder' ? [{ label: 'σl', v: r.longitudinal, color: c.secondary }] : []),
    { label: 'τmax', v: r.shearMax, color: c.warning },
  ];
  const vmax = Math.max(r.input.allowable, ...rows.map((x) => x.v)) * 1.15;
  const bx = (v: number) => x0 + (v / vmax) * Math.max(10, x1 - x0);
  const barTop = 34;
  const gap = 46;
  return (
    <Svg width={width} height={height}>
      <G>
        {/* Wall of the shell */}
        <Circle cx={cx} cy={cy} r={R + wall / 2} stroke={c.text} strokeOpacity={0.55} strokeWidth={wall} fill="none" />
        <Circle cx={cx} cy={cy} r={R - 2} fill={c.accent} fillOpacity={0.12} />
        {/* Internal pressure pushes outwards */}
        {arrows.map((a, i) => {
          const xA = cx + Math.cos(a) * 18;
          const yA = cy + Math.sin(a) * 18;
          const xB = cx + Math.cos(a) * (R - 8);
          const yB = cy + Math.sin(a) * (R - 8);
          const h1 = a + Math.PI - 0.4;
          const h2 = a + Math.PI + 0.4;
          return (
            <G key={i}>
              <Line x1={xA} y1={yA} x2={xB} y2={yB} stroke={c.secondary} strokeWidth={1.8} />
              <Path d={`M${xB},${yB} L${xB + Math.cos(h1) * 6},${yB + Math.sin(h1) * 6} M${xB},${yB} L${xB + Math.cos(h2) * 6},${yB + Math.sin(h2) * 6}`} stroke={c.secondary} strokeWidth={1.8} />
            </G>
          );
        })}
        <SvgText x={cx} y={cy + 4} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
          {`p = ${showThin(r.input.pressure)}`}
        </SvgText>
        {/* Hoop stress acts along the wall: arrows tangent at the top and bottom */}
        {[-1, 1].map((s) => {
          const y = cy + s * (R + wall + 8);
          return (
            <G key={s}>
              <Line x1={cx - 30} y1={y} x2={cx + 30} y2={y} stroke={c.accent} strokeWidth={2.5} />
              <Path d={`M${cx + 30},${y} l-7,-4 M${cx + 30},${y} l-7,4 M${cx - 30},${y} l7,-4 M${cx - 30},${y} l7,4`} stroke={c.accent} strokeWidth={2.5} />
            </G>
          );
        })}
        <SvgText x={cx} y={height - 8} fontSize={10} fill={c.text} textAnchor="middle">
          {`d = ${showThin(r.input.diameter)} mm, t = ${showThin(r.input.thickness)} mm`}
        </SvgText>
      </G>
      <G>
        <SvgText x={left} y={16} fontSize={10} fill={c.text}>
          Stress (MPa)
        </SvgText>
        {rows.map((row, i) => {
          const y = barTop + i * gap;
          return (
            <G key={row.label}>
              <SvgText x={left} y={y + 15} fontSize={11} fill={c.text}>
                {row.label}
              </SvgText>
              <Rect x={x0} y={y} width={Math.max(1, bx(row.v) - x0)} height={22} fill={row.color} fillOpacity={0.3} stroke={row.color} strokeWidth={1.5} />
              <SvgText x={x0 + 4} y={y + 15} fontSize={11} fill={c.text} fontWeight="bold">
                {showThin(row.v)}
              </SvgText>
            </G>
          );
        })}
        <Line x1={bx(r.input.allowable)} y1={barTop - 8} x2={bx(r.input.allowable)} y2={barTop + rows.length * gap - 14} stroke={c.danger} strokeWidth={2} strokeDasharray="4 3" />
        <SvgText x={Math.min(bx(r.input.allowable), x1)} y={barTop + rows.length * gap} fontSize={10} fill={c.text} textAnchor="end">
          {`allowed ${showThin(r.input.allowable)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ThinCylinderLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [shape, setShape] = useState<ThinShape>(e0.shape);
  const [f, setF] = useState<ThinFields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseThin(shape, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ThinResult>(() => solveThin(parseThin(e0.shape, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveThin(parsed.values));
  const r = last;
  const field = (key: keyof ThinFields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 140 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="decimal-pad" testID={`tc-${key}`} />
    </View>
  );
  const cyl = r.input.shape === 'cylinder';

  return (
    <Screen title="Thin cylinders and spheres" subtitle="Hoop and longitudinal stress in a pressure vessel, joint efficiency, changes in diameter, length and volume, and the thickness needed." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keyOf(shape, f) === keyOf(e.shape, e.f)}
                  onPress={() => {
                    setShape(e.shape);
                    setF(e.f);
                  }}
                  testID={`tc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {THIN_SHAPES.map((s) => (
                <Chip key={s.id} label={s.name} selected={shape === s.id} onPress={() => setShape(s.id)} testID={`tc-shape-${s.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('pressure', 'Internal pressure p (MPa)')}
              {field('diameter', 'Internal diameter d (mm)')}
              {field('thickness', 'Wall thickness t (mm)')}
              {shape === 'cylinder' ? field('length', 'Length L (m)') : null}
            </Row>
            <Row wrap gap={space.sm}>
              {field('modulus', 'Young’s modulus E (GPa)')}
              {field('poisson', 'Poisson’s ratio ν')}
              {field('allowable', 'Allowable stress (MPa)')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('etaL', shape === 'sphere' ? 'Joint efficiency η' : 'Longitudinal joint ηl')}
              {shape === 'cylinder' ? field('etaC', 'Circumferential joint ηc') : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'1 MPa = 1 N/mm². The longitudinal joint carries the hoop stress and the circumferential joint the longitudinal stress, so each efficiency divides its own stress.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" testID="tc-treq">
              {`Least thickness for ${showThin(r.input.allowable)} MPa: ${showThin(r.tRequired)} mm`}
            </T>
            <Stack gap={space.xs}>
              {r.steps.map((s, i) => (
                <T key={i} variant="small" testID="tc-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Pressure, wall stress and the allowed limit</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Cross-section of the ${cyl ? 'cylinder' : 'sphere'} with the internal pressure of ${showThin(r.input.pressure)} MPa pushing out. Bars: ${cyl ? `hoop stress ${showThin(r.hoop)}, longitudinal stress ${showThin(r.longitudinal)}` : `stress ${showThin(r.hoop)}`}, largest shear ${showThin(r.shearMax)} MPa, against the allowed ${showThin(r.input.allowable)} MPa.`}
            >
              <Picture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="→" label="Internal pressure" />
              <LegendItem color={c.accent} mark="↔" label={cyl ? 'Hoop stress σh' : 'Wall stress σ'} />
              {cyl ? <LegendItem color={c.secondary} mark="■" label="Longitudinal stress σl" /> : null}
              <LegendItem color={c.warning} mark="■" label="Largest shear τmax" />
              <LegendItem color={c.danger} mark="┊" label="Allowable stress" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Cylinder: hoop σh = pd/2t, longitudinal σl = pd/4t, so a cylinder bursts along its length first. Sphere: σ = pd/4t in every direction, half the cylinder’s hoop stress, so a sphere needs half the thickness.'}</T>
            <T variant="small">{'Strains: εh = (σh − νσl)/E, εl = (σl − νσh)/E; volumetric strain 2εh + εl = (pd/4tE)(5 − 4ν) for a cylinder and 3σ(1 − ν)/E for a sphere. δV = εv·V.'}</T>
            <T variant="small">{'Joint efficiency η lowers the strength at a riveted or welded seam, so the stress there is divided by η. The thickness must satisfy both joints.'}</T>
            <T variant="caption" tone="faint">
              {'Thin shells only (d/t of 20 or more): stress is taken as uniform through the wall and the radial stress is ignored. Thick cylinders (Lamé), wire-wound cylinders, external pressure and buckling, and corrosion allowance are not covered. Strains use the stress in the solid plate. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="thincyl" />
      </Stack>
    </Screen>
  );
}
