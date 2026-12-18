import { describeDiagram, latexToText, samplePlot, type StudyDiagram } from '@learnivo/shared';
import { ArrowDown, RotateCcw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';

/**
 * Draws one diagram from a chapter's notes (ADR-281). Graphs are drawn from the equation itself, energy
 * profiles from their checked levels, and processes as steps, so a picture never disagrees with its label.
 */
export function StudyDiagramView({ diagram }: { diagram: StudyDiagram }) {
  const { c } = useTheme();
  return (
    <View testID="study-diagram" accessible accessibilityRole="image" accessibilityLabel={`Diagram. ${describeDiagram(diagram)}`} style={[styles.box, { borderColor: c.border, backgroundColor: c.cardAlt }]}>
      <T variant="smallStrong" style={{ color: c.text }}>
        {label(diagram.title)}
      </T>
      {diagram.kind === 'plot' ? <Plot d={diagram} /> : diagram.kind === 'energy' ? <Energy d={diagram} /> : <Flow d={diagram} />}
      {diagram.caption ? (
        <T variant="small" tone="muted">
          {label(diagram.caption)}
          {diagram.kind === 'plot' ? ' Illustrative values.' : ''}
        </T>
      ) : null}
    </View>
  );
}

/** Axis and curve labels arrive as plain text with bits of TeX ([A]_t, E_a); show them as text. */
const label = (s: string) =>
  latexToText(s.replace(/\$/g, '').replace(/\bDelta\s?/g, 'Δ').replace(/\^-1\b/g, '⁻¹')).replace(/->/g, '→');

/** Three to five round-number ticks across a range. */
function ticks(lo: number, hi: number): number[] {
  const span = hi - lo;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= 5) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

const fmt = (v: number) => (Math.abs(v) >= 1000 || (Math.abs(v) < 0.01 && v !== 0) ? v.toExponential(0) : String(Number(v.toPrecision(3))));

function Plot({ d }: { d: Extract<StudyDiagram, { kind: 'plot' }> }) {
  const { c } = useTheme();
  const s = samplePlot(d);
  if (!s) return null;
  const W = 340;
  const H = 220;
  const L = 46;
  const R = 12;
  const Tp = 14;
  const B = 40;
  const X = (x: number) => L + ((x - d.xMin) / (d.xMax - d.xMin)) * (W - L - R);
  const Y = (y: number) => Tp + (1 - (y - s.yMin) / (s.yMax - s.yMin)) * (H - Tp - B);
  const colours = [c.accent, c.secondary, c.warning];
  const xt = ticks(d.xMin, d.xMax);
  const yt = ticks(s.yMin, s.yMax);
  const font = { fontFamily: fonts.body, fontSize: 10, fill: c.textMuted };
  return (
    <>
      <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', aspectRatio: W / H }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          {yt.map((v) => (
            <Line key={`y${v}`} x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={c.border} strokeWidth={0.6} />
          ))}
          <Line x1={L} x2={L} y1={Tp} y2={H - B} stroke={c.textMuted} strokeWidth={1.2} />
          <Line x1={L} x2={W - R} y1={Y(Math.max(s.yMin, Math.min(0, s.yMax)))} y2={Y(Math.max(s.yMin, Math.min(0, s.yMax)))} stroke={c.textMuted} strokeWidth={1.2} />
          {xt.map((v) => (
            <SvgText key={`xt${v}`} x={X(v)} y={H - B + 13} textAnchor="middle" {...font}>
              {fmt(v)}
            </SvgText>
          ))}
          {yt.map((v) => (
            <SvgText key={`yt${v}`} x={L - 5} y={Y(v) + 3} textAnchor="end" {...font}>
              {fmt(v)}
            </SvgText>
          ))}
          {d.marks.map((m) => (
            <Line key={`m${m.x}`} x1={X(m.x)} x2={X(m.x)} y1={Tp} y2={H - B} stroke={c.danger} strokeWidth={1} strokeDasharray="4 3" />
          ))}
          {d.marks.map((m) => (
            <SvgText key={`ml${m.x}`} x={X(m.x) + 3} y={Tp + 9} {...font} fill={c.danger}>
              {label(m.label)}
            </SvgText>
          ))}
          {s.curves.map((cv, i) => (
            <Path key={i} d={cv.points.map(([x, y], j) => `${j ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(' ')} stroke={colours[i % 3]} strokeWidth={2.4} fill="none" strokeLinejoin="round" />
          ))}
          <SvgText x={(L + W - R) / 2} y={H - 8} textAnchor="middle" {...font} fontSize={11} fill={c.text}>
            {label(d.xLabel)}
          </SvgText>
          <SvgText x={12} y={(Tp + H - B) / 2} textAnchor="middle" transform={`rotate(-90 12 ${(Tp + H - B) / 2})`} {...font} fontSize={11} fill={c.text}>
            {label(d.yLabel)}
          </SvgText>
        </Svg>
      </View>
      {s.curves.some((cv) => cv.label) && s.curves.length > 1 ? (
        <View style={styles.legend}>
          {s.curves.map((cv, i) => (
            <View key={i} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: colours[i % 3] }]} />
              <T variant="small" tone="muted">
                {label(cv.label)}
              </T>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

function Energy({ d }: { d: Extract<StudyDiagram, { kind: 'energy' }> }) {
  const { c } = useTheme();
  const W = 340;
  const H = 230;
  const L = 30;
  const Tp = 16;
  const B = 34;
  const Y = (e: number) => Tp + (1 - e / 100) * (H - Tp - B);
  const r = Y(d.reactants);
  const p = Y(d.products);
  // The curve starts at x = 95 so the Ea arrows can stand to its left without crossing it.
  const curve = (peak: number) => `M95 ${r} L130 ${r} C165 ${r} 175 ${Y(peak)} 200 ${Y(peak)} C225 ${Y(peak)} 240 ${p} 275 ${p} L${W - 44} ${p}`;
  const font = { fontFamily: fonts.body, fontSize: 10, fill: c.textMuted };
  // Ea is measured from the reactants up to the peak; ΔH from the reactants to the products.
  const arrow = (x: number, y1: number, y2: number, colour: string) => {
    const up = y2 < y1;
    const head = up ? `M${x - 4} ${y2 + 6} L${x} ${y2} L${x + 4} ${y2 + 6}` : `M${x - 4} ${y2 - 6} L${x} ${y2} L${x + 4} ${y2 - 6}`;
    return (
      <>
        <Line x1={x} x2={x} y1={y1} y2={y2} stroke={colour} strokeWidth={1.3} />
        <Path d={head} stroke={colour} strokeWidth={1.3} fill="none" />
      </>
    );
  };
  return (
    <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', aspectRatio: W / H }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <Line x1={L} x2={L} y1={Tp - 6} y2={H - B} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={W - 8} y1={H - B} y2={H - B} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={50} x2={W - 30} y1={r} y2={r} stroke={c.border} strokeWidth={1} strokeDasharray="4 3" />
        <Line x1={52} x2={200} y1={Y(d.peak)} y2={Y(d.peak)} stroke={c.border} strokeWidth={1} strokeDasharray="3 3" />
        {d.catalystPeak !== undefined ? <Line x1={72} x2={200} y1={Y(d.catalystPeak)} y2={Y(d.catalystPeak)} stroke={c.border} strokeWidth={1} strokeDasharray="3 3" /> : null}
        {d.catalystPeak !== undefined ? <Path d={curve(d.catalystPeak)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" fill="none" /> : null}
        <Path d={curve(d.peak)} stroke={c.accent} strokeWidth={2.6} fill="none" />
        {arrow(58, r, Y(d.peak) + 2, c.danger)}
        <SvgText x={54} y={(r + Y(d.peak)) / 2 + 4} textAnchor="end" {...font} fill={c.danger} fontSize={11}>
          Eₐ
        </SvgText>
        {d.catalystPeak !== undefined ? (
          <>
            {arrow(78, r, Y(d.catalystPeak) + 2, c.secondary)}
            <SvgText x={82} y={(r + Y(d.catalystPeak)) / 2 + 4} {...font} fill={c.secondary}>
              Eₐ (cat.)
            </SvgText>
          </>
        ) : null}
        {Math.abs(r - p) > 10 ? (
          <>
            {arrow(W - 34, r, p + (p > r ? -1 : 1), c.text)}
            <SvgText x={W - 30} y={(r + p) / 2 + 4} {...font} fill={c.text} fontSize={11}>
              ΔH
            </SvgText>
          </>
        ) : null}
        <SvgText x={97} y={r + 13} {...font} fill={c.text}>
          {label(d.reactantsLabel)}
        </SvgText>
        <SvgText x={262} y={p + 13} {...font} fill={c.text}>
          {label(d.productsLabel)}
        </SvgText>
        <SvgText x={200} y={Y(d.peak) - 5} textAnchor="middle" {...font}>
          Transition state
        </SvgText>
        <SvgText x={(L + W) / 2} y={H - 12} textAnchor="middle" {...font} fontSize={11} fill={c.text}>
          Reaction coordinate →
        </SvgText>
        <SvgText x={12} y={(Tp + H - B) / 2} textAnchor="middle" transform={`rotate(-90 12 ${(Tp + H - B) / 2})`} {...font} fontSize={11} fill={c.text}>
          Potential energy →
        </SvgText>
      </Svg>
    </View>
  );
}

function Flow({ d }: { d: Extract<StudyDiagram, { kind: 'flow' }> }) {
  const { c } = useTheme();
  const tints = [c.accent, c.secondary, c.warning];
  return (
    <View style={{ gap: 2 }}>
      {d.steps.map((s, i) => (
        <View key={i} style={{ alignItems: 'center', gap: 2 }}>
          <View style={[styles.step, { borderColor: tints[i % 3], backgroundColor: c.card }]}>
            <View style={[styles.stepNo, { backgroundColor: tints[i % 3] }]}>
              <T variant="smallStrong" style={{ color: '#0B1325' }}>
                {i + 1}
              </T>
            </View>
            <View style={{ flex: 1 }}>
              <T variant="body">{label(s)}</T>
            </View>
          </View>
          {i < d.steps.length - 1 ? <ArrowDown size={16} color={c.textMuted} /> : null}
        </View>
      ))}
      {d.cycle ? (
        <View style={styles.cycle}>
          <RotateCcw size={14} color={c.textMuted} />
          <T variant="small" tone="muted">
            Then back to step 1
          </T>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 4, borderRadius: 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1.5, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: space.sm, alignSelf: 'stretch' },
  stepNo: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cycle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2 },
});
