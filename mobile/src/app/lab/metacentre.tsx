import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseMetacentre, showMeta, solveMetacentre, type MetaFields, type MetaKind, type MetaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: MetaKind; f: MetaFields }[] = [
  { label: 'Wooden block 2 × 1 × 0.8 m', kind: 'block', f: { a: '1', b: '2', c: '0.8', sb: '0.7', sl: '1', kg: '', angle: '5' } },
  { label: 'Tall cylinder (unstable)', kind: 'cylinder', f: { a: '4', b: '', c: '4', sb: '0.6', sl: '1', kg: '', angle: '5' } },
  { label: 'Squat cylinder', kind: 'cylinder', f: { a: '2', b: '', c: '1', sb: '0.5', sl: '1', kg: '', angle: '10' } },
  { label: 'Pontoon, G given', kind: 'block', f: { a: '3', b: '5', c: '1.2', sb: '0.6', sl: '1.025', kg: '0.6', angle: '5' } },
  { label: 'Ship tilting test', kind: 'test', f: { a: '19620', b: '343.35', c: '6', sb: '', sl: '', kg: '', angle: '6' } },
];

const START = EXAMPLES[0]!;

/** Upright cross-section with the waterline, K, B, G and M on the centre line; the test shows a tilted hull. */
function Section({ r, width }: { r: MetaResult; width: number }) {
  const { c } = useTheme();
  const height = 230;
  const good = r.stability === 'stable' ? c.accent : r.stability === 'unstable' ? c.danger : c.warning;
  if (r.input.kind === 'test') {
    const cx = width / 2;
    const gy = 130;
    const th = (r.input.angle * Math.PI) / 180;
    const hw = Math.min(110, width * 0.32);
    const hh = 60;
    const rot = (x: number, y: number) => ({ x: cx + x * Math.cos(th) - y * Math.sin(th), y: gy + x * Math.sin(th) + y * Math.cos(th) });
    const corners = [rot(-hw, -hh / 2), rot(hw, -hh / 2), rot(hw, hh / 2), rot(-hw, hh / 2)];
    const my = gy - 70;
    const load = rot(hw * 0.6, -hh / 2 - 8);
    return (
      <Svg width={width} height={height}>
        <Rect x={0} y={gy} width={width} height={height - gy} fill={c.secondary} fillOpacity={0.18} />
        <Line x1={0} y1={gy} x2={width} y2={gy} stroke={c.secondary} strokeWidth={1.5} />
        {corners.map((p, i) => {
          const q = corners[(i + 1) % 4]!;
          return <Line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={c.text} strokeWidth={2} />;
        })}
        <Line x1={cx} y1={my - 10} x2={cx} y2={gy + 50} stroke={c.text} strokeWidth={1} strokeDasharray="4 4" />
        <Line x1={cx} y1={my} x2={rot(0, 50).x} y2={rot(0, 50).y} stroke={good} strokeWidth={1.5} />
        <Circle cx={cx} cy={gy} r={4} fill={c.warning} />
        <SvgText x={cx + 8} y={gy + 4} fontSize={11} fontWeight="700" fill={c.text}>G</SvgText>
        <Circle cx={cx} cy={my} r={4} fill={good} />
        <SvgText x={cx + 8} y={my + 4} fontSize={11} fontWeight="700" fill={c.text}>{`M   GM = ${showMeta(r.gm)} m`}</SvgText>
        <Rect x={load.x - 9} y={load.y - 9} width={18} height={14} fill={c.accent} fillOpacity={0.35} stroke={c.accent} />
        <SvgText x={load.x} y={load.y - 14} fontSize={10} textAnchor="middle" fill={c.text}>{`w moved ${showMeta(r.input.c)} m`}</SvgText>
        <SvgText x={12} y={height - 10} fontSize={11} fill={c.text}>{`Tilt θ = ${showMeta(r.input.angle)}°   W = ${showMeta(r.input.a)} kN`}</SvgText>
      </Svg>
    );
  }
  const H = r.input.c;
  const Bw = r.input.kind === 'block' ? Math.min(r.input.a, r.input.b) : r.input.a;
  const top = Math.max(H, r.km, r.kgValue) * 1.08;
  const bottomY = height - 24;
  const scale = Math.min((height - 44) / top, (width * 0.5) / Bw);
  const y = (h: number) => bottomY - h * scale;
  const cx = width * 0.34;
  const w = Bw * scale;
  const water = y(r.draft);
  const pts: { key: string; h: number; color: string; label: string }[] = [
    { key: 'K', h: 0, color: c.text, label: 'K (base)' },
    { key: 'B', h: r.kb, color: c.secondary, label: `B  KB = ${showMeta(r.kb)} m` },
    { key: 'G', h: r.kgValue, color: c.warning, label: `G  KG = ${showMeta(r.kgValue)} m` },
    { key: 'M', h: r.km, color: good, label: `M  KM = ${showMeta(r.km)} m` },
  ];
  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={water} width={width} height={bottomY + 24 - water} fill={c.secondary} fillOpacity={0.18} />
      <Line x1={0} y1={water} x2={width} y2={water} stroke={c.secondary} strokeWidth={1.5} />
      <Rect x={cx - w / 2} y={y(H)} width={w} height={H * scale} fill={c.warning} fillOpacity={0.12} stroke={c.text} strokeWidth={2} />
      <Line x1={cx} y1={y(top)} x2={cx} y2={bottomY} stroke={c.text} strokeWidth={1} strokeDasharray="4 4" />
      <Line x1={cx + 10} y1={y(r.kgValue)} x2={cx + 10} y2={y(r.km)} stroke={good} strokeWidth={3} />
      {pts.map((p, i) => (
        <G key={p.key}>
          <Circle cx={cx} cy={y(p.h)} r={4} fill={p.color} />
          <SvgText x={cx + w / 2 + 8} y={y(p.h) + 4 + (i === 2 && Math.abs(r.kgValue - r.kb) * scale < 12 ? -8 : 0)} fontSize={10} fill={c.text}>
            {p.label}
          </SvgText>
        </G>
      ))}
      <SvgText x={4} y={water - 4} fontSize={10} fill={c.text}>{`draft ${showMeta(r.draft)} m`}</SvgText>
      <SvgText x={cx} y={bottomY + 16} fontSize={10} textAnchor="middle" fill={c.text}>
        {`${r.input.kind === 'block' ? 'B' : 'D'} = ${showMeta(Bw)} m, H = ${showMeta(H)} m`}
      </SvgText>
    </Svg>
  );
}

export default function MetacentreLab() {
  const { c } = useTheme();
  const [kind, setKind] = useState<MetaKind>(START.kind);
  const [f, setF] = useState<MetaFields>(START.f);
  const [width, setWidth] = useState(320);
  const parsed = parseMetacentre(kind, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MetaResult>(() => solveMetacentre(parseMetacentre(START.kind, START.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMetacentre(parsed.values));
  const r = last;
  const field = (label: string, key: keyof MetaFields) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`mc-${key}`} />
    </View>
  );
  const floating = kind !== 'test';

  return (
    <Screen title="Metacentric height" subtitle="Stability of a floating block, cylinder or ship: centre of buoyancy, metacentre, GM and the tilting test." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && JSON.stringify(f) === JSON.stringify(e.f)}
                  onPress={() => {
                    setKind(e.kind);
                    setF(e.f);
                  }}
                  testID={`mc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Rectangular block" selected={kind === 'block'} onPress={() => setKind('block')} testID="mc-kind-block" />
              <Chip label="Upright cylinder" selected={kind === 'cylinder'} onPress={() => setKind('cylinder')} testID="mc-kind-cylinder" />
              <Chip label="Tilting test" selected={kind === 'test'} onPress={() => setKind('test')} testID="mc-kind-test" />
            </Row>
            {floating ? (
              <Stack gap={space.sm}>
                <Row wrap gap={space.sm}>
                  {field(kind === 'block' ? 'Width B (m)' : 'Diameter D (m)', 'a')}
                  {kind === 'block' ? field('Length L (m)', 'b') : null}
                  {field('Height H (m)', 'c')}
                </Row>
                <Row wrap gap={space.sm}>
                  {field('Body specific gravity', 'sb')}
                  {field('Liquid specific gravity', 'sl')}
                  {field('KG (m), blank = H/2', 'kg')}
                  {field('Heel angle θ (°)', 'angle')}
                </Row>
              </Stack>
            ) : (
              <Row wrap gap={space.sm}>
                {field('Total weight W (kN)', 'a')}
                {field('Moved weight w (kN)', 'b')}
                {field('Distance moved x (m)', 'c')}
                {field('Tilt θ (°)', 'angle')}
              </Row>
            )}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="mc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.input.kind === 'test' ? 'The tilted ship' : 'The floating body'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                r.input.kind === 'test'
                  ? `Ship tilted ${showMeta(r.input.angle)} degrees after a weight is moved ${showMeta(r.input.c)} metres. Metacentric height ${showMeta(r.gm)} metres, ${r.stability}.`
                  : `Cross-section floating ${showMeta(r.draft)} metres deep. Centre of buoyancy ${showMeta(r.kb)} metres, centre of gravity ${showMeta(r.kgValue)} metres and metacentre ${showMeta(r.km)} metres above the base: ${r.stability}.`
              }
            >
              <Section r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▬" label="Liquid and B" />
              <LegendItem color={c.warning} mark="●" label="G, centre of gravity" />
              <LegendItem color={r.stability === 'stable' ? c.accent : r.stability === 'unstable' ? c.danger : c.warning} mark="┃" label={`GM (${r.stability})`} />
            </Row>
            <T variant="caption" tone="faint">
              {r.input.kind === 'test' ? 'The ship is drawn schematically, not to scale.' : 'Heights are to scale; M may sit far above a wide, shallow body.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'GM = KB + BM − KG with BM = I ÷ V. Stable if M is above G (GM > 0), unstable if below, neutral if they meet. A wide waterplane (large I) gives a big BM.'}</T>
            <T variant="small">{'The tilting test: moving a weight w through x across the deck tilts the ship by θ, and w x = W GM tan θ gives GM. A small GM rolls slowly and comfortably; a large GM is stiff.'}</T>
            <T variant="caption" tone="faint">
              {'Small angles only (about 10° or less) and wall-sided bodies: the metacentre stays put. The block is uniform unless KG is given, tilts about its long axis and floats upright; g = 9.81 m/s² and water 1000 kg/m³.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="metacentre" />
      </Stack>
    </Screen>
  );
}
