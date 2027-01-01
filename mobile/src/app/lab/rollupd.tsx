import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ROLLUPD_EXAMPLES, parseRollupd, solveRollupd, type RollupdFields, type RollupdResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The pods at one step, and below them the pods serving at every step against the traffic. */
function Pods({ r, at }: { r: RollupdResult; at: number }) {
  const { c } = useTheme();
  const now = r.frames[at]!;
  const kinds = [...Array<string>(now.old).fill('old'), ...Array<string>(now.fresh).fill('new'), ...Array<string>(now.starting).fill('…')];
  const color = (k: string) => (k === 'old' ? c.warning : k === 'new' ? c.accent : c.textMuted);
  const rows = Math.ceil((r.input.pods + r.input.surge) / 6);
  const top = 12 + rows * 34;
  const base = top + 112;
  const k = 88 / r.most;
  const w = 256 / r.frames.length;
  const needY = base - r.input.need * k;
  return (
    <Svg width={300} height={base + 22}>
      <G>
        {kinds.map((kind, i) => {
          const [x, y] = [21 + (i % 6) * 44, 6 + Math.floor(i / 6) * 34];
          return (
            <G key={i}>
              <Rect x={x} y={y} width={38} height={28} rx={6} fill={color(kind)} fillOpacity={0.22} stroke={color(kind)} strokeWidth={2} strokeDasharray={kind === '…' ? '4 3' : undefined} />
              <SvgText x={x + 19} y={y + 18} fontSize={12} textAnchor="middle" fill={c.text}>
                {kind}
              </SvgText>
            </G>
          );
        })}
        {r.frames.map((f, i) => (
          <G key={i}>
            <Rect x={36 + i * w} y={base - f.old * k} width={Math.max(3, w - 2)} height={f.old * k} fill={c.warning} fillOpacity={i === at ? 0.9 : 0.45} />
            <Rect x={36 + i * w} y={base - f.serving * k} width={Math.max(3, w - 2)} height={f.fresh * k} fill={c.accent} fillOpacity={i === at ? 0.9 : 0.45} />
          </G>
        ))}
        <Line x1={34} x2={294} y1={base} y2={base} stroke={c.text} strokeWidth={1.2} />
        <Line x1={34} x2={294} y1={needY} y2={needY} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" />
        <SvgText x={29} y={needY + 4} fontSize={12} textAnchor="end" fill={c.text}>
          {String(r.input.need)}
        </SvgText>
        <SvgText x={164} y={base + 16} fontSize={12} textAnchor="middle" fill={c.text}>
          pods serving, step by step
        </SvgText>
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof RollupdFields; label: string }[] = [
  { key: 'pods', label: 'Pods wanted' },
  { key: 'surge', label: 'maxSurge (extra)' },
  { key: 'unavailable', label: 'maxUnavailable' },
  { key: 'ready', label: 'Ready after (s)' },
  { key: 'need', label: 'Pods the traffic needs' },
];
const START = ROLLUPD_EXAMPLES[0]!;

export default function RollingUpdateLab() {
  const { c } = useTheme();
  const [t, setT] = useState<RollupdFields>(START.fields);
  const [broken, setBroken] = useState(START.broken);
  const parsed = parseRollupd(t, broken);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RollupdResult>(() => solveRollupd(parseRollupd(START.fields, START.broken).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRollupd(parsed.values));
  const r = last;
  const i = r.input;
  const s = useStepper(r.frames.length, JSON.stringify(i));
  const now = r.frames[s.index]!;

  return (
    <Screen title="Rolling update" subtitle="Put a new version live a few copies at a time, while the service keeps running." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ROLLUPD_EXAMPLES.map((e, k) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={broken === e.broken && JSON.stringify(e.fields) === JSON.stringify(t)}
                  onPress={() => {
                    setT(e.fields);
                    setBroken(e.broken);
                  }}
                  testID={`rlu-example-${k}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="number-pad" testID={`rlu-${x.key}`} />
                </View>
              ))}
            </Row>
            <T variant="smallStrong">The new version</T>
            <Row wrap gap={space.xs}>
              <Chip label="Works" selected={!broken} onPress={() => setBroken(false)} testID="rlu-works" />
              <Chip label="Never becomes ready" selected={broken} onPress={() => setBroken(true)} testID="rlu-broken" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rlu-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rlu-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rlu-now">{`At ${now.time} s: ${now.serving} serving`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${now.old} old pods, ${now.fresh} new pods ready and ${now.starting} starting. The traffic needs ${i.need}.`} style={{ alignItems: 'center' }}>
              <Pods r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="▮" label="old version" />
              <LegendItem color={c.accent} mark="▮" label="new version, ready" />
              <LegendItem color={c.textMuted} mark="…" label="starting, cannot serve yet" />
              <LegendItem color={c.danger} mark="¦" label="pods the traffic needs" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The limits</T>
            <T variant="small" testID="rlu-limits">{`At most ${i.pods} + ${i.surge} = ${i.pods + i.surge} pods exist, and at least ${i.pods} − ${i.unavailable} = ${i.pods - i.unavailable} serve.`}</T>
            <T variant="small" testID="rlu-waves">{r.stuck ? 'The first new pods never pass their readiness check, so no more old pods are replaced. Go back to the old version, or fix the new one.' : `Each wave replaces ${i.surge} + ${i.unavailable} = ${i.surge + i.unavailable}: ${i.pods} ÷ ${i.surge + i.unavailable}, rounded up, is ${r.waves}. Time: ${r.waves} × ${i.ready} = ${r.seconds} s.`}</T>
            <MonoTable label="Pods at each step" header={['Time', 'Old', 'Starting', 'New', 'Serving']} rows={r.frames.map((f) => [`${f.time} s`, String(f.old), String(f.starting), String(f.fresh), String(f.serving)])} testID="rlu-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'maxSurge costs extra machines for a while. maxUnavailable costs capacity. Larger numbers make the update faster.'}</T>
            <T variant="small">{'Old and new versions serve side by side during the update, so both must work with the same database and the same messages.'}</T>
            <T variant="small">{'The readiness check is what makes this safe. Without it, a broken version would replace every good pod.'}</T>
            <T variant="caption" tone="faint">
              {'Whole numbers only (Kubernetes also takes percentages). Here all new pods need the same time, old pods stop at once, and no pod fails later. Real updates are less regular.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rollupd" />
      </Stack>
    </Screen>
  );
}
