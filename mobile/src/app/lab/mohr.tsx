import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { analyseStress, checkStress, fmtStress, type MohrResult, type StressState } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'General state', sx: '-20', sy: '90', txy: '60', theta: '' },
  { label: 'Uniaxial tension', sx: '100', sy: '0', txy: '0', theta: '30' },
  { label: 'Pure shear', sx: '0', sy: '0', txy: '40', theta: '' },
  { label: 'Biaxial', sx: '100', sy: '60', txy: '0', theta: '' },
  { label: 'Tension and shear', sx: '80', sy: '-40', txy: '-25', theta: '20' },
] as const;
const START = EXAMPLES[0];
const num = (text: string): number | null => {
  const t = text.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
};
const two = (v: number) => fmtStress(Math.round(v * 100) / 100);

interface Shown {
  s: StressState;
  theta: number | null;
}

/** The circle with the shear axis positive downward, so that angles turn the same way as on the element. */
function MohrCircle({ s, r, size }: { s: StressState; r: MohrResult; size: number }) {
  const { c } = useTheme();
  const pad = 22;
  const lo = Math.min(r.s2, 0);
  const hi = Math.max(r.s1, 0);
  const span = Math.max(hi - lo, 2 * r.radius, 1e-9);
  const scale = (size - 2 * pad) / span;
  const x = (v: number) => pad + (v - lo) * scale + (size - 2 * pad - (hi - lo) * scale) / 2;
  const mid = size / 2;
  const y = (t: number) => mid + t * scale;
  const point = (sig: number, tau: number, color: string, key: string, big = false) => <Circle key={key} cx={x(sig)} cy={y(tau)} r={big ? 6 : 5} fill={color} stroke={c.card} strokeWidth={1.5} />;
  return (
    <Svg width={size} height={size}>
      <Line x1={6} y1={mid} x2={size - 6} y2={mid} stroke={c.textFaint} strokeWidth={1.5} />
      <Line x1={x(0)} y1={8} x2={x(0)} y2={size - 8} stroke={c.textFaint} strokeWidth={1.5} />
      <Circle cx={x(r.centre)} cy={mid} r={Math.max(1.5, r.radius * scale)} fill={c.accent} fillOpacity={0.1} stroke={c.accent} strokeWidth={2.5} />
      <Line x1={x(s.sx)} y1={y(s.txy)} x2={x(s.sy)} y2={y(-s.txy)} stroke={c.secondary} strokeWidth={2} />
      {r.plane ? <Line x1={x(r.centre)} y1={mid} x2={x(r.plane.sn)} y2={y(r.plane.tn)} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" /> : null}
      {point(r.centre, 0, c.textMuted, 'c')}
      {point(r.s1, 0, c.accent, 's1', true)}
      {point(r.s2, 0, c.accent, 's2', true)}
      {point(s.sx, s.txy, c.secondary, 'x')}
      {point(s.sy, -s.txy, c.secondary, 'y')}
      {r.plane ? point(r.plane.sn, r.plane.tn, c.warning, 'p') : null}
    </Svg>
  );
}

export default function MohrLab() {
  const { c } = useTheme();
  const [sxText, setSx] = useState<string>(START.sx);
  const [syText, setSy] = useState<string>(START.sy);
  const [txyText, setTxy] = useState<string>(START.txy);
  const [thetaText, setTheta] = useState<string>(START.theta);
  const sx = num(sxText);
  const sy = num(syText);
  const txy = num(txyText);
  const theta = thetaText.trim() ? num(thetaText) : null;
  const need = (text: string, v: number | null) => (v === null ? (text.trim() ? 'Type a number, such as 60 or -20.' : 'Type a value (0 if there is none).') : null);
  const thetaError = thetaText.trim() && theta === null ? 'Type an angle in degrees, such as 30, or leave it empty.' : theta !== null ? checkStress({ sx: 0, sy: 0, txy: 0 }, theta) : null;
  const fresh: Shown | null = sx !== null && sy !== null && txy !== null && !thetaError && !checkStress({ sx, sy, txy }, theta) ? { s: { sx, sy, txy }, theta } : null;
  // The last valid state stays on screen while a mistake is being corrected.
  const [shown, setShown] = useState<Shown>({ s: { sx: -20, sy: 90, txy: 60 }, theta: null });
  if (fresh && JSON.stringify(fresh) !== JSON.stringify(shown)) setShown(fresh);
  const r = useMemo(() => analyseStress(shown.s, shown.theta), [shown]);
  const { s } = shown;

  const legend = [
    { color: c.accent, text: `σ1 = ${two(r.s1)} and σ2 = ${two(r.s2)}, where the circle crosses the σ axis` },
    { color: c.secondary, text: `X (${fmtStress(s.sx)}, ${fmtStress(s.txy)}) and Y (${fmtStress(s.sy)}, ${fmtStress(-s.txy)}): the x and y faces, joined by a diameter` },
    { color: c.textMuted, text: `Centre (${two(r.centre)}, 0), radius ${two(r.radius)}` },
    ...(r.plane ? [{ color: c.warning, text: `The plane at ${fmtStress(r.plane.theta)}°: (${two(r.plane.sn)}, ${two(r.plane.tn)}), turned 2θ = ${fmtStress(2 * r.plane.theta)}° from X` }] : []),
  ];

  return (
    <Screen title="Mohr's circle" subtitle="Principal stresses, maximum shear and the stresses on any plane, for plane stress." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={sxText === e.sx && syText === e.sy && txyText === e.txy && thetaText === e.theta}
                  onPress={() => {
                    setSx(e.sx);
                    setSy(e.sy);
                    setTxy(e.txy);
                    setTheta(e.theta);
                  }}
                  testID={`mohr-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="σx (MPa)" value={sxText} onChangeText={setSx} keyboardType="numbers-and-punctuation" error={need(sxText, sx)} testID="mohr-sx" />
              </View>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="σy (MPa)" value={syText} onChangeText={setSy} keyboardType="numbers-and-punctuation" error={need(syText, sy)} testID="mohr-sy" />
              </View>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="τxy (MPa)" value={txyText} onChangeText={setTxy} keyboardType="numbers-and-punctuation" error={need(txyText, txy)} testID="mohr-txy" />
              </View>
            </Row>
            <Input label="Plane angle θ in degrees (optional)" value={thetaText} onChangeText={setTheta} keyboardType="numbers-and-punctuation" placeholder="none" error={thetaError} testID="mohr-theta" />
            <T variant="caption" tone="faint">
              Tension is positive. τxy is positive when it points in the +y direction on the face whose outward normal is +x. θ is measured anticlockwise from the x axis to the normal of the plane.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mohr-principal" accessibilityLiveRegion="polite">
              σ1 = {two(r.s1)} MPa, σ2 = {two(r.s2)} MPa
            </T>
            <T variant="bodyStrong" testID="mohr-shear">
              Maximum in-plane shear = {two(r.tauMax)} MPa
            </T>
            <T variant="small" testID="mohr-angles">
              {r.thetaP1 === null ? 'Every direction is a principal direction.' : `Principal planes at ${two(r.thetaP1)}° (σ1) and ${two(r.thetaP2!)}° (σ2); maximum shear on the plane at ${two(r.thetaS!)}°, where the normal stress is ${two(r.centre)} MPa.`}
            </T>
            {r.tauAbsMax > r.tauMax + 1e-9 ? (
              <T variant="small" tone="muted" testID="mohr-absolute">
                Largest shear in the material (third principal stress zero) = {two(r.tauAbsMax)} MPa, out of the plane.
              </T>
            ) : null}
            {r.plane ? (
              <T variant="bodyStrong" testID="mohr-plane">
                On the plane at {fmtStress(r.plane.theta)}°: σ = {two(r.plane.sn)} MPa, τ = {two(r.plane.tn)} MPa
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circle</T>
            <Row wrap gap={space.md} style={{ alignItems: 'center' }}>
              <View accessible accessibilityRole="image" accessibilityLabel={`Mohr's circle. ${legend.map((l) => l.text).join('. ')}.`}>
                <MohrCircle s={s} r={r} size={240} />
              </View>
              <View style={{ flex: 1, minWidth: 180, gap: 6 }}>
                {legend.map((l) => (
                  <Row key={l.text} gap={space.xs} style={{ alignItems: 'flex-start' }}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: l.color, marginTop: 4 }} />
                    <T variant="small" style={{ flex: 1 }} testID="mohr-legend">
                      {l.text}
                    </T>
                  </Row>
                ))}
              </View>
            </Row>
            <T variant="caption" tone="faint">
              σ runs to the right and τ is drawn positive downward, so a turn of θ on the element is a turn of 2θ the same way on the circle.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((step, i) => (
              <T key={i} variant="small" testID="mohr-step">
                {i + 1}. {step}
              </T>
            ))}
          </Stack>
        </Card>
        <PractiseLink topics="mohr" />
      </Stack>
    </Screen>
  );
}
