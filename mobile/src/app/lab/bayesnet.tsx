import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { bayesPatterns, parseBayesNet, showPlate, solveBayesNet, type BayesFact, type BayesNetNode, type BayesNetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Facts = Record<string, boolean>;
const EXAMPLES: { label: string; text: string; ask: string; facts: Facts }[] = [
  { label: 'Burglar alarm', text: 'Burglary = 0.001\nQuake = 0.002\nAlarm | Burglary Quake = 0.95 0.94 0.29 0.001\nJohn | Alarm = 0.9 0.05\nMary | Alarm = 0.7 0.01', ask: 'Burglary', facts: { John: true, Mary: true } },
  { label: 'Wet grass', text: 'Rain = 0.2\nSprinkler | Rain = 0.01 0.4\nWet | Sprinkler Rain = 0.99 0.9 0.8 0', ask: 'Rain', facts: { Wet: true } },
  { label: 'Two medical tests', text: 'Disease = 0.01\nTestA | Disease = 0.95 0.05\nTestB | Disease = 0.9 0.1', ask: 'Disease', facts: { TestA: true, TestB: true } },
  { label: 'A blocked chain', text: 'Study = 0.6\nGrasp | Study = 0.8 0.3\nMarks | Grasp = 0.9 0.25', ask: 'Marks', facts: { Grasp: true } },
];

const factList = (nodes: BayesNetNode[], facts: Facts): BayesFact[] => nodes.map((n) => facts[n.name] ?? null);

/** Rows of the picture: a child is always below its parents, with at most 3 boxes in a row. */
function layout(nodes: BayesNetNode[]): number[][] {
  const depth: number[] = [];
  nodes.forEach((n, i) => (depth[i] = n.parents.length ? 1 + Math.max(...n.parents.map((p) => depth[p]!)) : 0));
  const rows: number[][] = [];
  for (let d = 0; d <= Math.max(...depth); d++) {
    const all = nodes.map((_, i) => i).filter((i) => depth[i] === d);
    for (let k = 0; k < all.length; k += 3) rows.push(all.slice(k, k + 3));
  }
  return rows;
}

const BOX = { w: 96, h: 54, gap: 38 };

/** The network: an arrow from each cause to its effect, and the updated chance in every box. */
function Network({ r, width }: { r: BayesNetResult; width: number }) {
  const { c } = useTheme();
  const rows = layout(r.nodes);
  const at: { x: number; y: number; row: number }[] = [];
  rows.forEach((row, y) => row.forEach((i, k) => (at[i] = { x: (width * (k + 0.5)) / row.length, y: 6 + y * (BOX.h + BOX.gap), row: y })));
  return (
    <Svg width={width} height={rows.length * (BOX.h + BOX.gap) - BOX.gap + 12}>
      {r.nodes.flatMap((n, i) =>
        n.parents.map((p) => {
          const [a, b] = [at[p]!, at[i]!];
          const [x1, y1, x2, y2] = [a.x, a.y + BOX.h, b.x, b.y - 2];
          // An arrow over a whole row bends outwards, so that it does not hide behind a box.
          const bend = b.row - a.row > 1 ? (Math.min(a.x, b.x) < width / 2 ? -1 : 1) * (BOX.w * 0.75) : 0;
          const [mx, my] = [(x1 + x2) / 2 + bend, (y1 + y2) / 2];
          const len = Math.hypot(x2 - mx, y2 - my) || 1;
          const [ux, uy] = [(x2 - mx) / len, (y2 - my) / len];
          return (
            <G key={`${p}-${i}`}>
              <Path d={`M${x1},${y1}Q${mx},${my} ${x2 - ux * 8},${y2 - uy * 8}`} stroke={c.textMuted} strokeWidth={2} fill="none" />
              <Polygon points={`${x2},${y2} ${x2 - ux * 10 - uy * 5},${y2 - uy * 10 + ux * 5} ${x2 - ux * 10 + uy * 5},${y2 - uy * 10 - ux * 5}`} fill={c.textMuted} />
            </G>
          );
        }),
      )}
      {r.nodes.map((n, i) => {
        const { x, y } = at[i]!;
        const fact = r.facts[i] !== null;
        const q = i === r.query;
        const cut = r.separated.includes(i);
        const colour = fact ? c.warning : q ? c.accent : c.secondary;
        const left = x - BOX.w / 2;
        return (
          <G key={n.name}>
            <Rect x={left} y={y} width={BOX.w} height={BOX.h} rx={10} fill={c.card} stroke={cut ? c.textMuted : colour} strokeWidth={q || fact ? 3 : 1.5} strokeDasharray={cut ? '5 4' : undefined} />
            <SvgText x={x} y={y + 18} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n.name}
            </SvgText>
            <SvgText x={x} y={y + 35} fontSize={12} textAnchor="middle" fill={c.text}>
              {fact ? (r.facts[i] ? 'true (fact)' : 'false (fact)') : showPlate(r.posterior[i]!)}
            </SvgText>
            <Rect x={left + 10} y={y + 42} width={BOX.w - 20} height={5} rx={2.5} fill={c.cardAlt} />
            <Rect x={left + 10} y={y + 42} width={(BOX.w - 20) * r.posterior[i]!} height={5} rx={2.5} fill={colour} />
          </G>
        );
      })}
    </Svg>
  );
}

export default function BayesNetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState({ text: e0.text, ask: e0.ask, facts: e0.facts });
  const [width, setWidth] = useState(320);
  const [last, setLast] = useState<{ key: string; r: BayesNetResult }>(() => {
    const nodes = parseBayesNet(e0.text).values!;
    return { key: JSON.stringify({ text: e0.text, ask: e0.ask, facts: e0.facts }), r: solveBayesNet(nodes, factList(nodes, e0.facts), 0).values! };
  });
  const parsed = parseBayesNet(f.text);
  const asked = parsed.values ? Math.max(0, parsed.values.findIndex((n) => n.name === f.ask)) : 0;
  const solved = parsed.values ? solveBayesNet(parsed.values, factList(parsed.values, f.facts), asked) : { error: parsed.error };
  // The last valid answer stays on screen while a mistake is being corrected.
  const key = JSON.stringify(f);
  if (solved.values && key !== last.key) setLast({ key, r: solved.values });
  const r = last.r;
  const names = (parsed.values ?? r.nodes).map((n) => n.name);
  const asking = names[Math.min(asked, names.length - 1)];

  /** A fact goes from unknown to true to false and back. */
  const turn = (name: string) => {
    const facts = { ...f.facts };
    if (facts[name] === undefined) facts[name] = true;
    else if (facts[name]) facts[name] = false;
    else delete facts[name];
    setF({ ...f, facts });
  };

  return (
    <Screen title="Bayesian network" subtitle="Causes, effects and a few facts: work out how likely everything else has become." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.text === x.text} onPress={() => setF(x)} testID={`bn-example-${i}`} />
              ))}
            </Row>
            <Input label="Variables, causes first" value={f.text} onChangeText={(text) => setF({ ...f, text })} multiline numberOfLines={6} autoCorrect={false} autoCapitalize="none" testID="bn-text" />
            <T variant="caption" tone="faint">
              A cause: Rain = 0.2. An effect: Wet | Rain Tap = 0.9 0.8 0.7 0. Its numbers are the chance of “true” for each case of its parents, in the order {bayesPatterns(2).join(', ')}.
            </T>
            <T variant="smallStrong">Question: how likely is…</T>
            <Row wrap gap={space.xs}>
              {names.map((n) => (
                <Chip key={n} label={n} selected={n === asking} onPress={() => setF({ ...f, ask: n })} testID={`bn-ask-${n}`} />
              ))}
            </Row>
            <T variant="smallStrong">Facts: tap to change from unknown to true to false</T>
            <Row wrap gap={space.xs}>
              {names.map((n) => (
                <Chip key={n} label={`${n}: ${f.facts[n] === undefined ? '?' : f.facts[n] ? 'true' : 'false'}`} selected={f.facts[n] !== undefined} onPress={() => turn(n)} testID={`bn-fact-${n}`} />
              ))}
            </Row>
            {solved.error ? (
              <T variant="small" tone="danger" testID="bn-error" accessibilityLiveRegion="polite">
                {solved.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Network. ${r.nodes.map((n, i) => `${n.name}${n.parents.length ? `, caused by ${n.parents.map((p) => r.nodes[p]!.name).join(' and ')}` : ''}: ${r.facts[i] === null ? showPlate(r.posterior[i]!) : `known to be ${r.facts[i] ? 'true' : 'false'}`}`).join('. ')}.`}
            >
              <Network r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="?" label="the question" />
              <LegendItem color={c.warning} mark="✓" label="a fact" />
              <LegendItem color={c.secondary} mark="p" label="chance of true, given the facts" />
              {r.separated.length ? <LegendItem color={c.textMuted} mark="- -" label="blocked: cannot change the answer" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="bn-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Stories that agree with the facts</T>
            {r.terms.slice(0, 8).map((t) => (
              <View key={t.world.join()}>
                <T variant="small" testID="bn-term">
                  {r.nodes.map((n, i) => (t.world[i] ? n.name : `not ${n.name}`)).join(', ')}
                </T>
                <T variant="caption" tone="muted" style={{ fontFamily: 'monospace' }}>
                  {`${t.text} = ${showPlate(t.p)}`}
                </T>
              </View>
            ))}
            {r.terms.length > 8 ? (
              <T variant="caption" tone="faint">
                The 8 largest of {r.terms.length} products are shown.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'P(all) = product of P(each | its parents)\nP(Q | facts) = P(Q, facts) / P(facts)'}
            </T>
            <T variant="small">Two causes of one effect start out independent. Once the effect is seen they compete: evidence for one cause makes the other less likely. This is called explaining away.</T>
            <T variant="small">A known variable blocks a chain (A → B → C) and a common cause (A ← B → C). At a common effect (A → B ← C) it is the other way round: the path is blocked until B, or something B causes, is known.</T>
            <T variant="caption" tone="faint">
              Yes/no variables only, at most 8, each with at most 3 parents. Every story is added up, which doubles the work with each variable; large networks use variable elimination or sampling. The arrows are your model: the arithmetic cannot tell you whether they are the true causes.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bayesnet" />
      </Stack>
    </Screen>
  );
}
