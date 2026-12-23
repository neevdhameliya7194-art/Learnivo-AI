import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { castigShow, parseCastig, solveCastig, type CastigResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Cantilever, tip load', beam: 'cantilever', l: '3', e: '200', i: '50', loads: '10 at 3', w: '0', x: '3' },
  { label: 'Cantilever, load part-way', beam: 'cantilever', l: '4', e: '200', i: '40', loads: '12 at 2.5', w: '0', x: '4' },
  { label: 'Simply supported, two loads', beam: 'simply', l: '8', e: '200', i: '60', loads: '20 at 2, 30 at 5', w: '0', x: '4' },
  { label: 'Uniform load, mid-span', beam: 'simply', l: '6', e: '200', i: '80', loads: '', w: '5', x: '3' },
];

const BEAMS = [
  { id: 'cantilever', label: 'Cantilever (fixed at x = 0)' },
  { id: 'simply', label: 'Simply supported' },
];

function Beam({ r, width }: { r: CastigResult; width: number }) {
  const { c } = useTheme();
  const inp = r.input;
  const w = Math.max(280, Math.min(width, 560));
  const left = 24;
  const bw = w - 2 * left;
  const by = 92;
  const sx = (x: number) => left + (x / inp.l) * bw;
  const dMax = Math.max(...r.shape.map((p) => Math.abs(p.d)), 1e-12);
  const sy = (d: number) => by + (d / dMax) * 44;
  const pMax = Math.max(1e-9, ...inp.loads.map((ld) => ld.p));
  return (
    <Svg width={w} height={170}>
      <G>
        {inp.beam === 'cantilever' ? (
          <G>
            <Line x1={left} y1={by - 28} x2={left} y2={by + 28} stroke={c.text} strokeWidth={3} />
            {[0, 1, 2, 3, 4].map((k) => (
              <Line key={`h${k}`} x1={left} y1={by - 24 + k * 12} x2={left - 9} y2={by - 16 + k * 12} stroke={c.textMuted} strokeWidth={1} />
            ))}
          </G>
        ) : (
          <G>
            <Polygon points={`${sx(0)},${by + 3} ${sx(0) - 8},${by + 17} ${sx(0) + 8},${by + 17}`} fill={c.textMuted} fillOpacity={0.35} stroke={c.text} strokeWidth={1} />
            <Polygon points={`${sx(inp.l)},${by + 3} ${sx(inp.l) - 8},${by + 17} ${sx(inp.l) + 8},${by + 17}`} fill={c.textMuted} fillOpacity={0.35} stroke={c.text} strokeWidth={1} />
          </G>
        )}
        <Line x1={sx(0)} y1={by} x2={sx(inp.l)} y2={by} stroke={c.text} strokeWidth={4} />
        {inp.w > 0
          ? Array.from({ length: 11 }, (_, k) => {
              const x = sx((inp.l * k) / 10);
              return <Line key={`u${k}`} x1={x} y1={by - 20} x2={x} y2={by - 4} stroke={c.secondary} strokeWidth={1.5} />;
            })
          : null}
        {inp.w > 0 ? <Line x1={sx(0)} y1={by - 20} x2={sx(inp.l)} y2={by - 20} stroke={c.secondary} strokeWidth={1.5} /> : null}
        {inp.w > 0 ? (
          <SvgText x={sx(inp.l / 2)} y={by - 24} fontSize={10} textAnchor="middle" fill={c.text}>
            {`w = ${castigShow(inp.w)} kN/m`}
          </SvgText>
        ) : null}
        {inp.loads.map((ld, k) => {
          const x = sx(ld.a);
          const len = 22 + (ld.p / pMax) * 30;
          return (
            <G key={`p${k}`}>
              <Line x1={x} y1={by - 4 - len} x2={x} y2={by - 6} stroke={c.accent} strokeWidth={2.5} />
              <Polygon points={`${x},${by - 3} ${x - 5},${by - 11} ${x + 5},${by - 11}`} fill={c.accent} />
              <SvgText x={x} y={by - 8 - len} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                {`${castigShow(ld.p)} kN`}
              </SvgText>
            </G>
          );
        })}
        {!r.real ? (
          <G>
            <Line x1={sx(inp.x)} y1={by - 34} x2={sx(inp.x)} y2={by - 6} stroke={c.warning} strokeWidth={2} strokeDasharray="4,3" />
            <SvgText x={sx(inp.x) + 5} y={by - 28} fontSize={10} fontWeight="700" fill={c.text}>
              Q
            </SvgText>
          </G>
        ) : null}
        <Polyline points={r.shape.map((p) => `${sx(p.x).toFixed(1)},${sy(p.d).toFixed(1)}`).join(' ')} fill="none" stroke={c.danger} strokeWidth={2} strokeDasharray="6,3" />
        <Circle cx={sx(inp.x)} cy={sy(r.delta)} r={4} fill={c.danger} />
        <SvgText x={sx(inp.x)} y={Math.min(166, sy(r.delta) + 18)} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`δ = ${castigShow(Math.abs(r.delta) * 1000)} mm`}
        </SvgText>
        <SvgText x={sx(0)} y={by + 32} fontSize={9} textAnchor="middle" fill={c.text}>
          0
        </SvgText>
        <SvgText x={sx(inp.l)} y={by + 32} fontSize={9} textAnchor="middle" fill={c.text}>
          {`${castigShow(inp.l)} m`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function CastigLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [beam, setBeam] = useState(e0.beam);
  const [l, setL] = useState(e0.l);
  const [e, setE] = useState(e0.e);
  const [i, setI] = useState(e0.i);
  const [loads, setLoads] = useState(e0.loads);
  const [w, setW] = useState(e0.w);
  const [x, setX] = useState(e0.x);
  const [width, setWidth] = useState(320);
  const parsed = parseCastig(beam, l, e, i, loads, w, x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CastigResult>(() => solveCastig(parseCastig(e0.beam, e0.l, e0.e, e0.i, e0.loads, e0.w, e0.x).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCastig(parsed.values));
  const r = last;
  const cant = r.input.beam === 'cantilever';

  return (
    <Screen title="Castigliano’s theorem" subtitle="The deflection at a point is the rate at which the stored bending energy grows with a load at that point: δ = ∂U/∂P." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, k) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={beam === ex.beam && l === ex.l && e === ex.e && i === ex.i && loads === ex.loads && w === ex.w && x === ex.x}
                  onPress={() => {
                    setBeam(ex.beam);
                    setL(ex.l);
                    setE(ex.e);
                    setI(ex.i);
                    setLoads(ex.loads);
                    setW(ex.w);
                    setX(ex.x);
                  }}
                  testID={`cg-example-${k}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {BEAMS.map((b) => (
                <Chip key={b.id} label={b.label} selected={beam === b.id} onPress={() => setBeam(b.id)} testID={`cg-beam-${b.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Span L (m)" value={l} onChangeText={setL} keyboardType="decimal-pad" testID="cg-l" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="E (GPa)" value={e} onChangeText={setE} keyboardType="decimal-pad" testID="cg-e" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="I (10⁶ mm⁴)" value={i} onChangeText={setI} keyboardType="decimal-pad" testID="cg-i" />
              </View>
            </Row>
            <Input label="Point loads (kN at m from the left end), such as 10 at 2, 5 at 4" value={loads} onChangeText={setLoads} autoCapitalize="none" autoCorrect={false} testID="cg-loads" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Uniform load w (kN/m)" value={w} onChangeText={setW} keyboardType="decimal-pad" testID="cg-w" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Deflection wanted at x (m)" value={x} onChangeText={setX} keyboardType="decimal-pad" testID="cg-x" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="The working"
              header={['Step', 'Value']}
              rows={[
                ['EI = E × I', `${castigShow(r.ei)} kN·m²`],
                [cant ? 'Fixed end: force, moment' : 'Reactions RA, RB', cant ? `${castigShow(r.ra)} kN, ${castigShow(r.rb)} kN·m` : `${castigShow(r.ra)} kN, ${castigShow(r.rb)} kN`],
                ['Largest |M|', `${castigShow(r.mMax)} kN·m at x = ${castigShow(r.xMmax)} m`],
                ['U = ∫ M²/(2EI) dx', `${castigShow(r.u)} kN·m = ${castigShow(r.u * 1000)} J`],
                [r.real ? 'δ = ∂U/∂P = ∫ M·m/EI dx' : 'δ = ∂U/∂Q at Q = 0 = ∫ M·m/EI dx', `${castigShow(r.delta)} m`],
              ]}
              testID="cg-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Loads and deflected shape (exaggerated)</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${cant ? 'Cantilever' : 'Simply supported beam'} of span ${castigShow(r.input.l)} m with ${r.input.loads.map((ld) => `${castigShow(ld.p)} kN at ${castigShow(ld.a)} m`).join(', ') || 'no point loads'}${r.input.w > 0 ? ` and ${castigShow(r.input.w)} kN/m uniform load` : ''}. Deflection at ${castigShow(r.input.x)} m is ${castigShow(Math.abs(r.delta) * 1000)} mm.`}
            >
              <Beam r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="↓" label="Point load" />
              {r.input.w > 0 ? <LegendItem color={c.secondary} mark="↓" label="Uniform load" /> : null}
              {!r.real ? <LegendItem color={c.warning} mark="- -" label="Dummy load Q (then Q = 0)" /> : null}
              <LegendItem color={c.danger} mark="- -" label="Deflected shape" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'U = ∫ M²/(2EI) dx         δ = ∂U/∂P\nNo load there? Add Q, then set Q = 0:\nδ = ∫ M·(∂M/∂Q)/EI dx = ∫ M·m/EI dx\nCantilever tip: PL³/3EI     wL⁴/8EI\nSimply supported centre: PL³/48EI   5wL⁴/384EI'}
            </T>
            <T variant="small">{'Differentiate under the integral before integrating: ∂M/∂P is just the moment of a unit load, which is why this is the same calculation as the unit-load method. With one load only, δ = 2U/P.'}</T>
            <T variant="caption" tone="faint">{'Linear elastic, prismatic beams (one EI), small deflections, bending energy only: shear and axial strain energy are ignored, which is fine for slender beams. Loads act downward; x is measured from the left (fixed) end.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="castig" />
      </Stack>
    </Screen>
  );
}
