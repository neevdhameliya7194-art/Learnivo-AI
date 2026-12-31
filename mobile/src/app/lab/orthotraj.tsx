import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { ORTHO_EXAMPLES, ORTHO_KINDS, orthoDir, orthoTrace, parseOrtho, solveOrtho, type OrthoKind, type OrthoResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { kind: OrthoKind; p: string; x: string; y: string };
const SIZE = 6;

/** Places from which the other curves of a family start, spread over the picture. */
function seeds(kind: OrthoKind, turned: boolean): [number, number][] {
  if (kind === 'exp') return turned ? [-5, -3, -1, 1, 3, 5].flatMap((x): [number, number][] => [[x, 1.5], [x, -1.5]]) : [0.4, 1, 2, 3.5].flatMap((y): [number, number][] => [[0, y], [0, -y]]);
  if (kind === 'circle') return [1.5, 3, 5].flatMap((d): [number, number][] => (turned ? [[0.001, d], [0.001, -d]] : [[d, 0.001], [-d, 0.001]]));
  if (turned) return [1.4, 2.8, 4.2].flatMap((d): [number, number][] => [[d, d * 0.6], [-d, d * 0.6], [d, -d * 0.6], [-d, -d * 0.6]]);
  return [0.6, 1.6, 3.6].flatMap((y): [number, number][] => [[2, y], [-2, y], [2, -y], [-2, -y]]);
}

function Curves({ r, width }: { r: OrthoResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 360);
  const { kind, p, x, y } = r.input;
  const lines = useMemo(() => {
    const P = (list: [number, number][]) => list.map(([a, b]) => `${(((a + SIZE) / (2 * SIZE)) * w).toFixed(1)},${(((SIZE - b) / (2 * SIZE)) * w).toFixed(1)}`).join(' ');
    const input = { kind, p };
    const ok = ([a]: [number, number]) => kind !== 'power' || Number.isInteger(p) || a > 0;
    const set = (turned: boolean) => seeds(kind, turned).filter(ok).map((s) => P(orthoTrace(input, s, turned, SIZE)));
    const mine: [number, number][] = [[x, y]];
    const other: [number, number][] = [[x, y]];
    // The same equation also holds on the other side of the y axis.
    if (kind === 'power' && Number.isInteger(p)) {
      mine.push([-x, p % 2 === 0 ? y : -y]);
      if (p < 0) other.push([-x, -y]);
    }
    return { family: set(false), cross: set(true), mine: mine.map((s) => P(orthoTrace(input, s, false, SIZE))), other: other.map((s) => P(orthoTrace(input, s, true, SIZE))) };
  }, [kind, p, x, y, w]);
  const [px, py] = [((x + SIZE) / (2 * SIZE)) * w, ((SIZE - y) / (2 * SIZE)) * w];
  // A small square between the two tangents marks the right angle.
  const [a, b] = orthoDir(kind, p, x, y);
  const len = Math.hypot(a, b) || 1;
  const [ux, uy] = [(a / len) * 13, (-b / len) * 13];
  return (
    <Svg width={w} height={w}>
      <G>
        <Line x1={0} x2={w} y1={w / 2} y2={w / 2} stroke={c.textMuted} strokeWidth={1} />
        <Line y1={0} y2={w} x1={w / 2} x2={w / 2} stroke={c.textMuted} strokeWidth={1} />
        {lines.family.map((s, i) => (
          <Polyline key={`f${i}`} points={s} fill="none" stroke={c.accent} strokeOpacity={0.45} strokeWidth={1.3} />
        ))}
        {lines.cross.map((s, i) => (
          <Polyline key={`g${i}`} points={s} fill="none" stroke={c.warning} strokeOpacity={0.5} strokeWidth={1.3} strokeDasharray="5 4" />
        ))}
        {lines.mine.map((s, i) => (
          <Polyline key={`m${i}`} points={s} fill="none" stroke={c.accent} strokeWidth={3.2} />
        ))}
        {lines.other.map((s, i) => (
          <Polyline key={`o${i}`} points={s} fill="none" stroke={c.warning} strokeWidth={3.2} strokeDasharray="8 4" />
        ))}
        <Polyline points={`${px + ux},${py + uy} ${px + ux + uy},${py + uy - ux} ${px + uy},${py - ux}`} fill="none" stroke={c.text} strokeWidth={1.6} />
        <Circle cx={px} cy={py} r={5} fill={c.text} />
        {[-4, 4].map((v) => (
          <G key={v}>
            <Line x1={((v + SIZE) / (2 * SIZE)) * w} x2={((v + SIZE) / (2 * SIZE)) * w} y1={w / 2 - 4} y2={w / 2 + 4} stroke={c.text} strokeWidth={1.2} />
            <SvgText x={((v + SIZE) / (2 * SIZE)) * w} y={w / 2 + 17} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(v).replace('-', '−')}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ kind: e.kind, p: e.p, x: e.x, y: e.y });
const START = pickFields(ORTHO_EXAMPLES[0]!);

export default function OrthoTrajLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseOrtho(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OrthoResult>(() => solveOrtho(parseOrtho(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveOrtho(parsed.values));
  const r = last;
  const inputs: { key: 'p' | 'x' | 'y'; label: string }[] = [...(t.kind === 'circle' ? [] : [{ key: 'p' as const, label: t.kind === 'power' ? 'Power n' : 'Rate a' }]), { key: 'x', label: 'Point x' }, { key: 'y', label: 'Point y' }];

  return (
    <Screen title="Orthogonal trajectories" subtitle="Curves that cross every curve of a family at a right angle, as field lines cross lines of equal voltage." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ORTHO_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`ot-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Family of curves</T>
            <Row wrap gap={space.xs}>
              {ORTHO_KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={t.kind === k.id} onPress={() => setT({ ...t, kind: k.id })} testID={`ot-kind-${k.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {inputs.map((x) => (
                <View key={x.key} style={{ flexBasis: 90, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} testID={`ot-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ot-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ot-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Both families</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Curves ${r.family} and the curves ${r.other} that cross them. The two through the chosen point are thick and meet at a right angle.`} style={{ alignItems: 'center' }}>
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label={r.family} />
              <LegendItem color={c.warning} mark="- -" label={r.other} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Three steps</T>
            {r.steps.map((s, i) => (
              <T key={s} variant="small" testID={`ot-step-${i}`}>
                {`${i + 1}. ${s}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'dy/dx = f(x, y)  →  dy/dx = −1 ÷ f(x, y)'}
            </T>
            <T variant="small">{'Remove the constant c before you turn the slope. A slope that still contains c belongs to one curve only, and forgetting this is the usual mistake.'}</T>
            <T variant="small">{'Uses: heat flows across lines of equal temperature, and a stream runs across the contour lines of a map.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: three kinds of family in x and y. In polar form the rule is different: replace dr/dθ by −r² dθ/dr.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="orthotraj" />
      </Stack>
    </Screen>
  );
}
