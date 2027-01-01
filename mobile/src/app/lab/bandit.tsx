import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { BANDIT_RULE_NAME, f4, parseBandit, solveBandit, type BanditResult, type BanditRound, type BanditRule } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Form = { arms: string; rounds: string; c: string; explore: string; rule: BanditRule };

const EXAMPLES: { label: string; f: Form }[] = [
  { label: 'Unlucky start', f: { arms: 'A: 0.4 0.4\nB: 0 1 1 1 1', rounds: '30', c: '1.414', explore: '3', rule: 'ucb' } },
  { label: 'Three adverts', f: { arms: 'Red: 0 1 0 0 1\nBlue: 1 0 1 1 0\nGreen: 1 0 0 0 0 0', rounds: '40', c: '1.414', explore: '5', rule: 'ucb' } },
  { label: 'Small bonus', f: { arms: 'A: 0.6 0.5\nB: 0.2 0.9 0.9 0.9\nC: 0.5', rounds: '30', c: '0.3', explore: '2', rule: 'ucb' } },
];

/** For each machine: the mean as a full bar and the bonus on top of it. The chosen one is framed. */
function Scores({ r, x, width }: { r: BanditResult; x: BanditRound; width: number }) {
  const { c } = useTheme();
  const [left, h] = [62, 46];
  const top = Math.max(1, ...r.run.rounds.flatMap((q) => q.arms.map((a) => a.score ?? 0)));
  const w = width - left - 58;
  return (
    <Svg width={width} height={r.input.arms.length * h + 6}>
      {r.input.arms.map((arm, i) => {
        const a = x.arms[i]!;
        const y = i * h + 4;
        const m = ((a.mean ?? 0) / top) * w;
        const b = ((a.bonus ?? 0) / top) * w;
        const real = left + (r.means[i]! / top) * w;
        return (
          <G key={arm.name}>
            {i === x.arm ? <Rect x={1} y={y - 2} width={width - 2} height={h - 4} rx={8} fill={c.accent} fillOpacity={0.1} stroke={c.accent} strokeWidth={2} /> : null}
            <SvgText x={8} y={y + 17} fontSize={arm.name.length > 5 ? 10 : 13} fontWeight="700" fill={c.text}>
              {arm.name}
            </SvgText>
            <SvgText x={8} y={y + 32} fontSize={11} fill={c.text}>
              {`n = ${a.n}`}
            </SvgText>
            <Rect x={left} y={y + 8} width={Math.max(m, 0.5)} height={20} fill={c.secondary} fillOpacity={0.45} stroke={c.secondary} strokeWidth={1} />
            {b > 0 ? <Rect x={left + m} y={y + 8} width={b} height={20} fill={c.warning} fillOpacity={0.22} stroke={c.warning} strokeWidth={1} strokeDasharray="4 3" /> : null}
            <Line x1={real} y1={y + 3} x2={real} y2={y + 34} stroke={c.danger} strokeWidth={2.5} />
            <SvgText x={width - 6} y={y + 23} textAnchor="end" fontSize={12} fontWeight="700" fill={c.text}>
              {a.score === null ? 'new' : String(Number(a.score.toFixed(3)))}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function BanditLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Form>(EXAMPLES[0]!.f);
  const [width, setWidth] = useState(320);
  const parsed = parseBandit(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BanditResult>(() => solveBandit(parseBandit(EXAMPLES[0]!.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBandit(parsed.values));
  const r = last;
  const s = useStepper(r.run.rounds.length, JSON.stringify(r.input));
  const x = r.run.rounds[s.index]!;

  return (
    <Screen title="Multi-armed bandit" subtitle="Try something new, or stay with what works?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify({ ...e.f, rule: f.rule }) === JSON.stringify(f)} onPress={() => setF({ ...e.f, rule: f.rule })} testID={`mb-example-${i}`} />
              ))}
            </Row>
            <Input label="Machines and the rewards they pay, in order" value={f.arms} onChangeText={(arms) => setF({ ...f, arms })} multiline autoCorrect={false} testID="mb-arms" />
            <T variant="caption" tone="faint">
              Rewards are from 0 to 1. When a machine has paid its whole list, it begins again.
            </T>
            <Input label="Rounds" value={f.rounds} onChangeText={(rounds) => setF({ ...f, rounds })} keyboardType="number-pad" testID="mb-rounds" />
            <Row wrap gap={space.xs}>
              {(['ucb', 'greedy', 'etc'] as const).map((k) => (
                <Chip key={k} label={BANDIT_RULE_NAME[k]} selected={f.rule === k} onPress={() => setF({ ...f, rule: k })} testID={`mb-rule-${k}`} />
              ))}
            </Row>
            <Input label="Weight c of the bonus in UCB1 (√2 = 1.414 is usual)" value={f.c} onChangeText={(v) => setF({ ...f, c: v })} keyboardType="decimal-pad" testID="mb-c" />
            <Input label="Tries of each machine before “commit”" value={f.explore} onChangeText={(explore) => setF({ ...f, explore })} keyboardType="number-pad" testID="mb-explore" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              testID="mb-graph"
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Before round ${x.round}: ${r.input.arms.map((a, i) => `${a.name} ${x.arms[i]!.mean === null ? 'not tried yet' : `mean ${f4(x.arms[i]!.mean!)}${x.arms[i]!.bonus === null ? '' : ` and bonus ${f4(x.arms[i]!.bonus!)}`} after ${x.arms[i]!.n}`}`).join(', ')}. Played: ${r.input.arms[x.arm]!.name}.`}
            >
              <Scores r={r} x={x} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="▮" label="mean so far" />
              <LegendItem color={c.warning} mark="+" label="bonus for few tries" />
              <LegendItem color={c.danger} mark="|" label="true mean (hidden from the player)" />
              <LegendItem color={c.accent} mark="▯" label="played now" />
            </Row>
            <StepControls s={s} note={x.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Three ways to play the same machines</T>
            <MonoTable
              label="Total reward, regret and number of plays for the three rules"
              testID="mb-table"
              header={['rule', 'reward', 'regret', ...r.input.arms.map((a) => a.name)]}
              rows={r.all.map((q) => [{ ucb: 'UCB1', greedy: 'Greedy', etc: 'Explore' }[q.rule], f4(q.total), f4(q.regret), ...q.pulls.map(String)])}
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="mb-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'score = mean + c·√(ln t ÷ n)\nt = rounds so far, n = tries of this machine'}
            </T>
            <T variant="small">Exploring costs reward now and exploiting can cost reward for ever: greedy may leave the best machine after one unlucky try and never come back.</T>
            <T variant="small">The bonus of UCB1 is large for a machine that was tried seldom and shrinks with every try. So each machine gets another chance, but a poor one gets it less and less often.</T>
            <T variant="small">Regret is what was missed on average by not playing the best machine every time. The same idea is used to choose adverts, web pages and treatments in trials.</T>
            <T variant="caption" tone="faint">
              Real rewards are random; here they are typed, so that a run can be repeated. One list of rewards does not prove that a rule is better in general. Of equal scores the first machine is taken.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bandit" />
      </Stack>
    </Screen>
  );
}
