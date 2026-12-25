import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { RANDWALK_EXAMPLES, fmtRandWalk, parseRandWalk, randWalkPos, solveRandWalk, type RandWalkResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { steps: string; p: string; target: string };

const H = 170;
const PAD = { l: 38, r: 10, t: 12, b: 26 };

/** One bar for every position the walk can end on; the position asked about is highlighted. */
function EndChart({ r, width }: { r: RandWalkResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const n = r.input.steps;
  const top = Math.max(...r.points.map((x) => x.prob));
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  // Every whole position from −n to n gets a slot, so the gaps of the wrong parity stay visible.
  const slot = plotW / (2 * n + 1);
  const x = (k: number) => PAD.l + slot * (k + n) + slot / 2;
  const y = (v: number) => PAD.t + plotH * (1 - v / top);
  const every = Math.max(2, 2 * Math.ceil((2 * n + 1) / 9 / 2));
  const k0 = r.input.target;
  const inView = Math.abs(k0) <= n;
  return (
    <Svg width={w} height={H}>
      <G>
        <Line x1={PAD.l} y1={PAD.t + plotH} x2={w - PAD.r} y2={PAD.t + plotH} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + plotH} stroke={c.textFaint} strokeWidth={1} />
        <SvgText x={PAD.l - 4} y={PAD.t + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {fmtRandWalk(top)}
        </SvgText>
        <SvgText x={PAD.l - 4} y={PAD.t + plotH} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
        {r.points.map((pt) => {
          const chosen = pt.k === k0;
          const colour = chosen ? c.accent : c.secondary;
          const label = !chosen && pt.k % every === 0 && (!inView || Math.abs(pt.k - k0) * slot >= 22);
          return (
            <G key={pt.k}>
              <Rect x={x(pt.k) - slot * 0.8} y={y(pt.prob)} width={slot * 1.6} height={Math.max(0, PAD.t + plotH - y(pt.prob))} fill={colour} fillOpacity={chosen ? 0.85 : 0.35} stroke={colour} strokeWidth={chosen ? 1.5 : 0.5} />
              {label ? (
                <SvgText x={x(pt.k)} y={H - 10} fontSize={9} textAnchor="middle" fill={c.textMuted}>
                  {randWalkPos(pt.k)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        {inView ? (
          <G>
            {r.reachable ? null : <Line x1={x(k0)} y1={PAD.t} x2={x(k0)} y2={PAD.t + plotH} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 3" />}
            <SvgText x={x(k0)} y={H - 10} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {randWalkPos(k0)}
            </SvgText>
          </G>
        ) : null}
      </G>
    </Svg>
  );
}

/** Where the walk is likely to be after each step: the mean and one and two standard deviations either side. */
function SpreadChart({ r, width }: { r: RandWalkResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const n = r.input.steps;
  const { p } = r.input;
  const drift = p - r.q;
  const sdAt = (t: number) => Math.sqrt(4 * t * p * r.q);
  const reach = Math.min(n, Math.ceil(Math.max(Math.abs(r.mean) + 2 * r.sd, Math.abs(r.input.target), 2) * 1.08));
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const x = (t: number) => PAD.l + (t / n) * plotW;
  const y = (v: number) => PAD.t + plotH * (0.5 - Math.max(-1, Math.min(1, v / reach)) / 2);
  const ts = Array.from({ length: n + 1 }, (_, t) => t);
  const band = (m: number) => [...ts.map((t) => `${x(t)},${y(drift * t + m * sdAt(t))}`), ...[...ts].reverse().map((t) => `${x(t)},${y(drift * t - m * sdAt(t))}`)].join(' ');
  const showTarget = r.reachable && Math.abs(r.input.target) <= reach;
  return (
    <Svg width={w} height={H}>
      <G>
        <Polygon points={band(2)} fill={c.secondary} fillOpacity={0.14} />
        <Polygon points={band(1)} fill={c.secondary} fillOpacity={0.22} />
        <Line x1={PAD.l} y1={y(0)} x2={w - PAD.r} y2={y(0)} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + plotH} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={x(0)} y1={y(0)} x2={x(n)} y2={y(r.mean)} stroke={c.secondary} strokeWidth={2} />
        {showTarget ? <Circle cx={x(n)} cy={y(r.input.target)} r={5} fill={c.accent} stroke={c.text} strokeWidth={1} /> : null}
        <SvgText x={PAD.l - 4} y={PAD.t + 6} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {randWalkPos(Math.round(reach))}
        </SvgText>
        <SvgText x={PAD.l - 4} y={y(0) + 3} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={PAD.l - 4} y={PAD.t + plotH} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {randWalkPos(-Math.round(reach))}
        </SvgText>
        <SvgText x={PAD.l} y={H - 8} fontSize={10} fill={c.textMuted}>
          step 0
        </SvgText>
        <SvgText x={w - PAD.r} y={H - 8} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {`step ${n}`}
        </SvgText>
      </G>
    </Svg>
  );
}

const E0 = RANDWALK_EXAMPLES[0];
const solve = (f: Fields) => {
  const v = parseRandWalk(f.steps, f.p, f.target);
  return v.values ? { r: solveRandWalk(v.values) } : { error: v.error };
};

export default function RandWalkLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>({ steps: E0.steps, p: E0.p, target: E0.target });
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RandWalkResult>(() => solve({ steps: E0.steps, p: E0.p, target: E0.target }).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const n = r.input.steps;
  const k = r.input.target;
  const listed = r.points.filter((x) => x.prob >= 0.001);

  return (
    <Screen title="Simple random walk" subtitle="Steps left or right at random: where the walker can end, how likely each place is, and how fast the spread grows." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RANDWALK_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={f.steps === e.steps && f.p === e.p && f.target === e.target} onPress={() => setF({ steps: e.steps, p: e.p, target: e.target })} testID={`rw-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Steps n (1 to 50)" value={f.steps} onChangeText={(v) => setF({ ...f, steps: v })} keyboardType="number-pad" testID="rw-steps" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Chance p of a step right" value={f.p} onChangeText={(v) => setF({ ...f, p: v })} testID="rw-p" />
              </View>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Final position k" value={f.target} onChangeText={(v) => setF({ ...f, target: v })} keyboardType="numbers-and-punctuation" testID="rw-target" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="rw-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="rw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rw-working">
              {r.working}
            </T>
            <T variant="small" tone="muted" testID="rw-more">
              {`P(S ≥ ${randWalkPos(k)}) = ${fmtRandWalk(r.atLeast)}. ${n % 2 === 0 ? `Back at the start: P(S = 0) = ${fmtRandWalk(r.back)}.` : 'It cannot be back at 0 after an odd number of steps.'} Most likely final position: ${r.modes.map(randWalkPos).join(' and ')}${r.modes.length > 1 ? ' (equally likely)' : ''}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Where the walker is after ${n} step${n === 1 ? '' : 's'}`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of the chance of each final position from ${randWalkPos(-n)} to ${randWalkPos(n)}. The most likely is ${r.modes.map(randWalkPos).join(' and ')}; the chance of ${randWalkPos(k)} is ${fmtRandWalk(r.prob)}.`}
              style={{ alignItems: 'center' }}
            >
              <EndChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="k" label="the position you asked about" />
              <LegendItem color={c.secondary} mark="■" label="other positions" />
              {r.reachable ? null : <LegendItem color={c.warning} mark="- -" label="cannot be reached" />}
            </Row>
            <MonoTable
              label="Final positions with the steps right needed, the number of orders and the probability"
              header={['k', 'right', 'orders', 'P(S = k)']}
              rows={listed.map((x) => [randWalkPos(x.k), String(x.rights), String(x.ways), fmtRandWalk(x.prob)])}
              testID="rw-table"
            />
            {listed.length < r.points.length ? (
              <T variant="caption" tone="faint">
                {`${r.points.length - listed.length} positions with a chance below 0.001 are left out of the table.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How the spread grows</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`The expected position and the bands one and two standard deviations either side, for steps 0 to ${n}. After ${n} steps the mean is ${fmtRandWalk(r.mean)} and the standard deviation is ${fmtRandWalk(r.sd)}.`} style={{ alignItems: 'center' }}>
              <SpreadChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="expected position, t(p − q)" />
              <LegendItem color={c.secondary} mark="▒" label="within 1 and 2 standard deviations" />
              {r.reachable ? <LegendItem color={c.accent} mark="●" label={`final position ${randWalkPos(k)}`} /> : null}
            </Row>
            <T variant="small" testID="rw-spread">
              {`After ${n} step${n === 1 ? '' : 's'} the standard deviation is √(4 × ${n} × ${fmtRandWalk(r.input.p)} × ${fmtRandWalk(r.q)}) = ${fmtRandWalk(r.sd)}. Four times as many steps would only double it.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'To end at k after n steps the walker needs r = (n + k)/2 steps right:\nP(Sₙ = k) = C(n, r) · pʳ · qⁿ⁻ʳ.'}</T>
            <T variant="small">{'n + k must be even. After an even number of steps the walker is on an even position, after an odd number on an odd one.'}</T>
            <T variant="small">{'Mean n(p − q), variance 4npq. A fair walk goes nowhere on average, yet its typical distance from the start still grows, like √n.'}</T>
            <T variant="caption" tone="faint">
              {'One walker on a line, steps of exactly one unit, every step independent with the same p, and no walls. Every number here is an exact probability; nothing is simulated. Questions about the path on the way (first return, hitting a wall, the highest point) need other tools, such as the Gambler’s ruin lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="randwalk" />
      </Stack>
    </Screen>
  );
}
