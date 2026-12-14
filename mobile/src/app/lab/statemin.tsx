import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseStateMin, solveStateMin, type StateMinResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Seven states (textbook)', table: 'a a/0 b/0\nb c/0 d/0\nc a/0 d/0\nd e/0 f/1\ne a/0 f/1\nf g/0 f/1\ng a/0 f/1' },
  { label: 'Sequence detector', table: 'S0 S1/0 S2/0\nS1 S3/0 S4/0\nS2 S5/0 S6/0\nS3 S0/0 S0/0\nS4 S0/1 S0/0\nS5 S0/0 S0/0\nS6 S0/1 S0/0' },
  { label: 'Pairs merge at once', table: 'A B/0 C/1\nB A/0 C/1\nC C/1 A/0\nD C/1 B/0' },
  { label: 'Already minimal', table: 'A: B/0, C/0\nB: A/1, C/1\nC: C/0, A/0' },
];

/** Each partition P1, P2, … as a row of blocks; blocks that end up merged are tinted. */
function Rounds({ r, width }: { r: StateMinResult; width: number }) {
  const { c } = useTheme();
  const rows = r.input.rows;
  const n = rows.length;
  const w = Math.max(280, Math.min(width, 620));
  const labelW = 34;
  const gap = 8;
  const rowH = 40;
  const h = r.rounds.length * rowH + 6;
  const longest = Math.max(...rows.map((x) => x.name.length));
  const unit = Math.min(14 + longest * 8, (w - labelW - 4 - gap * (n - 1)) / n);
  const finalBlock = (i: number) => r.blocks[r.blockOf[i]!]!;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.rounds.map((round, k) => {
          let x = labelW;
          const y = 4 + k * rowH;
          return (
            <G key={`p${k}`}>
              <SvgText x={2} y={y + 21} fontSize={12} fill={c.text} fontWeight="bold">
                {`P${k + 1}`}
              </SvgText>
              {round.blocks.map((b) => {
                const bw = b.length * unit + (b.length - 1) * 2;
                const merged = finalBlock(b[0]!).length > 1 && b.every((i) => finalBlock(b[0]!).includes(i));
                const x0 = x;
                x += bw + gap;
                return (
                  <G key={b.join('-')}>
                    <Rect x={x0} y={y} width={bw} height={30} rx={8} fill={merged ? c.accent : c.textFaint} fillOpacity={merged ? 0.3 : 0.12} stroke={merged ? c.accent : c.textFaint} strokeWidth={1.5} />
                    <SvgText x={x0 + bw / 2} y={y + 19} fontSize={unit < 22 ? 10 : 12} fill={c.text} textAnchor="middle">
                      {b.map((i) => rows[i]!.name).join(' ')}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function StateMinLab() {
  const { c } = useTheme();
  const [table, setTable] = useState(EXAMPLES[0]!.table);
  const [width, setWidth] = useState(320);
  const parsed = parseStateMin(table);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StateMinResult>(() => solveStateMin(parseStateMin(EXAMPLES[0]!.table).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStateMin(parsed.values));
  const r = last;
  const k = r.input.rows[0]!.next.length;
  const cols = Array.from({ length: k }, (_, j) => (k === 1 ? 'x' : k === 2 ? `x=${j}` : `x=${j.toString(2).padStart(2, '0')}`));

  return (
    <Screen title="Equivalent states and state reduction" subtitle="Merge states that no input sequence can tell apart, with the partition method round by round, and get the smaller state table." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={table === e.table} onPress={() => setTable(e.table)} testID={`sm-example-${i}`} />
              ))}
            </Row>
            <Input
              label="State table, one state per line: present state, then next/output for each input column (x = 0, then x = 1)"
              value={table}
              onChangeText={setTable}
              multiline
              autoCorrect={false}
              autoCapitalize="none"
              style={{ minHeight: 150 }}
              testID="sm-table-input"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sm-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Partitions, round by round</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.rounds.map((round, i) => `P${i + 1}: ${round.blocks.map((b) => b.map((j) => r.input.rows[j]!.name).join(' ')).join(' | ')}`).join('. ')}
            >
              <Rounds r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Block of equivalent states (merged)" />
              <LegendItem color={c.textFaint} mark="■" label="Block that still splits, or a lone state" />
            </Row>
            <MonoTable
              label="Reduced state table"
              header={['State', 'Same as', ...cols]}
              rows={r.reduced.map((x) => [x.name, x.members.length > 1 ? x.members.slice(1).join(' ') : '–', ...x.next.map((nx, j) => `${nx}/${x.out[j]}`)])}
              testID="sm-reduced"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Two states are equivalent when every input sequence gives the same output sequence from both. Equivalent states can be merged without changing what the circuit does.'}</T>
            <T variant="small">{'Partition method: P1 groups states by their outputs. Each round keeps two states together only if, for every input, their next states were in the same block of the last round. When a round changes nothing, the blocks are the states of the reduced circuit.'}</T>
            <T variant="small">{'Fewer states can mean fewer flip-flops: n states need ⌈log₂ n⌉ of them. The implication-chart method gives the same answer.'}</T>
            <T variant="caption" tone="faint">
              {'The table must be completely specified (every next state and output given); incompletely specified tables need compatible classes instead. Moore machines can be entered by repeating the state’s output in every column. Unreachable states are reduced like the rest.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="statemin" />
      </Stack>
    </Screen>
  );
}
