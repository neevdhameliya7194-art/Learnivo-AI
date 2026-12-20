import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { FAILTHEORY_EXAMPLES, FAILTHEORY_IDS, FAILTHEORY_NAMES, failEnvelope, parseFailTheory, showFail, solveFailTheory, type FailTheoryId, type FailTheoryMode, type FailTheoryResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Colours = ReturnType<typeof useTheme>['c'];
const STYLE: Record<FailTheoryId, { color: (c: Colours) => string; dash?: string; mark: string }> = {
  rankine: { color: (c) => c.textMuted, dash: '6 4', mark: '┅' },
  tresca: { color: (c) => c.danger, mark: '━' },
  venant: { color: (c) => c.warning, dash: '2 3', mark: '┈' },
  haigh: { color: (c) => c.secondary, dash: '8 3 2 3', mark: '╍' },
  mises: { color: (c) => c.accent, mark: '━' },
};

/** The five envelopes in the σ1/Sy–σ2/Sy plane, the load point and the load line from the origin. */
function Envelopes({ r, width }: { r: FailTheoryResult; width: number }) {
  const { c } = useTheme();
  const nu = r.input.nu;
  const curves = FAILTHEORY_IDS.map((id) => ({ id, pts: failEnvelope(id, nu, 240) }));
  const u = r.s1 / r.input.yieldStrength;
  const v = r.s2 / r.input.yieldStrength;
  const reach = Math.max(1.25, ...curves.flatMap((k) => k.pts.flatMap(([a, b]) => [Math.abs(a), Math.abs(b)])), Math.abs(u), Math.abs(v)) * 1.08;
  const size = Math.min(Math.max(width, 260), 380);
  const half = size / 2;
  const sc = (half - 16) / reach;
  const X = (a: number) => half + a * sc;
  const Y = (b: number) => half - b * sc;
  const far = reach / Math.max(Math.abs(u), Math.abs(v), 1e-9);
  return (
    <Svg width={size} height={size}>
      <Line x1={8} y1={half} x2={size - 8} y2={half} stroke={c.border} strokeWidth={1} />
      <Line x1={half} y1={8} x2={half} y2={size - 8} stroke={c.border} strokeWidth={1} />
      <SvgText x={size - 10} y={half - 6} fontSize={11} textAnchor="end" fill={c.text}>
        σ1/Sy
      </SvgText>
      <SvgText x={half + 6} y={18} fontSize={11} fill={c.text}>
        σ2/Sy
      </SvgText>
      {[-1, 1].map((t) => (
        <G key={t}>
          <SvgText x={X(t)} y={half + 14} fontSize={10} textAnchor="middle" fill={c.text}>
            {t === 1 ? '1' : '−1'}
          </SvgText>
          <SvgText x={half - 6} y={Y(t) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {t === 1 ? '1' : '−1'}
          </SvgText>
        </G>
      ))}
      {curves.map(({ id, pts }) => (
        <Polygon key={id} points={pts.map(([a, b]) => `${X(a)},${Y(b)}`).join(' ')} fill="none" stroke={STYLE[id].color(c)} strokeWidth={id === r.strictest ? 3 : 1.8} strokeDasharray={STYLE[id].dash} />
      ))}
      <Line x1={X(0)} y1={Y(0)} x2={X(u * far)} y2={Y(v * far)} stroke={c.text} strokeWidth={1} strokeDasharray="3 3" />
      <Circle cx={X(u)} cy={Y(v)} r={6} fill={c.text} />
    </Svg>
  );
}

const solve = (mode: FailTheoryMode, a: string, b: string, cc: string, sy: string, nu: string, n: string) => {
  const p = parseFailTheory(mode, a, b, cc, sy, nu, n);
  return p.values ? { r: solveFailTheory(p.values) } : { error: p.error };
};

const first = FAILTHEORY_EXAMPLES[0];

export default function FailTheoryLab() {
  const { c } = useTheme();
  const [mode, setMode] = useState<FailTheoryMode>(first.mode);
  const [a, setA] = useState<string>(first.a);
  const [b, setB] = useState<string>(first.b);
  const [cc, setCc] = useState<string>(first.c);
  const [sy, setSy] = useState<string>(first.sy);
  const [nu, setNu] = useState<string>(first.nu);
  const [n, setN] = useState<string>(first.n);
  const [width, setWidth] = useState(320);
  const now = solve(mode, a, b, cc, sy, nu, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FailTheoryResult>(() => solve(first.mode, first.a, first.b, first.c, first.sy, first.nu, first.n).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const shaft = r.input.mode === 'shaft';

  return (
    <Screen title="Theories of failure" subtitle="Rankine, Tresca, St Venant, Haigh and von Mises turn a combined stress into one equivalent stress to compare with the yield strength." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FAILTHEORY_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && a === e.a && b === e.b && cc === e.c && sy === e.sy && nu === e.nu && n === e.n}
                  onPress={() => {
                    setMode(e.mode);
                    setA(e.a);
                    setB(e.b);
                    setCc(e.c);
                    setSy(e.sy);
                    setNu(e.nu);
                    setN(e.n);
                  }}
                  testID={`ft-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Stress at a point" selected={mode === 'stress'} onPress={() => setMode('stress')} testID="ft-mode-stress" />
              <Chip label="Shaft: bending and torque" selected={mode === 'shaft'} onPress={() => setMode('shaft')} testID="ft-mode-shaft" />
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 90 }}>
                <Input label={mode === 'stress' ? 'σx (MPa)' : 'Bending moment M (N·m)'} value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="ft-a" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 90 }}>
                <Input label={mode === 'stress' ? 'σy (MPa)' : 'Torque T (N·m)'} value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="ft-b" />
              </View>
              {mode === 'stress' ? (
                <View style={{ flexGrow: 1, flexBasis: 90 }}>
                  <Input label="τxy (MPa)" value={cc} onChangeText={setCc} keyboardType="numbers-and-punctuation" testID="ft-c" />
                </View>
              ) : null}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 90 }}>
                <Input label="Yield strength Sy (MPa)" value={sy} onChangeText={setSy} keyboardType="decimal-pad" testID="ft-sy" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 90 }}>
                <Input label="Poisson's ratio ν" value={nu} onChangeText={setNu} keyboardType="decimal-pad" testID="ft-nu" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 90 }}>
                <Input label="Factor of safety n" value={n} onChangeText={setN} keyboardType="decimal-pad" testID="ft-n" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="ft-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Plane stress (σ3 = 0) in a material with the same yield strength in tension and compression.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ft-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Failure envelopes</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The five failure envelopes in the σ1–σ2 plane, with the stress point at σ1 = ${showFail(r.s1)} MPa, σ2 = ${showFail(r.s2)} MPa. The point is safe while it lies inside an envelope.`}
            >
              <Envelopes r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {FAILTHEORY_IDS.map((id) => (
                <LegendItem key={id} color={STYLE[id].color(c)} mark={STYLE[id].mark} label={FAILTHEORY_NAMES[id].name} />
              ))}
              <LegendItem color={c.text} mark="●" label={shaft ? 'stress at the von Mises diameter' : 'the stress point'} />
            </Row>
            <T variant="caption" tone="faint">
              {'Scaled by Sy: a point inside an envelope is safe by that theory. Moving out along the dashed load line, the first envelope crossed is the strictest theory (drawn thicker).'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Theory by theory</T>
            <MonoTable
              label="Theory by theory"
              header={shaft ? ['Theory', 'Least diameter (mm)'] : ['Theory', 'σe (MPa)', 'n = Sy/σe', 'Safe?']}
              rows={r.rows.map((x) => (shaft ? [FAILTHEORY_NAMES[x.id].name, showFail(x.diameter!)] : [FAILTHEORY_NAMES[x.id].name, showFail(x.sigmaE), showFail(x.fos), x.safe ? 'yes' : 'NO']))}
              testID="ft-table"
            />
            {shaft ? null : (
              <T variant="small" testID="ft-principal">
                {`Principal stresses: σ1 = ${showFail(r.s1)} MPa, σ2 = ${showFail(r.s2)} MPa; largest shear stress ${showFail(Math.max(Math.abs(r.s1), Math.abs(r.s2), Math.abs(r.s1 - r.s2)) / 2)} MPa.`}
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Tresca: σ1 − σ3 = Sy (shear yield Sy/2). von Mises: √(σ1² − σ1σ2 + σ2²) = Sy (shear yield Sy/√3 ≈ 0.577 Sy). For ductile metals von Mises fits tests best; Tresca is safer and simpler.'}</T>
            <T variant="small">{'Rankine ignores shear and suits brittle materials. St Venant and Haigh depend on Poisson’s ratio and are mostly of historical interest.'}</T>
            <T variant="small">{'Shafts: d³ = (32n/πSy)·√(M² + T²) by Tresca and (32n/πSy)·√(M² + ¾T²) by von Mises.'}</T>
            <T variant="caption" tone="faint">
              {'Static loads only: no stress concentration, fatigue or shock factors. Brittle materials with different tensile and compressive strengths need Coulomb–Mohr or modified Mohr instead.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="failtheory" />
      </Stack>
    </Screen>
  );
}
