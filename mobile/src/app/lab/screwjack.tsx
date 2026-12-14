import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseScrewJack, screwEfficiency, sig4, solveScrewJack, THREAD_HALF_ANGLE, type ScrewJackResult, type ThreadForm } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; form: ThreadForm; w: string; d: string; p: string; n: string; mu: string; rc: string; muC: string; h: string }[] = [
  { label: 'Square, 10 kN', form: 'square', w: '10000', d: '46', p: '8', n: '1', mu: '0.15', rc: '0', muC: '0', h: '300' },
  { label: 'With a collar', form: 'square', w: '10000', d: '46', p: '8', n: '1', mu: '0.15', rc: '40', muC: '0.12', h: '300' },
  { label: 'Three-start, overhauls', form: 'square', w: '5000', d: '20', p: '10', n: '3', mu: '0.05', rc: '0', muC: '0', h: '200' },
  { label: 'Acme thread', form: 'acme', w: '20000', d: '52', p: '8', n: '1', mu: '0.12', rc: '30', muC: '0.15', h: '500' },
];

const FORMS: { id: ThreadForm; label: string }[] = [
  { id: 'square', label: 'Square' },
  { id: 'acme', label: 'Acme (29°)' },
  { id: 'v', label: 'V (60°)' },
];

/** Efficiency of the thread against helix angle, with the self-locking region (α ≤ φ) shaded. */
function EfficiencyChart({ r, width }: { r: ScrewJackResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 460));
  const h = 200;
  const left = 34;
  const right = w - 10;
  const top = 12;
  const bottom = h - 30;
  const aMax = 90 - r.phi;
  const X = (a: number) => left + ((right - left) * a) / aMax;
  const Y = (e: number) => bottom - (bottom - top) * e;
  const pts = Array.from({ length: 121 }, (_, k) => (aMax * k) / 120).map((a) => `${X(a)},${Y(screwEfficiency(a, r.phi))}`);
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={left} y={top} width={Math.max(0, X(Math.min(r.phi, aMax)) - left)} height={bottom - top} fill={c.warning} fillOpacity={0.15} />
        <SvgText x={left + 4} y={top + 12} fontSize={9} fill={c.text}>
          {'self-locking (α ≤ φ)'}
        </SvgText>
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        <Line x1={left} y1={Y(0.5)} x2={right} y2={Y(0.5)} stroke={c.border} strokeWidth={1} strokeDasharray="3 3" />
        {[0, 0.5, 1].map((e) => (
          <SvgText key={e} x={left - 4} y={Y(e) + 4} fontSize={9} fill={c.text} textAnchor="end">
            {`${e * 100}%`}
          </SvgText>
        ))}
        {[0, 15, 30, 45, 60, 75].filter((a) => a <= aMax).map((a) => (
          <SvgText key={a} x={X(a)} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="middle">
            {`${a}°`}
          </SvgText>
        ))}
        <SvgText x={(left + right) / 2} y={h - 3} fontSize={9} fill={c.text} textAnchor="middle">
          {'Helix angle α'}
        </SvgText>
        <Polyline points={pts.join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Circle cx={X(r.bestAlpha)} cy={Y(r.maxEfficiency)} r={4} fill={c.secondary} stroke={c.text} strokeWidth={0.8} />
        <Circle cx={X(r.alpha)} cy={Y(r.threadEfficiency)} r={5} fill={c.accent} stroke={c.text} strokeWidth={1} />
        {r.efficiency < r.threadEfficiency - 1e-9 ? <Circle cx={X(r.alpha)} cy={Y(r.efficiency)} r={5} fill={c.warning} stroke={c.text} strokeWidth={1} /> : null}
      </G>
    </Svg>
  );
}

export default function ScrewJackLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [form, setForm] = useState<ThreadForm>(e0.form);
  const [w, setW] = useState(e0.w);
  const [d, setD] = useState(e0.d);
  const [p, setP] = useState(e0.p);
  const [n, setN] = useState(e0.n);
  const [mu, setMu] = useState(e0.mu);
  const [rc, setRc] = useState(e0.rc);
  const [muC, setMuC] = useState(e0.muC);
  const [h, setH] = useState(e0.h);
  const [width, setWidth] = useState(320);
  const parsed = parseScrewJack(form, w, d, p, n, mu, rc, muC, h);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ScrewJackResult>(() => solveScrewJack(parseScrewJack(e0.form, e0.w, e0.d, e0.p, e0.n, e0.mu, e0.rc, e0.muC, e0.h).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveScrewJack(parsed.values));
  const r = last;
  const beta = THREAD_HALF_ANGLE[r.input.form];
  const field = (label: string, value: string, set: (s: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 100 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Screw jack" subtitle="A power screw lifting a load: helix and friction angles, the effort and torque to raise and lower, collar friction, efficiency and whether it holds the load by itself." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={form === e.form && w === e.w && d === e.d && p === e.p && n === e.n && mu === e.mu && rc === e.rc && muC === e.muC && h === e.h}
                  onPress={() => {
                    setForm(e.form);
                    setW(e.w);
                    setD(e.d);
                    setP(e.p);
                    setN(e.n);
                    setMu(e.mu);
                    setRc(e.rc);
                    setMuC(e.muC);
                    setH(e.h);
                  }}
                  testID={`sj-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {FORMS.map((f) => (
                <Chip key={f.id} label={f.label} selected={form === f.id} onPress={() => setForm(f.id)} testID={`sj-form-${f.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Load W (N)', w, setW, 'sj-w')}
              {field('Handle (mm)', h, setH, 'sj-handle')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Mean d (mm)', d, setD, 'sj-d')}
              {field('Pitch (mm)', p, setP, 'sj-p')}
              {field('Starts', n, setN, 'sj-starts')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Thread μ', mu, setMu, 'sj-mu')}
              {field('Collar r (mm)', rc, setRc, 'sj-rc')}
              {field('Collar μ', muC, setMuC, 'sj-muc')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sj-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'d is the mean thread diameter and r the mean collar radius; r = 0 means no collar (a thrust bearing with no friction).'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sj-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Efficiency against helix angle for a friction angle of ${sig4(r.phi)} degrees. This screw: helix angle ${sig4(r.alpha)} degrees, efficiency ${sig4(r.efficiency * 100)} percent. Best possible ${sig4(r.maxEfficiency * 100)} percent at ${sig4(r.bestAlpha)} degrees.`}
            >
              <EfficiencyChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="This thread (no collar)" />
              {r.efficiency < r.threadEfficiency - 1e-9 ? <LegendItem color={c.warning} mark="●" label="With collar friction" /> : null}
              <LegendItem color={c.secondary} mark="●" label="Best helix angle" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="small" testID="sj-step-1">
              {`1. Lead L = ${r.input.starts} × ${sig4(r.input.p)} = ${sig4(r.lead)} mm; tan α = L/(π·d) gives α = ${sig4(r.alpha)}°. ${beta ? `μ' = μ/cos ${beta}° = ${sig4(r.muVirtual)}, so` : 'tan φ = μ, so'} φ = ${sig4(r.phi)}°.`}
            </T>
            <T variant="small" testID="sj-step-2">
              {`2. Raise: P = W·tan(α + φ) = ${sig4(r.pRaise)} N at the mean radius; thread torque P·d/2 = ${sig4(r.threadTorque)} N·m, collar torque μc·W·rc = ${sig4(r.collarTorque)} N·m; total ${sig4(r.torqueRaise)} N·m, or ${sig4(r.handleForce)} N on a ${sig4(r.input.handle)} mm handle.`}
            </T>
            <T variant="small" testID="sj-step-3">
              {`3. η = W·L/(2π·T) = ${sig4(r.efficiency * 100)} % (thread alone ${sig4(r.threadEfficiency * 100)} %; the best any helix angle could give is ${sig4(r.maxEfficiency * 100)} % at α = ${sig4(r.bestAlpha)}°).`}
            </T>
            <T variant="small" testID="sj-step-4">
              {`4. Lower: W·tan(φ − α)·d/2 + collar = ${sig4(r.torqueLower)} N·m. ${r.selfLocking ? 'Positive, so the screw holds the load by itself.' : 'Negative, so the load drives the screw down: it is not self-locking.'}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Unroll one turn of the thread and it is an inclined plane of slope L/(π·d): raising the load is pushing it up the slope with friction, lowering it is letting it slide down.'}</T>
            <T variant="small">{'A screw is self-locking when φ ≥ α, and then (without a collar) its efficiency is below 50 %. Jacks give up efficiency on purpose so the load cannot run down.'}</T>
            <T variant="caption" tone="faint">
              {'μ/cos β is the usual approximation for Acme and V threads. Thread wear, bearing stress and buckling of the screw are not checked here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="screwjack" />
      </Stack>
    </Screen>
  );
}
