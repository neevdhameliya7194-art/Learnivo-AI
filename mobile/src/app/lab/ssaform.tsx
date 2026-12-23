import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseSsa, solveSsa, ssaPhiText, ssaSource, type SsaResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Counting loop', text: 'A: i = 0; s = 0 -> B\nB: if i < n -> C D\nC: s = s + i; i = i + 1 -> B\nD: print s' },
  { label: 'If and else', text: 'A: if p > 0 -> B C\nB: x = 1; y = 5 -> D\nC: x = 2; y = 7 -> D\nD: print x' },
  { label: 'If in a loop', text: 'A: i = 0; m = 0 -> B\nB: if i < 9 -> C F\nC: if i > m -> D E\nD: m = i -> E\nE: i = i + 2 -> B\nF: print m' },
  { label: 'No φ at all', text: 'A: x = 1 -> B\nB: y = x + 1; if y > 5 -> C D\nC: print y\nD: print x' },
];

/** The blocks from top to bottom. Ways forward run on the right, ways back on the left. */
function Blocks({ r, after, marked, width }: { r: SsaResult; after: boolean; marked: string | null; width: number }) {
  const { c } = useTheme();
  const v = r.variables.find((x) => x.name === marked);
  const lines = r.blocks.map((b, i) => (after ? [...r.phis[i]!.map((p) => ({ text: ssaPhiText(p), phi: true })), ...r.code[i]!.map((text) => ({ text, phi: false }))] : ssaSource(b).map((text) => ({ text, phi: false }))));
  const heights = lines.map((l) => 30 + Math.max(1, l.length) * 17);
  const tops = heights.map((_, i) => heights.slice(0, i).reduce((a, h) => a + h + 26, 6));
  const [left, right] = [44, width - 44];
  const height = tops.at(-1)! + heights.at(-1)! + 10;
  const ways = r.blocks.flatMap((b, i) => b.next.map((t) => ({ from: i, to: t })));
  return (
    <Svg width={width} height={height}>
      {ways.map(({ from, to }, k) => {
        const back = to <= from;
        const color = back ? c.warning : c.textMuted;
        if (to === from + 1) {
          const [y1, y2] = [tops[from]! + heights[from]!, tops[to]!];
          const x = width / 2;
          return (
            <G key={k}>
              <Path d={`M${x},${y1}V${y2 - 8}`} stroke={color} strokeWidth={2} fill="none" />
              <Polygon points={`${x},${y2} ${x - 5},${y2 - 9} ${x + 5},${y2 - 9}`} fill={color} />
            </G>
          );
        }
        // Side ways: later ones lie farther out, so that they do not run on top of each other.
        const lane = 12 + (ways.slice(0, k).filter((w) => w.to !== w.from + 1 && w.to <= w.from === back).length % 4) * 8;
        const side = back ? left : right;
        const out = back ? left - lane : right + lane;
        const y1 = tops[from]! + heights[from]! - 10;
        const y2 = tops[to]! + 12;
        const tip = back ? -9 : 9;
        return (
          <G key={k}>
            <Path d={`M${side},${y1}H${out}V${y2}H${side + tip}`} stroke={color} strokeWidth={2} fill="none" />
            <Polygon points={`${side},${y2} ${side + tip},${y2 - 5} ${side + tip},${y2 + 5}`} fill={color} />
          </G>
        );
      })}
      {r.blocks.map((b, i) => {
        const sets = v?.defs.includes(i) ?? false;
        const joins = v?.at.includes(i) ?? false;
        return (
          <G key={b.name}>
            <Rect x={left} y={tops[i]!} width={right - left} height={heights[i]!} rx={8} fill={c.card} />
            <Rect x={left} y={tops[i]!} width={right - left} height={heights[i]!} rx={8} fill={joins ? c.accent : c.secondary} fillOpacity={joins || sets ? 0.16 : 0} stroke={joins ? c.accent : sets ? c.secondary : c.textMuted} strokeWidth={joins || sets ? 3 : 1.5} />
            <SvgText x={left + 10} y={tops[i]! + 18} fontSize={13} fontWeight="700" fill={c.text}>
              {`${b.name}${joins ? '  · values meet' : sets ? `  · sets ${marked}` : ''}`}
            </SvgText>
            {(lines[i]!.length ? lines[i]! : [{ text: '(empty)', phi: false }]).map((l, k) => (
              <SvgText key={k} x={left + 10} y={tops[i]! + 37 + k * 17} fontSize={13} fontFamily="monospace" fontWeight={l.phi ? '700' : '400'} fill={l.phi ? c.accent : c.text}>
                {l.text}
              </SvgText>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SsaLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [after, setAfter] = useState(true);
  const [width, setWidth] = useState(320);
  const parsed = parseSsa(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SsaResult>(() => solveSsa(parseSsa(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.blocks)) setLast(solveSsa(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.blocks));
  const step = r.steps[s.index]!;
  const marked = step.title.startsWith('φ for ') ? step.title.slice(6) : null;
  const names = (bs: number[]) => (bs.length ? bs.map((b) => r.blocks[b]!.name).join(' ') : '–');

  return (
    <Screen title="SSA form" subtitle="Every value gets its own name, and φ joins them." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={x.text === text} onPress={() => setText(x.text)} testID={`ss-example-${i}`} />
              ))}
            </Row>
            <Input label="Program: one block on each line" value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="none" testID="ss-text" />
            <T variant="caption" tone="faint">
              Name: statements with ; between them, then an arrow to the next blocks. Statements are x = …, if … and print ….
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ss-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ss-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="Your program" selected={!after} onPress={() => setAfter(false)} testID="ss-before" />
              <Chip label="In SSA form" selected={after} onPress={() => setAfter(true)} testID="ss-after" />
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              testID="ss-graph"
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.blocks.map((b, i) => `Block ${b.name}: ${[...(after ? [...r.phis[i]!.map(ssaPhiText), ...r.code[i]!] : ssaSource(b))].join('; ') || 'empty'}. Next: ${b.next.length ? names(b.next) : 'end'}.`).join(' ')}
            >
              <Blocks r={r} after={after} marked={marked} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="φ" label="joins values" />
              <LegendItem color={c.secondary} mark="=" label="sets the variable of this step" />
              <LegendItem color={c.warning} mark="↑" label="way back (loop)" />
            </Row>
            <StepControls s={s} note={`${step.title}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Block by block</T>
            <MonoTable
              label="Dominators, immediate dominator and dominance frontier of every block"
              testID="ss-table"
              header={['block', 'dominated by', 'closest', 'frontier', 'φ for']}
              rows={r.blocks.map((b, i) => [b.name, names(r.dom[i]!), r.idom[i]! < 0 ? '–' : r.blocks[r.idom[i]!]!.name, names(r.frontier[i]!), r.phis[i]!.map((p) => p.variable).join(' ') || '–'])}
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">In SSA form every name is set in one place only. A compiler can then see at once where a value comes from, which makes constants, copies and dead code easy to find.</T>
            <T variant="small">φ has one input for each way into the block and picks the one for the way that was really taken. It is not a real instruction: the compiler later turns it into copies at the ends of the blocks before.</T>
            <T variant="small">A variable set in block X needs a φ in the dominance frontier of X. The φ sets the variable too, so the rule is used again from there.</T>
            <T variant="caption" tone="faint">
              The lab leaves out a φ when the variable is not read any more (pruned SSA). Textbooks that show minimal SSA may have a few more. Arrays, pointers and function calls are not covered. Inputs of φ stand in the order in which the blocks were typed.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ssaform" />
      </Stack>
    </Screen>
  );
}
