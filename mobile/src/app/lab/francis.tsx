import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Text as SvgText } from 'react-native-svg';
import { francisShow, parseFrancis, solveFrancis, type FrancisInput, type FrancisResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = Record<keyof FrancisInput, string>;

const EXAMPLES: { label: string; values: Fields }[] = [
  { label: 'Fast runner: blades lean forward', values: { head: '60', rpm: '400', outer: '1.2', inner: '0.6', width: '0.1', flow: '3', guide: '20' } },
  { label: 'Slower rim: acute blade angle', values: { head: '45', rpm: '250', outer: '1.5', inner: '0.75', width: '0.15', flow: '4', guide: '15' } },
  { label: 'Small high-speed runner', values: { head: '20', rpm: '600', outer: '0.5', inner: '0.3', width: '0.08', flow: '0.6', guide: '25' } },
  { label: 'Low head, large flow', values: { head: '12', rpm: '150', outer: '2', inner: '1.2', width: '0.6', flow: '20', guide: '40' } },
];

const FIELDS: { key: keyof FrancisInput; label: string; testID: string }[] = [
  { key: 'head', label: 'Net head H (m)', testID: 'fr-head' },
  { key: 'rpm', label: 'Speed N (rpm)', testID: 'fr-rpm' },
  { key: 'outer', label: 'Outer diameter D₁ (m)', testID: 'fr-outer' },
  { key: 'inner', label: 'Inner diameter D₂ (m)', testID: 'fr-inner' },
  { key: 'width', label: 'Width at inlet B₁ (m)', testID: 'fr-width' },
  { key: 'flow', label: 'Flow Q (m³/s)', testID: 'fr-flow' },
  { key: 'guide', label: 'Guide vane angle α (°)', testID: 'fr-guide' },
];

/** The inlet and outlet velocity triangles drawn to one scale, the radial direction pointing down. */
function Triangles({ r, width }: { r: FrancisResult; width: number }) {
  const { c } = useTheme();
  const x0 = 26;
  const s = Math.min((width - 2 * x0 - 20) / Math.max(r.u1, r.vw1), 96 / r.vf);
  const y0 = 34;
  const y1 = y0 + r.vf * s + 72;
  const ux = x0 + r.u1 * s;
  const wx = x0 + r.vw1 * s;
  const py = y0 + r.vf * s;
  const u2x = x0 + r.u2 * s;
  const p2y = y1 + r.vf * s;
  return (
    <Svg width={width} height={p2y + 22}>
      <SvgText x={x0} y={14} fontSize={11} fill={c.textMuted}>
        Inlet (outer rim)
      </SvgText>
      <G>
        {r.vw1 > r.u1 ? <Line x1={ux} y1={y0} x2={wx} y2={y0} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 3" /> : null}
        <Line x1={wx} y1={y0} x2={wx} y2={py} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 3" />
        <Line x1={x0} y1={y0} x2={ux} y2={y0} stroke={c.accent} strokeWidth={3} />
        <Line x1={x0} y1={y0} x2={wx} y2={py} stroke={c.text} strokeWidth={2.5} />
        <Line x1={ux} y1={y0} x2={wx} y2={py} stroke={c.secondary} strokeWidth={2.5} />
        <SvgText x={(x0 + ux) / 2} y={y0 - 6} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`u₁ = ${francisShow(r.u1)}`}
        </SvgText>
        <SvgText x={x0 + 4} y={py + 16} fontSize={11} fontWeight="700" fill={c.text}>
          {`V₁ = ${francisShow(r.v1)}, α = ${francisShow(r.input.guide)}°`}
        </SvgText>
        <SvgText x={x0 + 4} y={py + 30} fontSize={11} fontWeight="700" fill={c.text}>
          {`Vr₁ = ${francisShow(r.vr1)}, θ = ${francisShow(r.theta)}°`}
        </SvgText>
      </G>
      <SvgText x={x0} y={y1 - 22} fontSize={11} fill={c.textMuted}>
        Outlet (inner rim), radial discharge
      </SvgText>
      <G>
        <Line x1={x0} y1={y1} x2={x0} y2={p2y} stroke={c.text} strokeWidth={2.5} />
        <Line x1={x0} y1={y1} x2={u2x} y2={y1} stroke={c.accent} strokeWidth={3} />
        <Line x1={u2x} y1={y1} x2={x0} y2={p2y} stroke={c.secondary} strokeWidth={2.5} />
        <SvgText x={(x0 + u2x) / 2} y={y1 - 6} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`u₂ = ${francisShow(r.u2)}`}
        </SvgText>
        <SvgText x={x0 + 4} y={p2y + 16} fontSize={11} fontWeight="700" fill={c.text}>
          {`V₂ = Vf₂ = ${francisShow(r.vf)}, Vr₂ = ${francisShow(r.vr2)}, φ = ${francisShow(r.phi)}°`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function FrancisLab() {
  const { c } = useTheme();
  const [fields, setFields] = useState<Fields>(EXAMPLES[0]!.values);
  const [width, setWidth] = useState(320);
  const parsed = parseFrancis(fields);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FrancisResult>(() => solveFrancis(parseFrancis(EXAMPLES[0]!.values).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFrancis(parsed.values));
  const r = last;

  return (
    <Screen title="Francis turbine: velocity triangles" subtitle="Blade angles, efficiency and power of an inward-flow reaction turbine" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(fields) === JSON.stringify(e.values)} onPress={() => setFields(e.values)} testID={`fr-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {FIELDS.map((f) => (
                <View key={f.key} style={{ flexGrow: 1, flexBasis: 130 }}>
                  <Input label={f.label} value={fields[f.key]} onChangeText={(v) => setFields({ ...fields, [f.key]: v })} keyboardType="decimal-pad" testID={f.testID} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fr-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Velocity triangles (m/s, to scale)</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Inlet triangle: rim speed ${francisShow(r.u1)}, absolute velocity ${francisShow(r.v1)} at ${francisShow(r.input.guide)} degrees, relative velocity ${francisShow(r.vr1)} at ${francisShow(r.theta)} degrees. Outlet triangle: rim speed ${francisShow(r.u2)}, radial absolute velocity ${francisShow(r.vf)}, relative velocity ${francisShow(r.vr2)} at ${francisShow(r.phi)} degrees. All in metres per second.`}
            >
              <Triangles r={r} width={Math.max(width, 260)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="u: speed of the rim" />
              <LegendItem color={c.text} mark="━" label="V: absolute velocity of the water" />
              <LegendItem color={c.secondary} mark="━" label="Vr: velocity relative to the blade" />
              <LegendItem color={c.textMuted} mark="┆" label="Vf: velocity of flow (radial)" />
            </Row>
            <T variant="caption" tone="muted" testID="fr-ratios">
              {`Whirl Vw₁ = ${francisShow(r.vw1)} m/s, flow Vf = ${francisShow(r.vf)} m/s. Speed ratio u₁/√(2gH) = ${francisShow(r.speedRatio)}, flow ratio Vf/√(2gH) = ${francisShow(r.flowRatio)}. α is measured from the rim direction at the left corner; θ and φ are the blade angles at the right corner.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`fr-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'u = πDN/60        Vf₁ = Q/(πD₁B₁)\nVw₁ = Vf₁/tan α   tan θ = Vf₁/(Vw₁ − u₁)\ntan φ = Vf₂/u₂    (radial discharge)\nηh = Vw₁u₁/(gH)   P = ρQ·Vw₁u₁'}
            </T>
            <T variant="small">{'In a Francis turbine the water enters the runner all round its outer rim and flows inward. The guide vanes give it whirl; the runner takes that whirl away, and by Euler’s equation the work done on each newton of water is Vw₁u₁/g when the water leaves radially with no whirl. The blade angles θ and φ are chosen so that the water glides on to and off the blades without shock.'}</T>
            <T variant="small">{'The water still has pressure when it enters the runner, which is what makes this a reaction turbine. A draft tube after the runner recovers part of the velocity head that leaves at the outlet. Specific speed N√P/H^(5/4) tells which turbine suits a site: Pelton for high heads, Francis in the middle, Kaplan for low heads.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: head 1 to 1000 m, 10 to 3000 rpm, diameters up to 10 m with the inner one smaller, guide vane angle 5° to 80°. Assumed: radial discharge at outlet, the same velocity of flow at inlet and outlet, blade thickness ignored, water at 1000 kg/m³ and g = 9.81 m/s². The power is the power given to the runner; shaft power is lower by the mechanical losses, and the specific speed here uses the runner power in kW. Draft tube design, cavitation and part-load running are not covered. Values are shown to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="francis" />
      </Stack>
    </Screen>
  );
}
