import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseIsomorphism, solveIsomorphism, type IsoResult, type SimpleGraph } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Relabelled square', g: 'A-B, B-C, C-D, D-A', h: '1-3, 3-2, 2-4, 4-1' },
  { label: 'Different degrees', g: 'A-B, B-C, C-D', h: '1-2, 1-3, 1-4' },
  { label: 'Prism and K3,3', g: 'A-B, B-C, C-A, D-E, E-F, F-D, A-D, B-E, C-F', h: '1-4, 1-5, 1-6, 2-4, 2-5, 2-6, 3-4, 3-5, 3-6' },
  { label: 'Invariants agree, still not', g: 'A-B, B-C, C-D, D-A, A-E, B-F', h: '1-2, 2-3, 3-4, 4-1, 1-5, 3-6' },
];

/** Pair colours: G vertex i and its image share one; without a mapping, vertices of equal degree share one. */
const HUES = ['#0EA5A4', '#6366F1', '#D97706', '#DB2777', '#16A34A', '#2563EB', '#DC2626', '#9333EA'];

function Drawing({ s, name, colour, focus, size }: { s: SimpleGraph; name: string; colour: (i: number) => string; focus: number | null; size: number }) {
  const { c } = useTheme();
  const n = s.vertices.length;
  const R = size / 2 - 22;
  const p = (i: number) => ({ x: size / 2 + R * Math.sin((2 * Math.PI * i) / n), y: size / 2 + 6 - R * Math.cos((2 * Math.PI * i) / n) });
  return (
    <Svg width={size} height={size + 12} accessibilityLabel={`Graph ${name}: vertices ${s.vertices.join(', ')}; edges ${s.edges.map(([a, b]) => `${s.vertices[a]}-${s.vertices[b]}`).join(', ') || 'none'}.`}>
      <G>
        <SvgText x={6} y={14} fontSize={13} fontWeight="bold" fill={c.text}>
          {name}
        </SvgText>
        {s.edges.map(([a, b]) => {
          const on = focus !== null && (a === focus || b === focus);
          return <Line key={`${a}-${b}`} x1={p(a).x} y1={p(a).y} x2={p(b).x} y2={p(b).y} stroke={on ? c.secondary : c.textMuted} strokeWidth={on ? 3 : 1.5} />;
        })}
        {s.vertices.map((v, i) => (
          <G key={v}>
            <Circle cx={p(i).x} cy={p(i).y} r={14} fill={c.card} />
            <Circle cx={p(i).x} cy={p(i).y} r={14} fill={colour(i)} fillOpacity={0.3} stroke={i === focus ? c.secondary : colour(i)} strokeWidth={i === focus ? 3.5 : 2} />
            <SvgText x={p(i).x} y={p(i).y + 4} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
              {v}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const solve = (g: string, h: string) => {
  const p = parseIsomorphism(g, h);
  return p.values ? { r: solveIsomorphism(p.values) } : { error: p.error };
};

const degreesOf = (s: SimpleGraph) => s.vertices.map((_, i) => s.edges.filter(([a, b]) => a === i || b === i).length);

export default function IsomorphLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [g, setG] = useState(e0.g);
  const [h, setH] = useState(e0.h);
  const [width, setWidth] = useState(320);
  const now = solve(g, h);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IsoResult>(() => solve(e0.g, e0.h).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { g: gg, h: hh } = r.input;
  const map = r.mapping;
  const s = useStepper(Math.max(1, gg.vertices.length), JSON.stringify(r.input));
  const dg = degreesOf(gg);
  const dh = degreesOf(hh);
  const degs = [...new Set([...dg, ...dh])].sort((a, b) => b - a);
  const colourG = (i: number) => HUES[(map ? i : degs.indexOf(dg[i]!)) % HUES.length]!;
  const colourH = (j: number) => HUES[(map ? map.indexOf(j) : degs.indexOf(dh[j]!)) % HUES.length]!;
  const v = s.index;
  const size = width >= 460 ? Math.min(240, (width - 16) / 2) : Math.min(240, width - 8);
  const nb = (x: SimpleGraph, i: number) => x.edges.filter(([a, b]) => a === i || b === i).map(([a, b]) => (a === i ? b : a));
  const note = map
    ? `${gg.vertices[v]} (degree ${dg[v]}) → ${hh.vertices[map[v]!]} (degree ${dh[map[v]!]}). Neighbours of ${gg.vertices[v]}: ${nb(gg, v).map((u) => gg.vertices[u]).join(', ') || 'none'}, which map to ${nb(gg, v).map((u) => hh.vertices[map[u]!]).join(', ') || 'none'}; neighbours of ${hh.vertices[map[v]!]}: ${nb(hh, map[v]!).map((u) => hh.vertices[u]).sort().join(', ') || 'none'}.`
    : 'No isomorphism exists, so there is no pairing to step through. Vertices of equal degree share a colour.';

  return (
    <Screen title="Isomorphism of graphs" subtitle="Are two graphs the same graph drawn differently? Compare their invariants, then search the pairings of vertices that match degrees." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={g === e.g && h === e.h}
                  onPress={() => {
                    setG(e.g);
                    setH(e.h);
                  }}
                  testID={`iso-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Edges of G, like A-B, B-C (up to 8 vertices)" value={g} onChangeText={setG} autoCapitalize="characters" autoCorrect={false} testID="iso-g" />
            <Input label="Edges of H, like 1-2, 2-3" value={h} onChangeText={setH} autoCapitalize="characters" autoCorrect={false} testID="iso-h" />
            {now.error ? (
              <T variant="small" tone="danger" testID="iso-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="iso-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm }}>
              <Drawing s={gg} name="G" colour={colourG} focus={map ? v : null} size={size} />
              <Drawing s={hh} name="H" colour={colourH} focus={map ? map[v]! : null} size={size} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={HUES[0]!} mark="●" label={map ? 'Same colour = paired by the isomorphism' : 'Same colour = same degree'} />
              {map ? <LegendItem color={c.secondary} mark="○" label="The current vertex, its image and their edges" /> : null}
            </Row>
            <StepControls s={s} note={`${v + 1}. ${note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Invariants</T>
            <MonoTable label="Each invariant for G and H and whether they agree" header={['Invariant', 'G', 'H', 'Same?']} rows={r.invariants.map((i) => [i.name, i.g, i.h, i.same ? 'yes' : 'NO'])} testID="iso-invariants" />
            {r.edgeCheck.length ? (
              <>
                <T variant="h3">Every edge of G and its image</T>
                <MonoTable label="Each edge of G and the edge of H it maps to" header={['Edge in G', 'Image in H', 'In H?']} rows={r.edgeCheck.map((e) => [e.g, e.h, e.ok ? 'yes' : 'no'])} testID="iso-edges" />
              </>
            ) : null}
            {!r.differs ? (
              <T variant="small" testID="iso-search">
                {`Pairings that match degrees: ${r.pairings}. Pairings that also keep every edge: ${r.count}.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'G and H are isomorphic when a one-to-one, onto map f of the vertices keeps adjacency: u–v is an edge of G exactly when f(u)–f(v) is an edge of H.'}</T>
            <T variant="small">{'Invariants (vertex and edge counts, degree sequence, components, cycles such as triangles) are equal for isomorphic graphs. One that differs proves they are not isomorphic; all agreeing proves nothing.'}</T>
            <T variant="small">{'An isomorphism only pairs vertices of equal degree, which cuts the search from n! pairings to the product of (class size)! over the degree classes. The number of isomorphisms from G to H equals the number of automorphisms of G.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 8 vertices, searched exhaustively. No fast algorithm is known for large graphs in general, so real tools use smarter refinement than this.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="isomorph" />
      </Stack>
    </Screen>
  );
}
