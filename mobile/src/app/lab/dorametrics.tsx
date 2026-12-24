import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { doraShow, parseDora, solveDora, type DoraResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  days: string;
  log: string;
}
const EXAMPLES: { label: string; form: Form }[] = [
  { label: 'Twice a week', form: { days: '28', log: '2:20 5:30!4 9:12 12:48 16:26!10 19:18 23:90!1 26:22' } },
  { label: 'One big release', form: { days: '30', log: '15:400!36 30:350' } },
  { label: 'Small and often', form: { days: '7', log: '1:2 1:3 2:1.5 3:4 3:2!0.5 4:3 5:2 5:1 6:2.5 7:3' } },
];
const show = doraShow;
const read = (f: Form) => parseDora(f.days, f.log);

function Timeline({ r, width }: { r: DoraResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 560));
  const h = 178;
  const [left, base] = [36, h - 34];
  const { days, deploys } = r.input;
  const hi = Math.max(...deploys.map((d) => d.lead), 1);
  const slot = (w - left - 6) / days;
  const sy = (v: number) => base - (v / hi) * (base - 22);
  const ticks = [...new Set([1, Math.ceil(days / 2), days])];
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={base} x2={w - 4} y2={base} stroke={c.textMuted} />
        {[0, hi].map((v) => (
          <SvgText key={v} x={left - 5} y={sy(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {show(v)}
          </SvgText>
        ))}
        {ticks.map((d) => (
          <SvgText key={d} x={left + slot * (d - 0.5)} y={base + 26} fontSize={10} textAnchor={d === days && days > 1 ? 'end' : 'middle'} fill={c.text}>
            {`Day ${d}`}
          </SvgText>
        ))}
        {deploys.map((d, i) => {
          // Several on one day stand side by side.
          const same = deploys.filter((e) => e.day === d.day).length;
          const nth = deploys.slice(0, i).filter((e) => e.day === d.day).length;
          const bw = Math.min(18, Math.max(1.5, (slot / same) * 0.8));
          const x = left + slot * (d.day - 0.5) + (nth - (same - 1) / 2) * bw * 1.15;
          const bad = d.restore !== null;
          return (
            <G key={i}>
              <Rect x={x - bw / 2} y={sy(d.lead)} width={bw} height={Math.max(1, base - sy(d.lead))} rx={2} fill={bad ? c.danger : c.accent} fillOpacity={0.3} stroke={bad ? c.danger : c.accent} strokeWidth={1.4} />
              {bad ? <Circle cx={x} cy={base + 8} r={4} fill={c.danger} /> : null}
            </G>
          );
        })}
        <Line x1={left} y1={sy(r.medianLead)} x2={w - 4} y2={sy(r.medianLead)} stroke={c.warning} strokeWidth={1.8} strokeDasharray="6,4" />
      </G>
    </Svg>
  );
}

export default function DoraLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(EXAMPLES[0]!.form);
  const [width, setWidth] = useState(320);
  const parsed = read(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DoraResult>(() => solveDora(read(EXAMPLES[0]!.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDora(parsed.values));
  const r = last;

  return (
    <Screen title="DORA metrics" subtitle="Four numbers from a deployment log that say how fast, and how safely, a team ships." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={JSON.stringify(form) === JSON.stringify(ex.form)} onPress={() => setForm(ex.form)} testID={`do-example-${i}`} />
              ))}
            </Row>
            <Input label="Length of the period, in days" value={form.days} onChangeText={(t) => setForm({ ...form, days: t })} autoCorrect={false} testID="do-days" />
            <Input label="Deployments, day:lead hours (add !hours to restore if it failed)" value={form.log} onChangeText={(t) => setForm({ ...form, log: t })} autoCorrect={false} testID="do-log" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="do-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="do-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Deployments over ${r.input.days} days, with lead time in hours: ${r.input.deploys.map((d) => `day ${d.day}, ${show(d.lead)}${d.restore === null ? '' : `, failed and restored in ${show(d.restore)}`}`).join('; ')}. Median lead time ${show(r.medianLead)}.`}
            >
              <Timeline r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Deployment, height = lead time (h)" />
              <LegendItem color={c.danger} mark="●" label="Failed in production" />
              <LegendItem color={c.warning} mark="- -" label="Median lead time" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <View testID="do-steps">
              <Stack gap={space.xs}>
                {r.steps.map((x, i) => (
                  <T key={i} variant="small">{`${i + 1}. ${x}`}</T>
                ))}
              </Stack>
            </View>
            <MonoTable
              label="Medians beside means"
              header={['', 'Median', 'Mean']}
              rows={[
                ['Lead time (h)', show(r.medianLead), show(r.meanLead)],
                ['Time to restore (h)', r.medianRestore === null ? 'none' : show(r.medianRestore), r.meanRestore === null ? 'none' : show(r.meanRestore)],
              ]}
              testID="do-table"
            />
            {r.longestGap === null ? null : (
              <T variant="small" testID="do-gap">
                {`Longest wait between two deployments: ${r.longestGap} day${r.longestGap === 1 ? '' : 's'}.`}
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'deployment frequency = deployments / time\nlead time = commit → running in production\nchange failure rate = failed / all deployments\ntime to restore = failure → service back'}
            </T>
            <T variant="small">{"The first two measure speed and the last two measure stability. Read them together: a team can look fast by shipping broken changes, or safe by hardly shipping at all."}</T>
            <T variant="small">{"Smaller changes tend to help all four. They wait less, are easier to check, and when one fails there is less to search through."}</T>
            <T variant="small">{"One very slow change pulls the mean up but hardly moves the median, so the median says more about a normal change."}</T>
            <T variant="caption" tone="faint">
              {"Few deployments give shaky figures: with four, one failure is already 25%. DORA has renamed and regrouped these measures over the years, and its yearly bands for high and low performers change, so no grade is given here. Use them to follow one team over time, not to rank people."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dorametrics" />
      </Stack>
    </Screen>
  );
}
