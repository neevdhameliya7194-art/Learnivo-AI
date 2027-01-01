import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { AIMD_EXAMPLES, AIMD_INFO, fmtAimd, parseAimd, solveAimd, type AimdResult, type AimdRule } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { rule: AimdRule; capacity: string; x: string; y: string; up: string; down: string };

/** Flow 1 across, flow 2 up: the path of the two rates round by round. */
function Phase({ r, index, width }: { r: AimdResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 380);
  const [L, B, top] = [36, 34, 10];
  const side = w - L - 12;
  const cap = r.input.capacity;
  const max = 1.06 * Math.max(cap, ...r.rows.map((p) => Math.max(p.x, p.y)));
  const X = (v: number) => L + (v / max) * side;
  const Y = (v: number) => top + side - (v / max) * side;
  const path = (rows: AimdResult['rows']) => rows.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const now = r.rows[index]!;
  return (
    <Svg width={w} height={side + top + B}>
      <G>
        <Line x1={L} x2={w - 6} y1={Y(0)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={L} y1={top} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={X(0)} y1={Y(0)} x2={X(max)} y2={Y(max)} stroke={c.secondary} strokeWidth={1.8} strokeDasharray="6 4" />
        <Line x1={X(cap)} y1={Y(0)} x2={X(0)} y2={Y(cap)} stroke={c.warning} strokeWidth={2} />
        <Polyline points={path(r.rows)} fill="none" stroke={c.textMuted} strokeOpacity={0.4} strokeWidth={1.2} />
        <Polyline points={path(r.rows.slice(0, index + 1))} fill="none" stroke={c.accent} strokeWidth={2.4} />
        <Circle cx={X(r.input.x)} cy={Y(r.input.y)} r={4} fill={c.text} />
        <Circle cx={X(now.x)} cy={Y(now.y)} r={7} fill={c.accent} stroke={c.card} strokeWidth={2} />
        <SvgText x={X(cap)} y={Y(0) + 15} fontSize={11} textAnchor="middle" fill={c.textMuted}>
          {fmtAimd(cap)}
        </SvgText>
        <SvgText x={L - 5} y={Y(cap) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
          {fmtAimd(cap)}
        </SvgText>
        <SvgText x={L - 5} y={Y(0) + 13} fontSize={11} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={L + side / 2} y={Y(0) + 28} fontSize={12} textAnchor="middle" fill={c.text}>
          Flow 1, Mbps
        </SvgText>
        <SvgText x={L + 6} y={top + 10} fontSize={12} fill={c.text}>
          Flow 2, Mbps
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ rule: e.rule, capacity: e.capacity, x: e.x, y: e.y, up: e.up, down: e.down });
const START = pickFields(AIMD_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseAimd(f.rule, f.capacity, f.x, f.y, f.up, f.down);
  return v.values ? { r: solveAimd(v.values) } : { error: v.error };
};
const RULES = Object.keys(AIMD_INFO) as AimdRule[];

export default function AimdLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AimdResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const info = AIMD_INFO[f.rule];
  const fm = fmtAimd;
  // Changing the rule keeps the link and the starting rates.
  const setRule = (rule: AimdRule) => {
    const e = AIMD_EXAMPLES.find((x) => x.rule === rule)!;
    setF({ ...f, rule, up: e.up, down: e.down });
  };

  return (
    <Screen title="AIMD: two flows sharing a link" subtitle="Why TCP adds slowly and cuts by half: the rule brings two unequal downloads to equal shares." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RULES.map((k) => (
                <Chip key={k} label={AIMD_INFO[k].label} selected={f.rule === k} onPress={() => (f.rule === k ? undefined : setRule(k))} testID={`am-rule-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Link, Mbps" value={f.capacity} onChangeText={(t) => setF({ ...f, capacity: t })} keyboardType="decimal-pad" testID="am-capacity" />
              </View>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Flow 1 starts at" value={f.x} onChangeText={(t) => setF({ ...f, x: t })} keyboardType="decimal-pad" testID="am-x" />
              </View>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Flow 2 starts at" value={f.y} onChangeText={(t) => setF({ ...f, y: t })} keyboardType="decimal-pad" testID="am-y" />
              </View>
              <View style={{ flexBasis: 150, flexGrow: 1 }}>
                <Input label={info.up} value={f.up} onChangeText={(t) => setF({ ...f, up: t })} keyboardType="decimal-pad" testID="am-up" />
              </View>
              <View style={{ flexBasis: 150, flexGrow: 1 }}>
                <Input label={info.down} value={f.down} onChangeText={(t) => setF({ ...f, down: t })} keyboardType="decimal-pad" testID="am-down" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="am-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="am-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="am-why">
              {AIMD_INFO[r.input.rule].why}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Round ${row.round}: flow 1 at ${fm(row.x)} and flow 2 at ${fm(row.y)} Mbps.`} style={{ alignItems: 'center' }}>
              <Phase r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="rates now, and the path" />
              <LegendItem color={c.warning} mark="—" label="link full" />
              <LegendItem color={c.secondary} mark="- -" label="equal shares" />
            </Row>
            <T variant="small" testID="am-now">{`Round ${row.round}: total ${fm(row.sum)} Mbps, gap ${fm(Math.abs(row.x - row.y))} Mbps, fairness ${fm(row.fairness)}.`}</T>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The whole run</T>
            <T variant="small" testID="am-loss">{r.firstLoss === null ? 'The link never filled up, so nothing was cut.' : `The flows were cut ${r.losses} time${r.losses === 1 ? '' : 's'}, first in round ${r.firstLoss}.`}</T>
            <T variant="small" testID="am-gap">{`The gap between them went from ${fm(r.gapStart)} to ${fm(r.gapEnd)} Mbps.`}</T>
            <T variant="small" testID="am-used">{`In the second half of the run they used ${fm(r.used * 100)}% of the link.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'no loss: rate + a\nloss:    rate × b\nfairness = (x + y)² ÷ 2(x² + y²)'}
            </T>
            <T variant="small">{'On the picture, adding moves the point along a 45° line. Multiplying moves it along the line to the origin, which brings it nearer to the equal-shares line.'}</T>
            <T variant="small">{'Of these four rules only AIMD (additive increase, multiplicative decrease) moves towards fair shares from any start. A cut of 0.5 is what TCP Reno uses. A gentler cut uses the link better but takes more losses to become fair.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: both flows notice every loss, at the same moment, and have the same round-trip time. Real TCP flows do not: a flow with a shorter round trip grows faster and gets more. Slow start and queues are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="aimd" />
      </Stack>
    </Screen>
  );
}
