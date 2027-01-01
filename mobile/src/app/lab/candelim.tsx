import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { CANDELIM_EXAMPLES, CE_NONE, ceCovers, ceGeneral, ceText, ceVote, parseCandElim, solveCandElim, type CandElimResult, type CeHypothesis } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const MAX_DRAWN = 24;
// Non-breaking space: ordinary runs of spaces collapse in a browser.
const NB = String.fromCharCode(160);
const loose = (h: CeHypothesis) => (h[0] === CE_NONE ? -1 : h.filter((v) => v === '?').length);
const same = (a: CeHypothesis, b: CeHypothesis) => a.join('|') === b.join('|');

/** The version space as a lattice: general at the top, specific at the bottom. */
function SpacePicture({ r, width }: { r: CandElimResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const levels = [...new Set(r.space.map(loose))].sort((a, b) => b - a);
  const rowsOf = levels.map((l) => r.space.filter((h) => loose(h) === l));
  // Boxes are numbered; the list under the picture gives each rule in full.
  const id = (h: CeHypothesis) => r.space.findIndex((q) => same(q, h)) + 1;
  const place = new Map<number, [number, number]>();
  rowsOf.forEach((hs, i) => hs.forEach((h, j) => place.set(id(h), [((j + 0.5) * w) / hs.length, 26 + i * 64])));
  const between = (a: CeHypothesis, b: CeHypothesis) => r.space.some((m) => !same(m, a) && !same(m, b) && ceGeneral(a, m) && ceGeneral(m, b));
  return (
    <Svg width={w} height={levels.length * 64 - 12}>
      <G>
        {r.space.flatMap((a) =>
          r.space
            .filter((b) => !same(a, b) && ceGeneral(a, b) && !between(a, b))
            .map((b) => {
              const [x1, y1] = place.get(id(a))!;
              const [x2, y2] = place.get(id(b))!;
              return <Line key={`${id(a)}-${id(b)}`} x1={x1} y1={y1 + 15} x2={x2} y2={y2 - 15} stroke={c.textFaint} strokeWidth={1.5} />;
            }),
        )}
        {r.space.map((h) => {
          const [x, y] = place.get(id(h))!;
          const [inS, inG] = [r.s.some((q) => same(q, h)), r.g.some((q) => same(q, h))];
          const tone = inS ? c.accent : inG ? c.warning : c.textMuted;
          return (
            <G key={id(h)}>
              <Rect x={x - 17} y={y - 15} width={34} height={30} rx={6} fill={tone} fillOpacity={0.2} stroke={tone} strokeWidth={inS || inG ? 2.5 : 1} />
              <SvgText x={x} y={y + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(id(h))}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

function Border({ name, hint, list, testID }: { name: string; hint: string; list: CeHypothesis[]; testID: string }) {
  return (
    <View>
      <T variant="smallStrong">{`${name}, ${hint}`}</T>
      <T variant="mono" testID={testID}>
        {list.length ? list.map(ceText).join('\n') : 'empty'}
      </T>
    </View>
  );
}

const solve = (text: string) => {
  const v = parseCandElim(text);
  return v.values ? { r: solveCandElim(v.values) } : { error: v.error };
};

export default function CandElimLab() {
  const { c } = useTheme();
  const [text, setText] = useState<string>(CANDELIM_EXAMPLES[0].text);
  const [width, setWidth] = useState(320);
  const [ask, setAsk] = useState<Record<number, string>>({});
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CandElimResult>(() => solve(CANDELIM_EXAMPLES[0].text).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) {
    setLast(now.r);
    setAsk({});
  }
  const r = last;
  const { attributes, examples } = r.input;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const query = r.domains.map((d, i) => ask[i] ?? d[0]!);
  const vote = ceVote(r, query);
  const drawn = !r.collapsed && r.space.length <= MAX_DRAWN;
  // The table lines columns up on the right, so rules are padded to start at the same place.
  const ruleWidth = Math.max(4, ...r.space.slice(0, MAX_DRAWN).map((h) => ceText(h).length));
  const verdict = vote.no === 0 ? 'Every rule says yes, so the answer is yes.' : vote.yes === 0 ? 'Every rule says no, so the answer is no.' : 'The rules disagree, so more examples are needed.';
  const findSFails = examples.filter((e) => !e.positive && ceCovers(r.findS, e.values)).length;

  return (
    <Screen title="Candidate elimination" subtitle="Learn a rule from yes and no examples by keeping track of every rule that still fits." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CANDELIM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`ce-example-${i}`} />
              ))}
            </Row>
            <Input label="Attribute names, then one example on each line ending in yes or no" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 150 }} testID="ce-text" />
            {now.error ? (
              <T variant="small" tone="danger" testID="ce-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ce-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ce-step">{step.index ? `After example ${step.index}` : 'Before any example'}</T>
            {step.index ? <T variant="small" tone="muted">{`${examples[step.index - 1]!.values.join(', ')}: ${examples[step.index - 1]!.positive ? 'yes' : 'no'}`}</T> : null}
            <Border name="G" hint="the most general rules" list={step.g} testID="ce-g" />
            <Border name="S" hint="the most specific rule" list={step.s} testID="ce-s" />
            <StepControls s={s} note={step.note} />
            <T variant="caption" tone="muted">
              {`Order of the values: ${attributes.join(', ')}. ? accepts any value and ∅ accepts none.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rules that fit every example</T>
            {drawn ? (
              <>
                <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.space.length} rules, the most general at the top. Lines join a rule to the next more specific ones.`} style={{ alignItems: 'center' }}>
                  <SpacePicture r={r} width={width} />
                </View>
                <Row wrap gap={space.sm}>
                  <LegendItem color={c.warning} mark="■" label="G, most general" />
                  <LegendItem color={c.accent} mark="■" label="S, most specific" />
                  <LegendItem color={c.textMuted} mark="■" label="in between" />
                </Row>
              </>
            ) : null}
            {r.collapsed ? (
              <T variant="small" testID="ce-space">
                None. Either an example is wrong, or the true rule needs an “or”, which this kind of rule cannot say.
              </T>
            ) : (
              <MonoTable label="Rules in the version space" header={['No.', 'Rule'.padEnd(ruleWidth, NB)]} rows={r.space.slice(0, MAX_DRAWN).map((h, i) => [String(i + 1), ceText(h).padEnd(ruleWidth, NB)])} testID="ce-space" />
            )}
            {r.space.length > MAX_DRAWN ? <T variant="caption" tone="muted">{`The first ${MAX_DRAWN} of ${r.space.length} are listed, without a picture.`}</T> : null}
            <T variant="small" testID="ce-finds">{`Find-S, which looks only at the yes examples, ends with ${ceText(r.findS)}${findSFails ? `. It wrongly accepts ${findSFails} of the no examples and never notices` : ''}.`}</T>
          </Stack>
        </Card>

        {r.collapsed ? null : (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Ask about a new case</T>
              {attributes.map((a, i) => (
                <Row key={`${a}${i}`} wrap gap={space.xs} style={{ alignItems: 'center' }}>
                  <T variant="small" style={{ minWidth: 72 }}>
                    {a}
                  </T>
                  {r.domains[i]!.map((v) => (
                    <Chip key={v} label={v} selected={query[i] === v} onPress={() => setAsk({ ...ask, [i]: v })} testID={`ce-ask-${i}-${v}`} />
                  ))}
                </Row>
              ))}
              <T variant="smallStrong" testID="ce-vote" accessibilityLiveRegion="polite">{`${vote.yes} of ${r.space.length} rules say yes. ${verdict}`}</T>
            </Stack>
          </Card>
        )}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A yes example widens S just enough to accept it and removes rules in G that reject it. A no example narrows G just enough to reject it and removes S if S accepts it.'}</T>
            <T variant="small">{'Every rule that fits lies between S and G, so the two borders describe them all. When they meet, the rule is learned.'}</T>
            <T variant="small">{'The final borders do not depend on the order of the examples.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: rules are “and” only, with one value or ? for each attribute, up to 6 attributes and 12 examples. Only values that appear in the examples are known. One wrong label can empty the space.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="candelim" />
      </Stack>
    </Screen>
  );
}
