import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { JET_MOTIONS, JET_SHAPES, jetEfficiency, parseJet, showJet, solveJet, type JetMotion, type JetResult, type JetShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { d: string; v: string; u: string; angle: string };
type Ex = { label: string; shape: JetShape; motion: JetMotion; f: Fields };
const EXAMPLES: Ex[] = [
  { label: 'Fixed flat plate', shape: 'flat', motion: 'still', f: { d: '75', v: '20', u: '8', angle: '180' } },
  { label: 'One plate moving', shape: 'flat', motion: 'single', f: { d: '75', v: '20', u: '8', angle: '180' } },
  { label: 'Series of plates', shape: 'flat', motion: 'series', f: { d: '75', v: '20', u: '8', angle: '180' } },
  { label: 'Vane turning it back', shape: 'curved', motion: 'still', f: { d: '50', v: '25', u: '10', angle: '180' } },
  { label: 'Pelton-like wheel', shape: 'curved', motion: 'series', f: { d: '100', v: '40', u: '20', angle: '165' } },
];

/** The jet striking the plate or vane, the water leaving it, the force and the plate's motion. */
function Sketch({ r, width }: { r: JetResult; width: number }) {
  const { c } = useTheme();
  const height = 170;
  const cy = 85;
  const px = Math.min(width * 0.62, width - 90);
  const theta = (r.input.angle * Math.PI) / 180;
  const flat = r.input.shape === 'flat';
  // Outgoing streams: turned through theta, above and below.
  const len = 62;
  const out = [1, -1].map((s) => ({ x: px + Math.cos(theta) * len, y: cy - s * Math.sin(theta) * len - (flat ? 0 : s * 8) }));
  const moving = r.input.motion !== 'still';
  return (
    <Svg width={width} height={height}>
      <G>
        <Rect x={10} y={cy - 9} width={px - 16} height={18} fill={c.accent} fillOpacity={0.35} />
        <Polygon points={`${px - 6},${cy} ${px - 20},${cy - 9} ${px - 20},${cy + 9}`} fill={c.accent} />
        <SvgText x={18} y={cy - 16} fontSize={11} fill={c.text}>
          {`V = ${showJet(r.input.v)} m/s, d = ${showJet(r.input.d)} mm`}
        </SvgText>
        {out.map((p, i) => (
          <Line key={i} x1={px} y1={cy + (i === 0 ? -10 : 10)} x2={p.x} y2={p.y} stroke={c.accent} strokeWidth={6} strokeOpacity={0.55} strokeLinecap="round" />
        ))}
        {flat ? (
          <Rect x={px} y={cy - 58} width={8} height={116} fill={c.secondary} />
        ) : (
          <Path d={`M ${px + 4} ${cy - 50} Q ${px + 34} ${cy} ${px + 4} ${cy + 50}`} stroke={c.secondary} strokeWidth={7} fill="none" />
        )}
        <Line x1={px + 40} y1={cy} x2={px + 78} y2={cy} stroke={c.warning} strokeWidth={3} />
        <Polygon points={`${px + 86},${cy} ${px + 76},${cy - 6} ${px + 76},${cy + 6}`} fill={c.warning} />
        <SvgText x={px + 44} y={cy - 8} fontSize={11} fill={c.text} fontWeight="bold">
          F
        </SvgText>
        {moving ? (
          <SvgText x={px - 4} y={height - 6} fontSize={11} fill={c.text} textAnchor="middle">
            {`u = ${showJet(r.input.u)} m/s →`}
          </SvgText>
        ) : null}
        {!flat ? (
          <SvgText x={px + 8} y={18} fontSize={11} fill={c.text}>
            {`turned ${showJet(r.input.angle)}°`}
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

/** Efficiency against u/V for the chosen arrangement, with the current speed and the best speed. */
function Curve({ r, width }: { r: JetResult; width: number }) {
  const { c } = useTheme();
  const height = 180;
  const left = 40;
  const right = 12;
  const top = 12;
  const bottom = 30;
  const motion = r.input.motion;
  const x = (ratio: number) => left + ratio * (width - left - right);
  const y = (eff: number) => top + (1 - eff) * (height - top - bottom);
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) pts.push(`${x(i / 60)},${y(jetEfficiency(motion, i / 60, r.factor))}`);
  const now = r.input.u / r.input.v;
  const best = motion === 'single' ? 1 / 3 : 1 / 2;
  return (
    <Svg width={width} height={height}>
      <G>
        {[0, 0.5, 1].map((e) => (
          <G key={e}>
            <Line x1={left} y1={y(e)} x2={width - right} y2={y(e)} stroke={c.text} strokeOpacity={0.12} />
            <SvgText x={left - 6} y={y(e) + 4} fontSize={10} fill={c.text} textAnchor="end">
              {`${e * 100}%`}
            </SvgText>
          </G>
        ))}
        <Polyline points={pts.join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.5} />
        <Line x1={x(best)} y1={top} x2={x(best)} y2={height - bottom} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        <Circle cx={x(now)} cy={y(r.efficiency)} r={6} fill={c.accent} />
        <Line x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} stroke={c.text} strokeOpacity={0.5} />
        {[0, 0.5, 1].map((t) => (
          <SvgText key={t} x={x(t)} y={height - bottom + 15} fontSize={10} fill={c.text} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
        <SvgText x={(left + width) / 2} y={height - 2} fontSize={10} fill={c.text} textAnchor="middle">
          plate speed ÷ jet speed (u/V)
        </SvgText>
      </G>
    </Svg>
  );
}

export default function JetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [shape, setShape] = useState<JetShape>(e0.shape);
  const [motion, setMotion] = useState<JetMotion>(e0.motion);
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseJet(shape, motion, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JetResult>(() => solveJet(parseJet(e0.shape, e0.motion, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJet(parsed.values));
  const r = last;
  const set = (k: keyof Fields) => (t: string) => setF((v) => ({ ...v, [k]: t }));

  return (
    <Screen title="Impact of jets" subtitle="The force of a water jet on a flat plate or curved vane, held still or moving, the work done, the efficiency and the plate speed that gives the most." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={shape === e.shape && motion === e.motion && JSON.stringify(f) === JSON.stringify(e.f)}
                  onPress={() => {
                    setShape(e.shape);
                    setMotion(e.motion);
                    setF(e.f);
                  }}
                  testID={`jet-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {JET_SHAPES.map((s) => (
                <Chip key={s.id} label={s.name} selected={shape === s.id} onPress={() => setShape(s.id)} testID={`jet-shape-${s.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {JET_MOTIONS.map((m) => (
                <Chip key={m.id} label={m.name} selected={motion === m.id} onPress={() => setMotion(m.id)} testID={`jet-motion-${m.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Jet diameter d (mm)" value={f.d} onChangeText={set('d')} keyboardType="decimal-pad" testID="jet-d" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Jet velocity V (m/s)" value={f.v} onChangeText={set('v')} keyboardType="decimal-pad" testID="jet-v" />
              </View>
              {motion !== 'still' ? (
                <View style={{ flexGrow: 1, flexBasis: 120 }}>
                  <Input label="Plate velocity u (m/s)" value={f.u} onChangeText={set('u')} keyboardType="decimal-pad" testID="jet-u" />
                </View>
              ) : null}
              {shape === 'curved' ? (
                <View style={{ flexGrow: 1, flexBasis: 120 }}>
                  <Input label="Angle the jet is turned (°)" value={f.angle} onChangeText={set('angle')} keyboardType="decimal-pad" testID="jet-angle" />
                </View>
              ) : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="jet-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="jet-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="jet-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The jet and the {r.input.shape === 'flat' ? 'plate' : 'vane'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A jet of ${showJet(r.input.d)} millimetres at ${showJet(r.input.v)} metres per second strikes a ${r.input.shape === 'flat' ? 'flat plate' : `curved vane turning it through ${showJet(r.input.angle)} degrees`}${r.input.motion === 'still' ? ' held still' : ` moving at ${showJet(r.input.u)} metres per second`}. Force ${showJet(r.force)} newtons.`}
            >
              <Sketch r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Water" />
              <LegendItem color={c.secondary} mark="┃" label={r.input.shape === 'flat' ? 'Plate' : 'Vane'} />
              <LegendItem color={c.warning} mark="→" label="Force on it" />
            </Row>
          </Stack>
        </Card>

        {r.input.motion !== 'still' ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Efficiency against plate speed</T>
              <View accessible accessibilityRole="image" accessibilityLabel={`Efficiency curve. Now ${showJet(r.efficiency * 100)} per cent at u over V of ${showJet(r.input.u / r.input.v)}; best ${showJet(r.bestEfficiency! * 100)} per cent at ${showJet(r.bestU!)} metres per second.`}>
                <Curve r={r} width={width} />
              </View>
              <Row wrap gap={space.md}>
                <LegendItem color={c.secondary} mark="━" label="Efficiency" />
                <LegendItem color={c.accent} mark="●" label="Your plate speed" />
                <LegendItem color={c.warning} mark="┆" label={r.input.motion === 'single' ? 'Best, u = V/3' : 'Best, u = V/2'} />
              </Row>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Force = mass striking per second × change of velocity along the jet. A plate turning the jet through θ removes (1 − cos θ) of the relative velocity: 1 for a flat plate (90°), 2 when the jet is sent straight back (180°).'}</T>
            <T variant="small">{'A single plate moving away receives only ρa(V − u) per second, so F = ρa(V − u)²(1 − cos θ) and the best speed is V/3. A series of plates receives the whole jet, so F = ρaV(V − u)(1 − cos θ) and the best speed is V/2.'}</T>
            <T variant="small">{'Efficiency = work done per second ÷ ½ρaV³. A flat plate series reaches at most 50%; a vane that nearly reverses the jet (as in a Pelton wheel) gets close to 100%.'}</T>
            <T variant="caption" tone="faint">
              {'Water (ρ = 1000 kg/m³), no friction over the surface, the jet striking at the centre and along the direction of motion. Inclined plates, unsymmetrical vanes with inlet and outlet blade angles, and velocity triangles of turbines are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="jet" />
      </Stack>
    </Screen>
  );
}
