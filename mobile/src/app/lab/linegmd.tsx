import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { LINEGMD_EXAMPLES, fmtLineGmd, parseLineGmd, solveLineGmd, type LineGmdFields, type LineGmdResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const WIDE = 310;

/** Where the three phases stand, seen along the line. Conductors are drawn larger than life. */
function Tower({ r }: { r: LineGmdResult }) {
  const { c } = useTheme();
  const { ab, bc, ca, bundle } = r.input;
  const xs = r.corners.map((p) => p.x);
  const ys = r.corners.map((p) => p.y);
  const span = Math.max(...xs) - Math.min(...xs);
  const k = Math.min(230 / span, 150 / Math.max(0.01, Math.max(...ys)));
  const base = Math.max(...ys) * k + 38;
  const left = (WIDE - span * k) / 2 - Math.min(...xs) * k;
  const at = r.corners.map((p) => ({ x: left + p.x * k, y: base - p.y * k }));
  const flat = Math.max(...ys) * k < 14;
  const sides = [
    [0, 1, ab],
    [1, 2, bc],
    [2, 0, ca],
  ] as const;
  const longest = Math.max(ab, bc, ca);
  return (
    <Svg width={WIDE} height={base + 48}>
      <G>
        {sides.map(([i, j, d]) => {
          const under = flat && d === longest;
          const drop = under ? 26 : 0;
          const [p, q] = [at[i]!, at[j]!];
          const mx = (p.x + q.x) / 2;
          const my = (p.y + q.y) / 2;
          const low = Math.abs(p.y - q.y) < 1;
          return (
            <G key={`${i}${j}`}>
              <Line x1={p.x} y1={p.y + drop} x2={q.x} y2={q.y + drop} stroke={c.textMuted} strokeWidth={1.4} strokeDasharray="4 4" />
              <SvgText x={low ? mx : mx + (mx < WIDE / 2 ? -10 : 10)} y={low ? my + drop + (flat && !under ? -8 : 16) : my} fontSize={12} textAnchor={low ? 'middle' : mx < WIDE / 2 ? 'end' : 'start'} fill={c.text}>
                {`${fmtLineGmd(d)} m`}
              </SvgText>
            </G>
          );
        })}
        {at.map((p, i) => (
          <G key={i}>
            {Array.from({ length: bundle }, (_, n) => {
              const a = (2 * Math.PI * n) / bundle + (bundle === 4 ? Math.PI / 4 : bundle === 3 ? -Math.PI / 2 : 0);
              const away = bundle > 1 ? 8 : 0;
              return <Circle key={n} cx={p.x + away * Math.cos(a)} cy={p.y + away * Math.sin(a)} r={bundle > 1 ? 4.5 : 7} fill={c.accent} stroke={c.card} strokeWidth={1} />;
            })}
            <SvgText x={p.x} y={p.y - 17} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {'abc'[i]}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const START = LINEGMD_EXAMPLES[0]!.fields;

export default function LineGmdLab() {
  const { c } = useTheme();
  const [t, setT] = useState<LineGmdFields>(START);
  const parsed = parseLineGmd(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LineGmdResult>(() => solveLineGmd(parseLineGmd(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLineGmd(parsed.values));
  const r = last;
  const f = fmtLineGmd;

  return (
    <Screen title="Inductance of an overhead line" subtitle="How the distance between three phases and the thickness of each conductor set the inductance and capacitance." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {LINEGMD_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`gmd-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="a–b (m)" value={t.ab} onChangeText={(ab) => setT({ ...t, ab })} keyboardType="decimal-pad" testID="gmd-ab" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="b–c (m)" value={t.bc} onChangeText={(bc) => setT({ ...t, bc })} keyboardType="decimal-pad" testID="gmd-bc" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="c–a (m)" value={t.ca} onChangeText={(ca) => setT({ ...t, ca })} keyboardType="decimal-pad" testID="gmd-ca" />
              </View>
            </Row>
            <Input label="Radius of one conductor (cm)" value={t.radius} onChangeText={(radius) => setT({ ...t, radius })} keyboardType="decimal-pad" testID="gmd-radius" />
            <T variant="small">Conductors in each phase</T>
            <Row wrap gap={space.xs}>
              {([1, 2, 3, 4] as const).map((n) => (
                <Chip key={n} label={String(n)} selected={t.bundle === n} onPress={() => setT({ ...t, bundle: n })} testID={`gmd-bundle-${n}`} />
              ))}
            </Row>
            <Input label="Spacing inside a bundle (cm)" value={t.side} onChangeText={(side) => setT({ ...t, side })} keyboardType="decimal-pad" testID="gmd-side" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gmd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="gmd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Looking along the line</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Phases a, b and c. a to b ${f(r.input.ab)} metres, b to c ${f(r.input.bc)} metres, c to a ${f(r.input.ca)} metres. ${r.input.bundle} conductor${r.input.bundle > 1 ? 's' : ''} in each phase.`} style={{ alignItems: 'center' }}>
              <Tower r={r} />
            </View>
            <T variant="caption" tone="muted">Distances are to scale; the conductors are drawn much larger.</T>
            <T variant="small" testID="gmd-means">{`GMD = ∛(${f(r.input.ab)} × ${f(r.input.bc)} × ${f(r.input.ca)}) = ${f(r.gmd)} m. GMR = ${f(r.now.gmrL * 100)} cm for inductance and ${f(r.now.gmrC * 100)} cm for capacitance.`}</T>
            <T variant="small" testID="gmd-work">{`L = 0.2 ln(${f(r.gmd * 100)} / ${f(r.now.gmrL * 100)}) = ${f(r.now.L)} mH per km.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What a bundle changes</T>
            <MonoTable label="One to four conductors in each phase" header={['n', 'GMR cm', 'mH/km', 'Ω/km', 'µF/km', 'surge Ω']} rows={r.rows.map((q) => [String(q.bundle), f(q.gmrL * 100), q.L.toFixed(3), q.X.toFixed(3), q.C.toFixed(5), q.surge.toFixed(0)])} testID="gmd-table" />
            <T variant="small">{`Same conductor each time, ${f(r.input.side)} cm between neighbours in a bundle. The surge impedance is √(L / C).`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"GMD = ∛(Dab · Dbc · Dca)\nr′ = e^(−1/4) r = 0.7788 r\ntwo conductors: GMR = √(r′ d)\nL = 0.2 ln(GMD / GMR) mH/km\nC = 0.05563 / ln(GMD / GMR) µF/km"}
            </T>
            <T variant="small">{"Only the ratio GMD / GMR counts, and inside a logarithm. Doubling the distance between the phases adds just 0.139 mH per km."}</T>
            <T variant="small">{"For inductance the radius shrinks to 0.7788 r, because there is also magnetic field inside a solid conductor. For capacitance use r itself, since the charge sits on the surface."}</T>
            <T variant="small">{"A bundle acts like one very thick conductor. That lowers the reactance, so the line can carry more power, and it weakens the electric field at the surface, which reduces corona."}</T>
            <T variant="small">{"In a flat line the middle phase differs from the outer two. Transposition swaps the places along the way, so each phase gets the same average."}</T>
            <T variant="caption" tone="faint">
              {"The line is assumed fully transposed, with the ground and earth wires ignored. The conductors are taken as solid and round; for a stranded cable use the GMR in the maker's table. The bundle formula needs phases much further apart than the conductors of one bundle."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="linegmd" />
      </Stack>
    </Screen>
  );
}
