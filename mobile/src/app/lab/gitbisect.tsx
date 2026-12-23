import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Polyline, Text as SvgText } from 'react-native-svg';
import { parseBisect, solveBisect, type BisectResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Straight line', paths: 'c0 c1 c2 c3 c4 c5 c6 c7 c8', good: 'c0', bad: 'c8', culprit: 'c6' },
  { label: 'Merged branch', paths: 'A B C D G H\nB E F G', good: 'A', bad: 'H', culprit: 'F' },
  { label: 'Sixteen suspects', paths: 'v0 v1 v2 v3 v4 v5 v6 v7 v8 v9 v10 v11 v12 v13 v14 v15 v16', good: 'v0', bad: 'v16', culprit: 'v1' },
  { label: 'Two branches', paths: 'r a1 a2 a3 a4 m1 n1 m2 z\nr b1 b2 b3 m1\na2 d1 d2 m2', good: 'r', bad: 'z', culprit: 'd1' },
];

/** The history like `git log --graph`: the newest commit at the top, one lane for each typed path. */
function History({ r, index, width }: { r: BisectResult; index: number; width: number }) {
  const { c } = useTheme();
  const { names, parents, good, bad } = r.input;
  const step = r.steps[index];
  const suspects = new Set(step ? step.suspects : [r.input.culprit]);
  const rowH = 32;
  const n = names.length;
  // A lane is kept by the first child in line; other children start a new one.
  const lane: number[] = [];
  const taken = new Set<number>();
  let lanes = 0;
  for (const i of r.order) {
    const p = parents[i]!.find((q) => !taken.has(q));
    if (p === undefined) lane[i] = lanes++;
    else {
      lane[i] = lane[p]!;
      taken.add(p);
    }
  }
  const gap = Math.min(44, (width - 190) / Math.max(1, lanes));
  const x = (i: number) => 20 + lane[i]! * gap;
  const y = (i: number) => 18 + (n - 1 - r.order.indexOf(i)) * rowH;
  // Lines run down the outer lane and change lanes in one row, so they do not cross other commits.
  const bend = (i: number, p: number) => (x(i) < x(p) ? `${x(p)},${y(i) + rowH}` : `${x(i)},${y(p) - rowH}`);
  const textX = 20 + lanes * gap + 4;
  const what = (i: number) => {
    const k = step ? step.suspects.indexOf(i) : -1;
    if (step && i === step.test) return `test this: ${step.isBad ? 'bad' : 'good'}`;
    if (!step && i === r.input.culprit) return 'first bad commit';
    if (k >= 0) return `suspect, w = ${step!.weights[k]}`;
    if (i === good) return 'known good';
    if (i === bad) return 'known bad';
    return 'ruled out';
  };
  return (
    <Svg width={width} height={n * rowH + 6}>
      {r.order.flatMap((i) => parents[i]!.map((p) => <Polyline key={`${i}-${p}`} points={`${x(i)},${y(i)} ${bend(i, p)} ${x(p)},${y(p)}`} fill="none" stroke={c.textMuted} strokeWidth={2} />))}
      {r.order.map((i) => {
        const testing = step ? i === step.test : i === r.input.culprit;
        return <Circle key={i} cx={x(i)} cy={y(i)} r={testing ? 11 : 8} fill={testing ? c.warning : suspects.has(i) ? c.accent : c.card} stroke={testing ? c.text : suspects.has(i) ? c.accent : c.textMuted} strokeWidth={2} />;
      })}
      {r.order.map((i) => (
        <SvgText key={i} x={textX} y={y(i) + 4} fontSize={13} fontWeight={what(i).startsWith('test') || what(i).startsWith('first') ? '700' : '400'} fill={c.text}>
          {`${names[i]}  ${what(i)}`}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function GitBisectLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseBisect(f.paths, f.good, f.bad, f.culprit);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveBisect(parseBisect(e0.paths, e0.good, e0.bad, e0.culprit).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveBisect(parsed.values));
  const s = useStepper(Math.max(1, r.steps.length), JSON.stringify(r.input));
  const { names } = r.input;

  return (
    <Screen title="Git bisect" subtitle="Something worked last week and is broken today. Which commit broke it? Halve the suspects with every test." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`gb-example-${i}`} />
              ))}
            </Row>
            <Input label="History: one path per line, from old to new" value={f.paths} onChangeText={(paths) => setF({ ...f, paths })} multiline autoCapitalize="none" autoCorrect={false} testID="gb-paths" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Good commit" value={f.good} onChangeText={(good) => setF({ ...f, good })} autoCapitalize="none" autoCorrect={false} testID="gb-good" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Bad commit" value={f.bad} onChangeText={(bad) => setF({ ...f, bad })} autoCapitalize="none" autoCorrect={false} testID="gb-bad" />
              </View>
            </Row>
            <Input label="First bad commit (the secret)" value={f.culprit} onChangeText={(culprit) => setF({ ...f, culprit })} autoCapitalize="none" autoCorrect={false} testID="gb-culprit" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The history with ${names.length} commits, the newest at the top. ${r.steps[s.index] ? `Now testing ${names[r.steps[s.index]!.test]}.` : ''}`}
            >
              <History r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="suspect" />
              <LegendItem color={c.warning} mark="●" label="tested now" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]?.note ?? r.answer} />
          </Stack>
        </Card>

        {r.steps.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Every test</T>
              <MonoTable label="Every test" header={['#', 'Suspects', 'Test', 'Result', 'Left']} rows={r.steps.map((x, i) => [String(i + 1), String(x.suspects.length), names[x.test]!, x.isBad ? 'bad' : 'good', String(x.after.length)])} testID="gb-table" />
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'git bisect start\ngit bisect bad\ngit bisect good c0\n…test, then answer good or bad\ngit bisect reset'}
            </T>
            <T variant="small">A straight history with n suspects needs at most ⌈log₂ n⌉ tests: 10 tests are enough for 1000 commits.</T>
            <T variant="small">With branches, w counts the suspects inside a commit (itself and its ancestors). The best commit to test has the largest smaller half, min(w, n − w).</T>
            <T variant="small">It works only if the fault stays once it has come in. A test that sometimes passes by luck sends the search the wrong way.</T>
            <T variant="caption" tone="faint">
              Up to 20 commits. When two commits are equally good to test, this page takes the older one; Git may choose the other. Commits that cannot be tested (git bisect skip) are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gitbisect" />
      </Stack>
    </Screen>
  );
}
