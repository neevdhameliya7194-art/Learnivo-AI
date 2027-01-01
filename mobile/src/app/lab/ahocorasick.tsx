import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { ahoLabel, parseAho, solveAho, type AhoResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'he, she, his, hers', words: 'he she his hers', text: 'ushers' },
  { label: 'Words in words', words: 'abcd bc c', text: 'abce abcd' },
  { label: 'cat, attic, tic', words: 'cat at attic tic', text: 'cattic' },
  { label: 'DNA', words: 'acg cgt gta tac', text: 'acgtacgta' },
];

/** Columns = depth, rows = leaves; a node with children stands beside its first child. */
function place(r: AhoResult): { x: number; y: number }[] {
  const at = r.nodes.map(() => ({ x: 0, y: 0 }));
  let row = 0;
  const walk = (i: number, depth: number) => {
    const { children } = r.nodes[i]!;
    at[i]!.x = depth;
    at[i]!.y = row;
    children.forEach((e, k) => {
      if (k) row++;
      walk(e.to, depth + 1);
    });
  };
  walk(0, 0);
  return at;
}

function Trie({ r, index, width }: { r: AhoResult; index: number; width: number }) {
  const { c } = useTheme();
  const pos = place(r);
  const deep = Math.max(...pos.map((p) => p.x));
  const rows = Math.max(...pos.map((p) => p.y)) + 1;
  const gap = Math.max(44, Math.min(70, (width - 44) / Math.max(1, deep)));
  const w = Math.max(width, deep * gap + 44);
  const X = (i: number) => 22 + pos[i]!.x * gap;
  const Y = (i: number) => 24 + pos[i]!.y * 52;
  const step = r.steps[index]!;
  const passed = new Set([step.from, ...step.jumps]);
  return (
    <Svg width={w} height={rows * 52 + 4}>
      {r.nodes.slice(1).map((n) => {
        const x1 = X(n.parent);
        const y1 = Y(n.parent);
        const x2 = X(n.id);
        const y2 = Y(n.id);
        return y1 === y2 ? <Line key={n.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.textMuted} strokeWidth={2} /> : <Path key={n.id} d={`M ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2}`} fill="none" stroke={c.textMuted} strokeWidth={2} />;
      })}
      {r.nodes
        .filter((n) => n.fail > 0)
        .map((n) => {
          const [x1, y1, x2, y2] = [X(n.id), Y(n.id), X(n.fail), Y(n.fail)];
          const used = passed.has(n.id) && step.jumps.includes(n.fail);
          // Bend the link sideways, so that it does not run along the edges.
          const side = y1 === y2 ? 26 : 0;
          return <Path key={n.id} d={`M ${x1} ${y1} Q ${(x1 + x2) / 2 + (side ? 0 : 12)} ${(y1 + y2) / 2 + side} ${x2} ${y2}`} fill="none" stroke={c.secondary} strokeWidth={used ? 3.5 : 1.5} strokeDasharray="5,4" />;
        })}
      {r.nodes.slice(1).map((n) => {
        // The letters lie on top of the links, each on its own small plate.
        const x = X(n.id) - 15 - (gap - 30) / 2;
        const y = Y(n.id) - 9;
        return (
          <G key={n.id}>
            <Rect x={x - 7} y={y - 8} width={14} height={15} rx={4} fill={c.card} />
            <SvgText x={x} y={y + 4} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n.text.at(-1)}
            </SvgText>
          </G>
        );
      })}
      {r.nodes.map((n) => {
        const here = n.id === step.to;
        const was = !here && passed.has(n.id);
        return (
          <G key={n.id}>
            <Circle cx={X(n.id)} cy={Y(n.id)} r={14} fill={c.card} />
            <Circle cx={X(n.id)} cy={Y(n.id)} r={14} fill={here ? c.accent : was ? c.warning : c.cardAlt} fillOpacity={here || was ? 0.3 : 1} stroke={here ? c.accent : was ? c.warning : c.border} strokeWidth={here ? 3 : 2} />
            {n.word >= 0 ? <Circle cx={X(n.id)} cy={Y(n.id)} r={10} fill="none" stroke={c.text} strokeWidth={1.5} /> : null}
            <SvgText x={X(n.id)} y={Y(n.id) + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(n.id)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** The text in boxes; the letters of the words found at this step are marked. */
function Letters({ r, index, width }: { r: AhoResult; index: number; width: number }) {
  const { c } = useTheme();
  const per = Math.max(8, Math.floor((width - 2) / 26));
  const step = r.steps[index]!;
  const long = step.found.length ? r.words[step.found[0]!]!.length : 0;
  return (
    <Svg width={width} height={Math.ceil(r.text.length / per) * 32}>
      {[...r.text].map((ch, i) => {
        const x = 1 + (i % per) * 26;
        const y = 2 + Math.floor(i / per) * 32;
        const hit = i <= index && i > index - long;
        const now = i === index;
        return (
          <G key={i}>
            <Rect x={x} y={y} width={24} height={26} rx={4} fill={hit ? c.accent : c.cardAlt} fillOpacity={hit ? 0.28 : 1} stroke={now ? c.warning : hit ? c.accent : c.border} strokeWidth={now ? 3 : 1} />
            <SvgText x={x + 12} y={y + 18} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {ch === ' ' ? '␣' : ch}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function AhoCorasickLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseAho(f.words, f.text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveAho(parseAho(e0.words, e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify({ words: r.words, text: r.text })) setR(solveAho(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify([r.words, r.text]));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Many words at once" subtitle="Aho–Corasick reads the text once and finds every word of a list." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`ah-example-${i}`} />
              ))}
            </Row>
            <Input label="Words to look for" value={f.words} onChangeText={(words) => setF({ ...f, words })} autoCapitalize="none" autoCorrect={false} testID="ah-words" />
            <Input label="Text" value={f.text} onChangeText={(text) => setF({ ...f, text })} autoCapitalize="none" autoCorrect={false} testID="ah-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ah-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ah-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Text ${r.text}, letter ${s.index + 1} of ${r.text.length}.`}>
              <Letters r={r} index={s.index} width={width} />
            </View>
            <ScrollView horizontal tabIndex={0} accessibilityLabel="Trie of the words. Scroll sideways if it is wider than the screen.">
              <View accessible accessibilityRole="image" accessibilityLabel={`Trie with ${r.nodes.length} nodes. Now at ${ahoLabel(r.nodes[step.to]!)}.`}>
                <Trie r={r} index={s.index} width={width} />
              </View>
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="now here" />
              <LegendItem color={c.warning} mark="●" label="passed in this step" />
              <LegendItem color={c.secondary} mark="- -" label="failure link" />
              <LegendItem color={c.textMuted} mark="◎" label="a word ends" />
            </Row>
            <T variant="small" tone="muted">
              Links that lead to the root (0) are not drawn.
            </T>
            <StepControls s={s} note={step.note} />
            <T variant="small" tone="muted" testID="ah-cost">
              {`Moves: ${r.moves} (${r.text.length} letters and ${r.moves - r.text.length} failure link${r.moves - r.text.length === 1 ? '' : 's'}). Trying every word at every place takes ${r.naive} comparison${r.naive === 1 ? '' : 's'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Links, level by level</T>
            <MonoTable
              label="Failure link and output link of every node"
              header={['node', 'text', 'failure', 'output']}
              rows={r.order.map((i) => {
                const n = r.nodes[i]!;
                return [String(i), n.text, n.fail ? `${n.fail} ${r.nodes[n.fail]!.text}` : 'root', n.out < 0 ? '–' : r.nodes[n.out]!.text];
              })}
              testID="ah-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'fail(node) = longest proper suffix\n             that is in the trie\ntime O(text + all words + matches)'}
            </T>
            <T variant="small">With one word this is the KMP algorithm. The failure links do the work of its prefix table.</T>
            <T variant="small">Links are set level by level (breadth first), because each one uses the link of the parent, which is shorter.</T>
            <T variant="small">The output link finds a short word that ends inside a longer one, such as “he” in “she”.</T>
            <T variant="small">The text is never read backwards. Each failure link goes at least one level up, and each letter goes down at most one, so there are at most 2n moves.</T>
            <T variant="caption" tone="faint">
              Used in word filters, virus scanners and network intrusion detection. Capital letters are turned into small ones here. The bound of 2n does not count reporting the matches.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ahocorasick" />
      </Stack>
    </Screen>
  );
}
