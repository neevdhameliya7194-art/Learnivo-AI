import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRosette, showRosette, solveRosette, type RosetteKind, type RosetteResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: RosetteKind; ea: string; eb: string; ec: string; e: string; nu: string }[] = [
  { label: 'Steel plate, 0/45/90', kind: 'rect', ea: '60', eb: '135', ec: '264', e: '200', nu: '0.3' },
  { label: 'Delta rosette', kind: 'delta', ea: '40', eb: '980', ec: '330', e: '200', nu: '0.3' },
  { label: 'Aluminium bracket', kind: 'rect', ea: '-300', eb: '250', ec: '450', e: '70', nu: '0.33' },
  { label: 'Shaft in torsion', kind: 'rect', ea: '0', eb: '200', ec: '0', e: '200', nu: '0.3' },
];

const KINDS: { kind: RosetteKind; label: string }[] = [
  { kind: 'rect', label: 'Rectangular 0° / 45° / 90°' },
  { kind: 'delta', label: 'Delta 0° / 60° / 120°' },
];

const s4 = showRosette;
const rad = (d: number) => (d * Math.PI) / 180;

/** The three gauges with the ε1 direction, and Mohr's circle of strain with each gauge's point on it. */
function RosettePicture({ r, width }: { r: RosetteResult; width: number }) {
  const { c } = useTheme();
  const gaugeColors = [c.secondary, c.warning, c.danger];
  // Left: the rosette.
  const size = Math.min(170, Math.max(130, width * 0.42));
  const cx = size / 2;
  const cy = size / 2 + 6;
  const arm = size / 2 - 26;
  // Right (or below on a narrow screen): Mohr's circle of strain, γ/2 drawn positive downward.
  const side = width >= 2 * size + 20;
  const mw = side ? width - size - 12 : width;
  const mh = 190;
  const ox = side ? size + 12 : 0;
  const oy = side ? 0 : size + 14;
  const lo = Math.min(r.e2, 0);
  const hi = Math.max(r.e1, 0);
  const span = Math.max(hi - lo, 2 * r.radius, 1e-9);
  const scale = Math.min((mw - 40) / span, (mh - 40) / Math.max(2 * r.radius, 1e-9));
  const x = (v: number) => ox + 20 + (v - lo) * scale + (mw - 40 - (hi - lo) * scale) / 2;
  const mid = oy + mh / 2;
  const y = (g: number) => mid + g * scale;
  const dir = (deg: number, len: number) => ({ x: cx + len * Math.cos(rad(deg)), y: cy - len * Math.sin(rad(deg)) });
  const p1 = r.thetaP === null ? null : [dir(r.thetaP, arm + 14), dir(r.thetaP + 180, arm + 14)];
  return (
    <Svg width={width} height={side ? Math.max(size + 12, mh) : size + 14 + mh}>
      <G>
        <Rect x={6} y={14} width={size - 12} height={size - 12} fill={c.accent} fillOpacity={0.06} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={cx} y1={cy} x2={cx + arm + 14} y2={cy} stroke={c.textFaint} strokeWidth={1} strokeDasharray="3 3" />
        <SvgText x={cx + arm + 10} y={cy + 14} fontSize={10} textAnchor="end" fill={c.text}>
          x
        </SvgText>
        {p1 ? <Line x1={p1[0]!.x} y1={p1[0]!.y} x2={p1[1]!.x} y2={p1[1]!.y} stroke={c.accent} strokeWidth={2.5} strokeDasharray="6 4" /> : null}
        {r.gauges.map((g, i) => {
          const a = dir(g.angle, 10);
          const b = dir(g.angle, arm);
          const t = dir(g.angle, arm + 10);
          return (
            <G key={g.name}>
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={gaugeColors[i]} strokeWidth={7} strokeOpacity={0.55} />
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.text} strokeWidth={1} />
              <SvgText x={t.x} y={t.y + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                {g.name}
              </SvgText>
            </G>
          );
        })}
        <Circle cx={cx} cy={cy} r={3} fill={c.text} />
        <SvgText x={cx} y={10} fontSize={10} textAnchor="middle" fill={c.text}>
          {r.thetaP === null ? 'every direction principal' : `ε1 at ${s4(r.thetaP)}°`}
        </SvgText>
      </G>
      <G>
        <Line x1={ox + 6} y1={mid} x2={ox + mw - 6} y2={mid} stroke={c.textFaint} strokeWidth={1.5} />
        <Line x1={x(0)} y1={oy + 8} x2={x(0)} y2={oy + mh - 8} stroke={c.textFaint} strokeWidth={1.5} />
        <Circle cx={x(r.centre)} cy={mid} r={Math.max(1.5, r.radius * scale)} fill={c.accent} fillOpacity={0.1} stroke={c.accent} strokeWidth={2.5} />
        {r.gauges.map((g, i) => (
          <G key={g.name}>
            <Line x1={x(r.centre)} y1={mid} x2={x(g.strain)} y2={y(g.halfShear)} stroke={gaugeColors[i]} strokeWidth={1.5} />
            <Circle cx={x(g.strain)} cy={y(g.halfShear)} r={5} fill={gaugeColors[i]} stroke={c.card} strokeWidth={1.5} />
            <SvgText x={x(g.strain) + 7} y={y(g.halfShear) - 6} fontSize={10} fontWeight="700" fill={c.text}>
              {g.name}
            </SvgText>
          </G>
        ))}
        <Circle cx={x(r.e1)} cy={mid} r={5} fill={c.accent} stroke={c.card} strokeWidth={1.5} />
        <Circle cx={x(r.e2)} cy={mid} r={5} fill={c.accent} stroke={c.card} strokeWidth={1.5} />
        <SvgText x={x(r.e1)} y={mid + 16} fontSize={10} textAnchor="middle" fill={c.text}>
          ε1
        </SvgText>
        <SvgText x={x(r.e2)} y={mid + 16} fontSize={10} textAnchor="middle" fill={c.text}>
          ε2
        </SvgText>
        <SvgText x={ox + mw - 6} y={mid - 6} fontSize={10} textAnchor="end" fill={c.text}>
          ε (µε)
        </SvgText>
        <SvgText x={x(0) + 4} y={oy + mh - 10} fontSize={10} fill={c.text}>
          γ/2 ↓
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RosetteLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<RosetteKind>(e0.kind);
  const [ea, setEa] = useState(e0.ea);
  const [eb, setEb] = useState(e0.eb);
  const [ec, setEc] = useState(e0.ec);
  const [e, setE] = useState(e0.e);
  const [nu, setNu] = useState(e0.nu);
  const [width, setWidth] = useState(320);
  const parsed = parseRosette(kind, ea, eb, ec, e, nu);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RosetteResult>(() => solveRosette(parseRosette(e0.kind, e0.ea, e0.eb, e0.ec, e0.e, e0.nu).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRosette(parsed.values));
  const r = last;
  const angles = kind === 'rect' ? ['0°', '45°', '90°'] : ['0°', '60°', '120°'];
  const field = (label: string, value: string, set: (x: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 100 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Rosette strain gauges" subtitle="Three strain gauge readings turned into principal strains, their direction and the principal stresses." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={kind === x.kind && ea === x.ea && eb === x.eb && ec === x.ec && e === x.e && nu === x.nu}
                  onPress={() => {
                    setKind(x.kind);
                    setEa(x.ea);
                    setEb(x.eb);
                    setEc(x.ec);
                    setE(x.e);
                    setNu(x.nu);
                  }}
                  testID={`sr-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.kind} label={k.label} selected={kind === k.kind} onPress={() => setKind(k.kind)} testID={`sr-kind-${k.kind}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field(`Gauge a at ${angles[0]} (µε)`, ea, setEa, 'sr-a')}
              {field(`Gauge b at ${angles[1]} (µε)`, eb, setEb, 'sr-b')}
              {field(`Gauge c at ${angles[2]} (µε)`, ec, setEc, 'sr-c')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Young’s modulus E (GPa)', e, setE, 'sr-e')}
              {field('Poisson’s ratio ν', nu, setNu, 'sr-nu')}
            </Row>
            <T variant="caption" tone="faint">
              Gauge a lies along the x axis; angles turn anticlockwise. Tension is positive; 1 µε is a stretch of one millionth.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sr-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The rosette and Mohr’s circle of strain</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Three gauges at ${angles.join(', ')} reading ${s4(r.input.ea)}, ${s4(r.input.eb)} and ${s4(r.input.ec)} microstrain. Mohr's circle of strain with centre ${s4(r.centre)} and radius ${s4(r.radius)} microstrain: ε1 = ${s4(r.e1)}, ε2 = ${s4(r.e2)}${r.thetaP === null ? '' : `, with ε1 at ${s4(r.thetaP)} degrees from gauge a`}.`}
            >
              <RosettePicture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label={`Gauge a: ${s4(r.input.ea)} µε`} />
              <LegendItem color={c.warning} mark="━" label={`Gauge b: ${s4(r.input.eb)} µε`} />
              <LegendItem color={c.danger} mark="━" label={`Gauge c: ${s4(r.input.ec)} µε`} />
              <LegendItem color={c.accent} mark="┅" label="ε1 direction and the principal strains" />
            </Row>
            <T variant="caption" tone="faint">
              On the circle each gauge sits at its own reading on the ε axis, turned 2θ from point a. γ/2 is drawn positive downward so turns match the rosette.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A strain gauge measures stretch in one direction only. Three directions are enough to find εx, εy and γxy, because ε(θ) = (εx + εy)/2 + (εx − εy)/2·cos 2θ + γxy/2·sin 2θ.'}</T>
            <T variant="small">{'Rectangular rosette: εx = εa, εy = εc, γxy = 2εb − εa − εc. Delta rosette: εy = (2εb + 2εc − εa)/3, γxy = 2(εb − εc)/√3. Then the principal strains are C ± R, exactly like Mohr’s circle for stress.'}</T>
            <T variant="small">{'Strains are not stresses: with Poisson’s effect σ1 = E(ε1 + νε2)/(1 − ν²). The principal strain and stress directions are the same in an isotropic material.'}</T>
            <T variant="caption" tone="faint">
              {'Linear elastic, isotropic material on a free surface (plane stress, σ3 = 0); small strains; gauge transverse sensitivity and temperature effects are ignored.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rosette" />
      </Stack>
    </Screen>
  );
}
