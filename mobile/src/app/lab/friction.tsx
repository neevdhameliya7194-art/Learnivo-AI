import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { FRICTION_EXAMPLES, parseFriction, sig4, solveFriction, type FrictionResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

function Arrow({ x, y, dx, dy, len, color, label }: { x: number; y: number; dx: number; dy: number; len: number; color: string; label: string }) {
  const { c } = useTheme();
  const ex = x + dx * len;
  const ey = y + dy * len;
  const hx = -dy * 5;
  const hy = dx * 5;
  return (
    <G>
      <Line x1={x} y1={y} x2={ex} y2={ey} stroke={color} strokeWidth={2.5} />
      <Polygon points={`${ex + dx * 8},${ey + dy * 8} ${ex + hx},${ey + hy} ${ex - hx},${ey - hy}`} fill={color} />
      <SvgText x={ex + dx * 20} y={ey + dy * 20 + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {label}
      </SvgText>
    </G>
  );
}

/** The slope, the block and the forces on it: W, N, P at α and friction F. */
function FreeBody({ r, width }: { r: FrictionResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 480);
  const h = 250;
  const th = (r.input.theta * Math.PI) / 180;
  const al = (r.input.alpha * Math.PI) / 180;
  const ux = Math.cos(th);
  const uy = -Math.sin(th);
  const nx = -Math.sin(th);
  const ny = -Math.cos(th);
  const x0 = 30;
  const y0 = h - 30;
  const L = Math.min((w - 60) / Math.max(ux, 0.05), (h - 60) / Math.max(-uy, 0.05));
  const bx = x0 + ux * L * 0.55;
  const by = y0 + uy * L * 0.55;
  const s = 18;
  const block = [
    [bx - ux * s, by - uy * s],
    [bx + ux * s, by + uy * s],
    [bx + ux * s + nx * 2 * s, by + uy * s + ny * 2 * s],
    [bx - ux * s + nx * 2 * s, by - uy * s + ny * 2 * s],
  ]
    .map((p) => p.join(','))
    .join(' ');
  const cx = bx + nx * s;
  const cy = by + ny * s;
  // Friction: from the given pull's balance, or as when about to move up.
  const st = r.state;
  const fSign = st ? (st.verdict === 'lifts' ? 0 : st.needed >= 0 ? 1 : -1) : -1;
  const showP = st ? st.verdict !== 'lifts' && (r.input.P ?? 0) > 0 : true;
  const px = Math.cos(al) * ux + Math.sin(al) * nx;
  const py = Math.cos(al) * uy + Math.sin(al) * ny;
  return (
    <Svg width={w} height={h}>
      <Polygon points={`${x0},${y0} ${x0 + ux * L},${y0 + uy * L} ${x0 + ux * L},${y0}`} fill={c.textMuted} fillOpacity={0.12} stroke={c.textMuted} strokeWidth={1.5} />
      <SvgText x={x0 + 42} y={y0 - 6} fontSize={11} fill={c.text}>
        {`θ = ${sig4(r.input.theta)}°`}
      </SvgText>
      <Polygon points={block} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={1.5} />
      <Arrow x={cx} y={cy} dx={0} dy={1} len={52} color={c.danger} label="W" />
      <Arrow x={cx + nx * s} y={cy + ny * s} dx={nx} dy={ny} len={40} color={c.secondary} label="N" />
      {showP ? <Arrow x={cx + px * s} y={cy + py * s} dx={px} dy={py} len={48} color={c.accent} label="P" /> : null}
      {fSign !== 0 ? <Arrow x={bx + ux * fSign * s} y={by + uy * fSign * s} dx={ux * fSign} dy={uy * fSign} len={34} color={c.warning} label="F" /> : null}
    </Svg>
  );
}

type Form = { W: string; theta: string; mu: string; alpha: string; P: string };
const first: Form = { ...FRICTION_EXAMPLES[0] };
const solve = (f: Form) => {
  const p = parseFriction(f.W, f.theta, f.mu, f.alpha, f.P);
  return p.values ? { r: solveFriction(p.values) } : { error: p.error };
};

function Field({ label, value, onChange, testID }: { label: string; value: string; onChange: (v: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Input label={label} value={value} onChangeText={onChange} keyboardType="numbers-and-punctuation" testID={testID} />
    </View>
  );
}

export default function FrictionLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FrictionResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;

  return (
    <Screen title="Friction on an inclined plane" subtitle="A block on a rough slope: when it slides by itself, the pull that starts it up or holds it, and the best angle to pull at." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FRICTION_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={(Object.keys(first) as (keyof Form)[]).every((k) => form[k] === e[k])} onPress={() => setForm({ ...e })} testID={`fr-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <Field label="Weight W (N)" value={form.W} onChange={set('W')} testID="fr-w" />
              <Field label="Slope θ (°)" value={form.theta} onChange={set('theta')} testID="fr-theta" />
              <Field label="μ" value={form.mu} onChange={set('mu')} testID="fr-mu" />
            </Row>
            <Row wrap gap={space.sm}>
              <Field label="Pull angle α above the slope (°)" value={form.alpha} onChange={set('alpha')} testID="fr-alpha" />
              <Field label="A pull P to test (N, optional)" value={form.P} onChange={set('P')} testID="fr-p" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="fr-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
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
            <T variant="h3">Free-body diagram</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A block on a ${sig4(r.input.theta)}° slope with its weight, the normal reaction${r.state?.verdict === 'lifts' ? '' : ', friction'} and the pull at ${sig4(r.input.alpha)}° above the slope.`}
            >
              <FreeBody r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="↓" label="weight W" />
              <LegendItem color={c.secondary} mark="↑" label="normal reaction N" />
              <LegendItem color={c.accent} mark="↗" label="pull P" />
              <LegendItem color={c.warning} mark="→" label="friction F" />
            </Row>
            {r.state ? (
              <T variant="small" testID="fr-state">
                {r.state.text}
              </T>
            ) : (
              <T variant="caption" tone="faint">
                Friction is drawn as when the block is about to move up. Type a pull P to test a real case.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`fr-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Friction is only as big as balance needs, up to μN. It always opposes the motion that would happen without it, so it acts down the slope when the block is about to move up, and up the slope when it is about to slide down.'}</T>
            <T variant="small">{'A block on a slope steeper than φ = tan⁻¹ μ slides by itself; on a gentler slope it is self-locking. Pulling a little above the slope (at α = φ) lightens N and needs the least effort.'}</T>
            <T variant="caption" tone="faint">
              {'One coefficient is used for starting and for holding (static friction); a moving block feels a smaller kinetic coefficient. The block is treated as a particle, so tipping over is not checked.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="friction" />
      </Stack>
    </Screen>
  );
}
