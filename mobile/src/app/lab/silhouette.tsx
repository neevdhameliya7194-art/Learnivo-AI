import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtSil, parseSil, SIL_EXAMPLES, silName, solveSil, type SilResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

function useGroupColors() {
  const { c } = useTheme();
  return [c.accent, c.secondary, c.warning, c.danger];
}

/** The points, with the distances of the chosen one. */
function Points({ r, chosen, width }: { r: SilResult; chosen: number; width: number }) {
  const { c } = useTheme();
  const colors = useGroupColors();
  const w = Math.min(Math.max(width, 260), 380);
  const h = 260;
  const xs = r.rows.map((p) => p.x);
  const ys = r.rows.map((p) => p.y);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const scale = Math.min((w - 44) / (Math.max(...xs) - x0 || 1), (h - 44) / (Math.max(...ys) - y0 || 1));
  const X = (x: number) => 22 + (x - x0) * scale;
  const Y = (y: number) => h - 22 - (y - y0) * scale;
  const me = r.rows[chosen]!;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.rows.map((p, i) =>
          i !== chosen && (p.group === me.group || p.group === me.near) ? (
            <Line key={i} x1={X(me.x)} y1={Y(me.y)} x2={X(p.x)} y2={Y(p.y)} stroke={colors[p.group]} strokeWidth={p.group === me.group ? 2 : 1.4} strokeDasharray={p.group === me.group ? undefined : '4 4'} />
          ) : null,
        )}
        {r.rows.map((p, i) => (
          <G key={i}>
            <Circle cx={X(p.x)} cy={Y(p.y)} r={i === chosen ? 13 : 10} fill={c.card} />
            <Circle cx={X(p.x)} cy={Y(p.y)} r={i === chosen ? 13 : 10} fill={colors[p.group]} fillOpacity={0.2} stroke={colors[p.group]} strokeWidth={i === chosen ? 3.4 : 1.8} />
            <SvgText x={X(p.x)} y={Y(p.y) + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {silName(p.group)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** One bar for each point, group by group, longest first. */
function Bars({ r, width }: { r: SilResult; width: number }) {
  const { c } = useTheme();
  const colors = useGroupColors();
  const w = Math.min(Math.max(width, 260), 420);
  const rows = [...r.rows].sort((a, b) => a.group - b.group || b.s - a.s);
  const left = Math.min(-0.05, ...rows.map((x) => x.s)) - 0.05;
  const X = (s: number) => 26 + ((s - left) / (1 - left)) * (w - 70);
  const h = rows.length * 20 + 24;
  return (
    <Svg width={w} height={h}>
      <G>
        {rows.map((p, i) => (
          <G key={`${p.x} ${p.y}`}>
            <SvgText x={4} y={i * 20 + 16} fontSize={12} fontWeight="700" fill={c.text}>
              {silName(p.group)}
            </SvgText>
            <Rect x={Math.min(X(0), X(p.s))} y={i * 20 + 4} width={Math.max(1, Math.abs(X(p.s) - X(0)))} height={15} fill={colors[p.group]} fillOpacity={0.35} stroke={colors[p.group]} strokeWidth={1.2} />
            <SvgText x={X(Math.max(0, p.s)) + 5} y={i * 20 + 16} fontSize={11} fill={c.text}>
              {String(Number(p.s.toFixed(2))).replace('-', '−')}
            </SvgText>
          </G>
        ))}
        <Line x1={X(0)} x2={X(0)} y1={0} y2={h - 20} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={X(r.mean)} x2={X(r.mean)} y1={0} y2={h - 18} stroke={c.text} strokeWidth={1.6} strokeDasharray="4 3" />
        <SvgText x={Math.min(w - 40, Math.max(50, X(r.mean)))} y={h - 4} fontSize={12} textAnchor="middle" fill={c.text}>
          {`mean ${fmtSil(r.mean)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = SIL_EXAMPLES[0]!.text;

export default function SilhouetteLab() {
  const colors = useGroupColors();
  const [text, setText] = useState(START);
  const [chosen, setChosen] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseSil(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SilResult>(() => solveSil(parseSil(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveSil(parsed.values));
    setChosen(0);
  }
  const r = last;
  const f = fmtSil;
  const at = Math.min(chosen, r.rows.length - 1);
  const me = r.rows[at]!;
  const name = (p: { x: number; y: number }) => `(${f(p.x)}, ${f(p.y)})`;

  return (
    <Screen title="Silhouette score" subtitle="Are these good groups, and how many groups should there be? A score for every point, from −1 to 1." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SIL_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`sl-example-${i}`} />
              ))}
            </Row>
            <Input label="Points x,y with one group on each line" value={text} onChangeText={setText} multiline autoCorrect={false} testID="sl-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One point at a time</T>
            <Row wrap gap={space.xs}>
              {r.rows.map((p, i) => (
                <Chip key={name(p)} label={`${silName(p.group)} ${name(p)}`} selected={i === at} onPress={() => setChosen(i)} testID={`sl-point-${i}`} />
              ))}
            </Row>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.rows.length} points in ${r.input.groups} groups. Lines run from ${name(me)} to its own group ${silName(me.group)} and to the nearest other group, ${silName(me.near)}.`} style={{ alignItems: 'center' }}>
              <Points r={r} chosen={at} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              {Array.from({ length: r.input.groups }, (_, g) => (
                <LegendItem key={g} color={colors[g]!} mark={silName(g)} label={`group ${silName(g)}, mean ${f(r.groupMean[g]!)}`} />
              ))}
            </Row>
            <T variant="small" testID="sl-point">
              {me.a === null
                ? `${name(me)} is alone in group ${silName(me.group)}, so its score is 0 by definition.`
                : `${name(me)}: a = ${f(me.a)} is the mean distance to its own group (full lines), b = ${f(me.b)} to group ${silName(me.near)} (dashed). s = (${f(me.b)} − ${f(me.a)}) ÷ ${f(Math.max(me.a, me.b))} = ${f(me.s)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The silhouette</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`One bar for each point. ${r.rows.map((p) => `${silName(p.group)} ${f(p.s)}`).join(', ')}. The mean is ${f(r.mean)}.`} style={{ alignItems: 'center' }}>
              <Bars r={r} width={width} />
            </View>
            <T variant="small">{'Long bars mean that a point is much closer to its own group than to the next one. A bar to the left of 0 is a point that would fit better elsewhere.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'s = (b − a) ÷ max(a, b)'}
            </T>
            <T variant="small">{'To choose the number of groups, cluster the data for k = 2, 3, 4 … and keep the k with the highest mean. The first three examples do this with the same nine points.'}</T>
            <T variant="small">{'Rough guide: above 0.7 clear, above 0.5 reasonable, above 0.25 weak.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: straight-line distance in two dimensions, and groups that you type in; this page does not find them. The score favours round groups, so it can mark long or ring-shaped ones as bad even when they are right.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="silhouette" />
      </Stack>
    </Screen>
  );
}
