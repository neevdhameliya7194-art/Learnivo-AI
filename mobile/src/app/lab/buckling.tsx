import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { BUCKLING_ENDS, bucklingMode, parseBuckling, showBuck, solveBuckling, type BucklingEnds, type BucklingResult, type BucklingSection } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  length: string;
  d1: string;
  d2: string;
  modulus: string;
  crushing: string;
  rankine: string;
  safety: string;
}
type Ex = { label: string; ends: BucklingEnds; section: BucklingSection; f: Fields };
const EXAMPLES: Ex[] = [
  { label: 'Pinned steel rod', ends: 'pinned', section: 'solid', f: { length: '2', d1: '50', d2: '40', modulus: '200', crushing: '320', rankine: '7500', safety: '3' } },
  { label: 'Flagpole tube', ends: 'fixedFree', section: 'hollow', f: { length: '2.5', d1: '60', d2: '45', modulus: '200', crushing: '320', rankine: '7500', safety: '3' } },
  { label: 'Fixed strut 60 × 100', ends: 'fixedFixed', section: 'rect', f: { length: '4', d1: '60', d2: '100', modulus: '200', crushing: '320', rankine: '7500', safety: '2.5' } },
  { label: 'Short column', ends: 'fixedPinned', section: 'solid', f: { length: '1', d1: '50', d2: '40', modulus: '200', crushing: '320', rankine: '7500', safety: '3' } },
  { label: 'Cast-iron pipe', ends: 'pinned', section: 'hollow', f: { length: '3', d1: '50', d2: '40', modulus: '100', crushing: '550', rankine: '1600', safety: '4' } },
];
const SECTIONS: { id: BucklingSection; label: string }[] = [
  { id: 'solid', label: 'Solid round' },
  { id: 'hollow', label: 'Hollow round' },
  { id: 'rect', label: 'Rectangle' },
];
const keyOf = (ends: BucklingEnds, section: BucklingSection, f: Fields) => JSON.stringify([ends, section, f]);

/** The column with its supports and first buckled shape, then stress against slenderness. */
function Picture({ r, width }: { r: BucklingResult; width: number }) {
  const { c } = useTheme();
  const height = 250;
  const top = 16;
  const bottom = height - 50;
  // Column sketch on the left.
  const cx = 44;
  const colH = bottom - top;
  const ends = r.input.ends;
  const shape: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const s = i / 40;
    const x = cx + 22 * bucklingMode(ends, s);
    const y = bottom - s * colH;
    shape.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const fixedBottom = ends !== 'pinned';
  const topKind = ends === 'pinned' || ends === 'fixedPinned' ? 'pin' : ends === 'fixedFixed' ? 'fixed' : 'free';
  // Chart on the right: stress (MPa) against slenderness Le/k.
  const left = 120;
  const pad = { l: left + 34, r: 10 };
  const sc = r.input.crushing;
  const E = r.input.modulus * 1000;
  const lmax = Math.max(200, r.slenderness * 1.25, r.limit * 1.5);
  const smax = sc * 1.15;
  const px = (l: number) => pad.l + (l / lmax) * (width - pad.l - pad.r);
  const py = (s: number) => bottom - (s / smax) * (bottom - top);
  const a = 1 / r.input.rankine;
  // Euler's curve meets the crushing line exactly at the limiting slenderness; above σc it is drawn dashed.
  const atLimit = `${px(r.limit).toFixed(1)},${py(sc).toFixed(1)}`;
  const euler: string[] = [`M${atLimit}`];
  const eulerShort: string[] = [];
  const rankine: string[] = [];
  const lStart = Math.PI * Math.sqrt(E / smax);
  for (let i = 0; i <= 120; i++) {
    const l = (lmax * i) / 120;
    rankine.push(`${i === 0 ? 'M' : 'L'}${px(l).toFixed(1)},${py(sc / (1 + a * l * l)).toFixed(1)}`);
    const pt = `${px(l).toFixed(1)},${py((Math.PI ** 2 * E) / (l * l)).toFixed(1)}`;
    if (l >= lStart && l < r.limit) eulerShort.push(`${eulerShort.length === 0 ? 'M' : 'L'}${pt}`);
    if (l > r.limit) euler.push(`L${pt}`);
  }
  if (eulerShort.length > 0) eulerShort.push(`L${atLimit}`);
  const rankStress = (r.rankineLoad * 1000) / r.area;
  const eulerIn = r.eulerStress <= smax;
  return (
    <Svg width={width} height={height}>
      <G>
        {/* Bottom support */}
        {fixedBottom ? (
          <Rect x={cx - 18} y={bottom} width={36} height={8} fill={c.text} fillOpacity={0.35} />
        ) : (
          <Path d={`M${cx},${bottom} L${cx - 9},${bottom + 12} L${cx + 9},${bottom + 12} Z`} fill="none" stroke={c.text} strokeWidth={1.5} />
        )}
        {/* Top support */}
        {topKind === 'fixed' ? <Rect x={cx - 18} y={top - 8} width={36} height={8} fill={c.text} fillOpacity={0.35} /> : null}
        {topKind === 'pin' ? <Path d={`M${cx},${top} L${cx - 9},${top - 12} L${cx + 9},${top - 12} Z`} fill="none" stroke={c.text} strokeWidth={1.5} /> : null}
        {/* Straight column and buckled shape */}
        <Line x1={cx} y1={bottom} x2={cx} y2={top} stroke={c.text} strokeOpacity={0.35} strokeWidth={6} />
        <Path d={shape.join(' ')} stroke={c.accent} strokeWidth={3} fill="none" />
        {/* The load */}
        <Line x1={cx + (topKind === 'free' ? 22 : 0)} y1={top - (topKind === 'free' ? 22 : 14)} x2={cx + (topKind === 'free' ? 22 : 0)} y2={top - (topKind === 'free' ? 4 : 13)} stroke={c.warning} strokeWidth={2} />
        <SvgText x={cx} y={height - 18} fontSize={10} fill={c.text} textAnchor="middle">
          {BUCKLING_ENDS.find((e) => e.id === ends)!.factorText}
        </SvgText>
        <SvgText x={cx} y={height - 4} fontSize={10} fill={c.text} textAnchor="middle">
          {`= ${showBuck(r.le / 1000)} m`}
        </SvgText>
      </G>
      <G>
        <Line x1={pad.l} y1={bottom} x2={width - pad.r} y2={bottom} stroke={c.text} strokeOpacity={0.4} />
        <Line x1={pad.l} y1={top} x2={pad.l} y2={bottom} stroke={c.text} strokeOpacity={0.4} />
        <SvgText x={pad.l - 4} y={py(sc) + 3} fontSize={9} fill={c.text} textAnchor="end">
          {showBuck(sc)}
        </SvgText>
        <SvgText x={pad.l - 4} y={bottom} fontSize={9} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={left} y={top + 4} fontSize={9} fill={c.text}>
          MPa
        </SvgText>
        <SvgText x={pad.l} y={bottom + 14} fontSize={9} fill={c.text}>
          0
        </SvgText>
        <SvgText x={width - pad.r} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="end">
          {`Le/k = ${showBuck(lmax)}`}
        </SvgText>
        <Line x1={pad.l} y1={py(sc)} x2={width - pad.r} y2={py(sc)} stroke={c.text} strokeDasharray="2 3" strokeOpacity={0.7} />
        <Line x1={px(r.limit)} y1={top} x2={px(r.limit)} y2={bottom} stroke={c.warning} strokeDasharray="3 3" strokeWidth={1.5} />
        <SvgText x={px(r.limit)} y={bottom + 28} fontSize={9} fill={c.text} textAnchor="middle">
          {`limit ${showBuck(r.limit)}`}
        </SvgText>
        {eulerShort.length > 1 ? <Path d={eulerShort.join(' ')} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4 4" fill="none" /> : null}
        <Path d={euler.join(' ')} stroke={c.secondary} strokeWidth={2.5} fill="none" />
        <Path d={rankine.join(' ')} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Line x1={px(r.slenderness)} y1={top} x2={px(r.slenderness)} y2={bottom} stroke={c.text} strokeOpacity={0.3} />
        {eulerIn ? <Circle cx={px(r.slenderness)} cy={py(r.eulerStress)} r={4.5} fill="none" stroke={c.secondary} strokeWidth={2} /> : null}
        <Circle cx={px(r.slenderness)} cy={py(rankStress)} r={4.5} fill={c.accent} />
      </G>
    </Svg>
  );
}

export default function BucklingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [ends, setEnds] = useState<BucklingEnds>(e0.ends);
  const [section, setSection] = useState<BucklingSection>(e0.section);
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseBuckling(ends, section, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BucklingResult>(() => solveBuckling(parseBuckling(e0.ends, e0.section, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBuckling(parsed.values));
  const r = last;
  const field = (key: keyof Fields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 140 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="decimal-pad" testID={`bk-${key}`} />
    </View>
  );

  return (
    <Screen title="Buckling of columns" subtitle="Euler's crippling load for four end conditions, slenderness ratio and its limit, and the Rankine–Gordon safe load." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keyOf(ends, section, f) === keyOf(e.ends, e.section, e.f)}
                  onPress={() => {
                    setEnds(e.ends);
                    setSection(e.section);
                    setF(e.f);
                  }}
                  testID={`bk-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {BUCKLING_ENDS.map((e) => (
                <Chip key={e.id} label={e.name} selected={ends === e.id} onPress={() => setEnds(e.id)} testID={`bk-ends-${e.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SECTIONS.map((s) => (
                <Chip key={s.id} label={s.label} selected={section === s.id} onPress={() => setSection(s.id)} testID={`bk-section-${s.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('length', 'Length L (m)')}
              {field('d1', section === 'rect' ? 'Width b (mm)' : section === 'hollow' ? 'Outer diameter D (mm)' : 'Diameter D (mm)')}
              {section !== 'solid' ? field('d2', section === 'rect' ? 'Depth h (mm)' : 'Inner diameter d (mm)') : null}
            </Row>
            <Row wrap gap={space.sm}>
              {field('modulus', 'Young’s modulus E (GPa)')}
              {field('crushing', 'Crushing stress σc (MPa)')}
              {field('rankine', 'Rankine constant 1/a')}
              {field('safety', 'Factor of safety')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Typical values: mild steel E = 200 GPa, σc = 320 MPa, 1/a = 7500; cast iron E = 100 GPa, σc = 550 MPa, 1/a = 1600; timber σc = 50 MPa, 1/a = 750.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.steps.map((s, i) => (
                <T key={i} variant="small" testID="bk-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Buckled shape and stress against slenderness</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${BUCKLING_ENDS.find((e) => e.id === r.input.ends)!.name}, effective length ${showBuck(r.le / 1000)} metres, buckled in its first mode. Chart of stress against slenderness: this column is at slenderness ${showBuck(r.slenderness)}, ${r.eulerValid ? 'above' : 'below'} the Euler limit of ${showBuck(r.limit)}. Euler stress ${showBuck(r.eulerStress)} MPa, Rankine stress ${showBuck((r.rankineLoad * 1000) / r.area)} MPa.`}
            >
              <Picture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Buckled shape; Rankine stress" />
              <LegendItem color={c.secondary} mark="━" label="Euler stress (dashed where not valid)" />
              <LegendItem color={c.warning} mark="┊" label="Limiting slenderness" />
              <LegendItem color={c.text} mark="┅" label="Crushing stress σc" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Euler: P = π²EI/Le². Use the least I, because a column buckles about its weaker axis. Effective length: both pinned L, fixed–free 2L, both fixed L/2, fixed–pinned L/√2.'}</T>
            <T variant="small">{'Slenderness λ = Le/k with k = √(I/A). Euler is valid only for long columns, λ ≥ π√(E/σc) (about 80 for mild steel); shorter columns fail closer to crushing.'}</T>
            <T variant="small">{'Rankine–Gordon: P = σc·A/(1 + a·λ²) blends crushing and buckling. With a = σc/(π²E), 1/P = 1/Pcrush + 1/PEuler; the textbook constants are found by experiment, so for very slender columns Rankine can come out a little above Euler.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal straight columns of one elastic material with a central (axial) load. Eccentric loads (secant formula), initial crookedness, the Johnson parabola, code design curves (such as IS 800) and local buckling of thin walls are not covered. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="buckling" />
      </Stack>
    </Screen>
  );
}
