import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { crashNote, parseCrashing, solveCrashing, type CrashResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'App release', text: 'A - 4 3 400 460\nB A 6 3 600 840\nC A 5 4 500 620\nD B,C 3 2 300 450', perDay: '100' },
  { label: 'Two critical paths', text: 'A - 5 4 100 150\nB - 5 4 100 130\nC A,B 4 2 200 380', perDay: '100' },
  { label: 'A day given back', text: 'A - 3 1 100 110\nB - 5 4 100 120\nM A 3 1 100 102\nC A 5 4 100 120\nD B,M 3 1 100 110', perDay: '15' },
  { label: 'Not worth it', text: 'A - 5 3 100 500\nB A 4 3 200 320', perDay: '50' },
];

const money = (x: number) => String(Math.round(x * 100) / 100);

/** Each activity from its earliest start; the days cut are left empty. */
function Bars({ r, step, width }: { r: CrashResult; step: number; width: number }) {
  const { c } = useTheme();
  const p = r.plans[step]!;
  const start: number[] = [];
  r.acts.forEach((a, i) => (start[i] = Math.max(0, ...a.after.map((q) => start[q]! + p.days[q]!))));
  const span = r.plans[0]!.duration;
  const left = 40;
  const X = (d: number) => left + (d / span) * (width - left - 10);
  const tall = 26;
  const h = r.acts.length * tall;
  const every = span > 40 ? 10 : span > 16 ? 5 : span > 8 ? 2 : 1;
  return (
    <Svg width={width} height={h + 28}>
      {Array.from({ length: Math.floor(span / every) + 1 }, (_, i) => i * every).map((d) => (
        <G key={d}>
          <Line x1={X(d)} y1={0} x2={X(d)} y2={h} stroke={c.border} strokeWidth={1} />
          <SvgText x={X(d)} y={h + 16} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(d)}
          </SvgText>
        </G>
      ))}
      {r.acts.map((a, i) => {
        const colour = p.critical[i] ? c.warning : c.secondary;
        return (
          <G key={a.name}>
            <SvgText x={left - 8} y={i * tall + 17} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
              {a.name}
            </SvgText>
            <Rect x={X(start[i]!)} y={i * tall + 4} width={X(start[i]! + p.days[i]!) - X(start[i]!)} height={tall - 8} rx={4} fill={colour} fillOpacity={0.28} stroke={colour} strokeWidth={p.critical[i] ? 2.5 : 1.5} />
            <SvgText x={(X(start[i]!) + X(start[i]! + p.days[i]!)) / 2} y={i * tall + 17} fontSize={11} textAnchor="middle" fill={c.text}>
              {p.days[i]! < a.normal ? `${p.days[i]} (−${a.normal - p.days[i]!})` : String(p.days[i])}
            </SvgText>
          </G>
        );
      })}
      <Line x1={X(p.duration)} y1={0} x2={X(p.duration)} y2={h} stroke={c.accent} strokeWidth={2.5} />
    </Svg>
  );
}

/** Direct, indirect and total cost against the length of the project. */
function Costs({ r, step, width }: { r: CrashResult; step: number; width: number }) {
  const { c } = useTheme();
  const [left, top, h] = [50, 14, 150];
  const most = Math.max(...r.plans.map((p) => p.total)) || 1;
  const [short, long] = [r.plans.at(-1)!.duration, r.plans[0]!.duration];
  const X = (d: number) => left + 12 + (long === short ? 0.5 : (d - short) / (long - short)) * (width - left - 36);
  const Y = (v: number) => top + h * (1 - v / most);
  const path = (key: 'direct' | 'indirect' | 'total') => r.plans.map((p, i) => `${i ? 'L' : 'M'}${X(p.duration)},${Y(p[key])}`).join('');
  const now = r.plans[step]!;
  const every = Math.max(1, Math.ceil((long - short) / 8));
  return (
    <Svg width={width} height={top + h + 36}>
      {[0, 0.5, 1].map((q) => (
        <G key={q}>
          <Line x1={left} y1={Y(q * most)} x2={width - 6} y2={Y(q * most)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 6} y={Y(q * most) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {money(Math.round(q * most))}
          </SvgText>
        </G>
      ))}
      {r.plans.filter((p) => (long - p.duration) % every === 0).map((p) => (
        <SvgText key={p.duration} x={X(p.duration)} y={top + h + 16} fontSize={11} textAnchor="middle" fill={c.text}>
          {String(p.duration)}
        </SvgText>
      ))}
      <SvgText x={(left + width) / 2} y={top + h + 32} fontSize={11} textAnchor="middle" fill={c.text}>
        days
      </SvgText>
      <Path d={path('direct')} stroke={c.secondary} strokeWidth={2} fill="none" />
      <Path d={path('indirect')} stroke={c.textMuted} strokeWidth={2} strokeDasharray="5 4" fill="none" />
      <Path d={path('total')} stroke={c.accent} strokeWidth={3} fill="none" />
      <Line x1={X(r.best.duration)} y1={Y(r.best.total)} x2={X(r.best.duration)} y2={top + h} stroke={c.warning} strokeWidth={1.5} strokeDasharray="3 3" />
      {(['direct', 'indirect', 'total'] as const).map((key) => (
        <Circle key={key} cx={X(now.duration)} cy={Y(now[key])} r={5} fill={key === 'total' ? c.accent : key === 'direct' ? c.secondary : c.textMuted} />
      ))}
    </Svg>
  );
}

export default function CrashingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState({ text: e0.text, perDay: e0.perDay });
  const [width, setWidth] = useState(320);
  const [last, setLast] = useState<{ key: string; r: CrashResult }>(() => {
    const v = parseCrashing(e0.text, e0.perDay).values!;
    return { key: JSON.stringify(v), r: solveCrashing(v.acts, v.perDay) };
  });
  const parsed = parseCrashing(f.text, f.perDay);
  // The last valid answer stays on screen while a mistake is being corrected.
  const key = parsed.values ? JSON.stringify(parsed.values) : last.key;
  if (parsed.values && key !== last.key) setLast({ key, r: solveCrashing(parsed.values.acts, parsed.values.perDay) });
  const r = last.r;
  const s = useStepper(r.plans.length, last.key);
  const p = r.plans[s.index]!;

  return (
    <Screen title="Crashing a project" subtitle="Pay to finish earlier, one day at a time, and find the length that costs least." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={x.text === f.text && x.perDay === f.perDay} onPress={() => setF(x)} testID={`cr-example-${i}`} />
              ))}
            </Row>
            <Input label="Activities" value={f.text} onChangeText={(text) => setF({ ...f, text })} multiline numberOfLines={5} autoCorrect={false} autoCapitalize="none" testID="cr-text" />
            <T variant="caption" tone="faint">
              On each line: name, what comes before it (or -), normal days, crash days, normal cost, crash cost. Example: D B,C 3 2 300 450.
            </T>
            <Input label="Indirect cost a day" value={f.perDay} onChangeText={(perDay) => setF({ ...f, perDay })} keyboardType="numeric" testID="cr-perday" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of the plan with ${p.duration} days: ${r.acts.map((a, i) => `${a.name} ${p.days[i]} days${p.critical[i] ? ', critical' : ''}`).join('; ')}.`}
            >
              <Bars r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="!" label="critical" />
              <LegendItem color={c.secondary} mark="=" label="has spare time" />
              <LegendItem color={c.accent} mark="|" label="project ends" />
            </Row>
            <StepControls s={s} note={crashNote(r, s.index)} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Cost against length</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Total cost for each length: ${r.plans.map((x) => `${x.duration} days ${money(x.total)}`).join(', ')}. Lowest at ${r.best.duration} days.`}
            >
              <Costs r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="Σ" label="total" />
              <LegendItem color={c.secondary} mark="—" label="direct" />
              <LegendItem color={c.textMuted} mark="- -" label="indirect" />
              <LegendItem color={c.warning} mark="⋮" label="lowest total" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cr-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'cost slope = (crash cost − normal cost)\n             / (normal days − crash days)'}
            </T>
            <T variant="small">Cutting an activity that is not critical wastes money. When several paths are critical, every one of them must get shorter, by cutting one shared activity or one on each path.</T>
            <T variant="small">Direct cost rises as the project gets shorter, indirect cost falls. Stop when the next day costs more than a day of indirect cost.</T>
            <T variant="caption" tone="faint">
              Whole days, a straight-line cost between normal and crash time, and enough people for every activity. In software, adding people late often slows a project down (Brooks’s law), so treat crash times for development work with care.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="crashing" />
      </Stack>
    </Screen>
  );
}
