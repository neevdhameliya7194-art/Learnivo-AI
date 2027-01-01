import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { MAKEBUILD_EXAMPLES, parseMakeBuild, solveMakeBuild, type MakeBuildStep, type MakeBuildFields, type MakeBuildResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const COL = 112;
const BOX = 86;
const ROW = 42;

/** Files from left to right; an arrow means "is used to make". */
function Graph({ r, at }: { r: MakeBuildResult; at: number }) {
  const { c } = useTheme();
  const { rules, sources, changed, same } = r.input;
  const names = [...sources, ...rules.map((q) => q.target)];
  const cols = Math.max(...names.map((n) => r.level[n]!)) + 1;
  const inCol = Array.from({ length: cols }, (_, k) => names.filter((n) => r.level[n] === k));
  const tall = Math.max(...inCol.map((v) => v.length)) * ROW;
  const spot = (n: string) => {
    const v = inCol[r.level[n]!]!;
    return { x: 4 + r.level[n]! * COL, y: (tall - v.length * ROW) / 2 + v.indexOf(n) * ROW + 6 };
  };
  const state = (n: string): MakeBuildStep | undefined => r.steps.slice(0, at + 1).find((s) => s.target === n);
  const now = r.steps[at]!.target;
  const tone = (n: string) => {
    if (changed.includes(n)) return c.warning;
    if (!state(n)?.built) return c.textMuted;
    return same.includes(n) ? c.secondary : c.accent;
  };
  return (
    <Svg width={cols * COL - (COL - BOX) + 8} height={tall + 8}>
      <G>
        {rules.flatMap((q) =>
          q.inputs.map((i) => {
            const [a, b] = [spot(i), spot(q.target)];
            const live = !!state(q.target)?.because.includes(i);
            const [x1, y1, x2, y2] = [a.x + BOX, a.y + 15, b.x - 2, b.y + 15];
            const mid = Math.max(x1 + 8, x2 - (COL - BOX) / 2);
            return <Path key={`${i}>${q.target}`} d={`M ${x1} ${y1} C ${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`} fill="none" stroke={live ? tone(i) : c.textMuted} strokeWidth={live ? 3 : 1.2} strokeOpacity={live ? 1 : 0.7} />;
          }),
        )}
        {names.map((n) => {
          const { x, y } = spot(n);
          const col = tone(n);
          const lit = changed.includes(n) || !!state(n)?.built;
          return (
            <G key={n}>
              <Rect x={x} y={y} width={BOX} height={30} rx={r.level[n] ? 6 : 15} fill={c.card} />
              <Rect x={x} y={y} width={BOX} height={30} rx={r.level[n] ? 6 : 15} fill={col} fillOpacity={lit ? 0.24 : 0.06} stroke={n === now ? c.text : col} strokeWidth={n === now ? 3 : 1.6} />
              <SvgText x={x + BOX / 2} y={y + 19.5} fontSize={12} fontWeight={lit ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {n}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = MAKEBUILD_EXAMPLES[0]!.fields;

export default function MakeBuildLab() {
  const { c } = useTheme();
  const [t, setT] = useState<MakeBuildFields>(START);
  const parsed = parseMakeBuild(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MakeBuildResult>(() => solveMakeBuild(parseMakeBuild(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMakeBuild(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;

  return (
    <Screen title="Incremental build" subtitle="One file changed. Which parts of the program must be built again?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MAKEBUILD_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`mkb-example-${i}`} />
              ))}
            </Row>
            <Input label="Rules: target: made from (seconds)" value={t.rules} onChangeText={(rules) => setT({ ...t, rules })} multiline numberOfLines={6} autoCorrect={false} autoCapitalize="none" testID="mkb-rules" />
            <Input label="Changed files" value={t.changed} onChangeText={(changed) => setT({ ...t, changed })} autoCorrect={false} autoCapitalize="none" testID="mkb-changed" />
            <Row wrap gap={space.xs}>
              <Chip label="Compare times" selected={t.by === 'time'} onPress={() => setT({ ...t, by: 'time' })} testID="mkb-by-time" />
              <Chip label="Compare contents" selected={t.by === 'contents'} onPress={() => setT({ ...t, by: 'contents' })} testID="mkb-by-contents" />
            </Row>
            {t.by === 'contents' ? <Input label="Targets that come out identical (may be empty)" value={t.same} onChangeText={(same) => setT({ ...t, same })} autoCorrect={false} autoCapitalize="none" testID="mkb-same" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mkb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mkb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How the change spreads</T>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`Files and what they are made from. Built again: ${r.built.join(', ') || 'nothing'}. Scroll sideways if it is wider than the screen.`}>
              <Graph r={r} at={s.index} />
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="✎" label="changed" />
              <LegendItem color={c.accent} mark="■" label="built again" />
              {r.input.by === 'contents' ? <LegendItem color={c.secondary} mark="=" label="built, but identical" /> : null}
              <LegendItem color={c.textMuted} mark="□" label="left alone" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Time</T>
            <MonoTable label="Build times in seconds" header={['', 'one processor', 'many']} rows={[['this build', `${r.seconds} s`, `${r.chain} s`], ['everything', `${r.full} s`, `${r.fullChain} s`]]} testID="mkb-table" />
            <T variant="small" testID="mkb-slowest">{`Slowest chain of this build: ${r.slowest.join(' → ')}. More processors cannot make it shorter.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"app: main.o util.o\n\tcc -o app main.o util.o"}
            </T>
            <T variant="small">{"A change travels along the arrows only. A header used everywhere is expensive to touch, so keep such files small and stable."}</T>
            <T variant="small">{"The tool knows only the arrows you wrote. If main.c includes util.h and the rule does not say so, main.o stays old and the program can fail in strange ways."}</T>
            <T variant="small">{"Comparing contents instead of times stops early when a step gives the same file as before, for example after a change in a comment."}</T>
            <T variant="caption" tone="faint">
              {"Every step is assumed to work and to take the same time each run. Real tools also build again when the command itself or the compiler changes, and some share results between computers."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="makebuild" />
      </Stack>
    </Screen>
  );
}
