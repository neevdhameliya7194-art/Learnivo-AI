import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { SKIPLIST_LIMITS, parseSkipList, skipNext, solveSkipList, type SkipKey, type SkipResult, type SkipStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const TEXTBOOK = '3:1 6:4 7:1 9:2 12:1 17:2 19:1 21:3 25:1 26:2';
const EXAMPLES = [
  { label: 'Find 19', keys: TEXTBOOK, target: '19', h: 2 },
  { label: 'Insert 20 (height 3)', keys: TEXTBOOK, target: '20', h: 3 },
  { label: 'New tallest key', keys: '10:2 20:1 30:3 40:1 50:2', target: '5', h: 5 },
  { label: 'All height 1', keys: '2 4 6 8 10 12 14 16', target: '15', h: 1 },
];
const HEIGHTS = Array.from({ length: SKIPLIST_LIMITS.maxHeight }, (_, i) => i + 1);

const COL = 46;
const BOX = 30;
const LEV = 26;

const nm = (x: number | null) => (x === null ? 'head' : String(x));

/** Towers for the head, every key and NIL, with the pointers on each level; the search path so far is drawn thick. */
function SkipDiagram({ keys, steps, index, newKey }: { keys: SkipKey[]; steps: SkipStep[]; index: number; newKey: number | null }) {
  const { c } = useTheme();
  const levels = Math.max(1, ...keys.map((k) => k.height));
  const cols: (SkipKey | null)[] = [null, ...keys];
  const top = 8;
  const yOf = (lev: number) => top + (levels - lev) * LEV;
  const xOf = (i: number) => 8 + i * COL;
  const nilX = xOf(cols.length);
  const colOf = (key: number | null) => (key === null ? 0 : 1 + keys.findIndex((k) => k.key === key));
  const taken = new Set(steps.slice(0, index + 1).filter((s) => s.kind === 'right').map((s) => `${s.level}:${s.at}`));
  const cur = steps[index];
  const base = yOf(1) + LEV;
  const width = nilX + BOX + 8;
  return (
    <Svg width={width} height={base + 22}>
      {Array.from({ length: levels }, (_, li) => {
        const lev = li + 1;
        const y = yOf(lev) + BOX / 2 - 3;
        const chain: (number | null)[] = [null];
        let p = skipNext(keys, null, lev);
        while (p !== null) {
          chain.push(p);
          p = skipNext(keys, p, lev);
        }
        return chain.map((from, k) => {
          const to = k + 1 < chain.length ? chain[k + 1]! : null;
          const x1 = xOf(colOf(from)) + BOX;
          const x2 = to === null ? nilX : xOf(colOf(to));
          const hot = to !== null && taken.has(`${lev}:${to}`);
          const col = hot ? c.warning : c.text;
          return (
            <G key={`p${lev}-${k}`}>
              <Line x1={x1} y1={y} x2={x2 - 5} y2={y} stroke={col} strokeOpacity={hot ? 1 : 0.5} strokeWidth={hot ? 3 : 1} />
              <Polygon points={`${x2},${y} ${x2 - 6},${y - 3} ${x2 - 6},${y + 3}`} fill={col} fillOpacity={hot ? 1 : 0.5} />
            </G>
          );
        });
      })}
      {cols.map((k, i) => {
        const h = k === null ? levels : k.height;
        const isNew = k !== null && k.key === newKey;
        const color = k === null ? c.secondary : isNew ? c.success : c.accent;
        return (
          <G key={`c${i}`}>
            {Array.from({ length: h }, (_, li) => {
              const lev = li + 1;
              const here = cur && cur.level === lev && (cur.at ?? null) === (k === null ? null : k.key);
              return (
                <Rect
                  key={lev}
                  x={xOf(i)}
                  y={yOf(lev)}
                  width={BOX}
                  height={BOX - 6}
                  fill={here ? c.warning : color}
                  fillOpacity={here ? 0.4 : 0.16}
                  stroke={here ? c.warning : color}
                  strokeWidth={here ? 2.5 : 1}
                />
              );
            })}
            <SvgText x={xOf(i) + BOX / 2} y={base + 12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {k === null ? 'head' : String(k.key)}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={nilX + BOX / 2} y={base + 12} fontSize={11} textAnchor="middle" fill={c.text}>
        NIL
      </SvgText>
      {Array.from({ length: levels }, (_, li) => (
        <Rect key={`n${li}`} x={nilX} y={yOf(li + 1)} width={BOX} height={BOX - 6} fill={c.text} fillOpacity={0.08} stroke={c.text} strokeOpacity={0.4} strokeWidth={1} />
      ))}
    </Svg>
  );
}

export default function SkipListLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [keys, setKeys] = useState(e0.keys);
  const [target, setTarget] = useState(e0.target);
  const [h, setH] = useState(e0.h);
  const parsed = parseSkipList(keys, target, h);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SkipResult>(() => solveSkipList(parseSkipList(e0.keys, e0.target, e0.h).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSkipList(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Skip list" subtitle="Search a sorted list in expected O(log n) by riding express lanes: move right while the next key is smaller, otherwise drop a level." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keys === e.keys && target === e.target && h === e.h}
                  onPress={() => {
                    setKeys(e.keys);
                    setTarget(e.target);
                    setH(e.h);
                  }}
                  testID={`sk-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Keys as key:height (height 1 if left out)" value={keys} onChangeText={setKeys} autoCapitalize="none" autoCorrect={false} testID="sk-keys" />
            <Input label="Key to find (or insert)" value={target} onChangeText={setTarget} keyboardType="number-pad" testID="sk-target" />
            <T variant="smallStrong">Height of the new key if it is inserted (instead of coin flips)</T>
            <Row wrap gap={space.xs}>
              {HEIGHTS.map((x) => (
                <Chip key={x} label={String(x)} selected={h === x} onPress={() => setH(x)} testID={`sk-height-${x}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="sk-update">{`update[ ] (last node on each level, top first): ${r.update
              .map((u, i) => `L${i + 1} ${nm(u)}`)
              .reverse()
              .join(', ')}`}</T>
            <T variant="small" tone="muted">{`${r.input.keys.length} keys, ${r.levels} level${r.levels === 1 ? '' : 's'}, ${r.pointers} forward pointers in the nodes.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The search, step by step</T>
            <ScrollView horizontal tabIndex={0} accessibilityRole="image" accessibilityLabel={`Skip list diagram with ${r.levels} levels. ${step.note} Scroll sideways if it is wider than the screen.`}>
              <SkipDiagram keys={r.input.keys} steps={r.steps} index={s.index} newKey={null} />
            </ScrollView>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▮" label="Head (as tall as the list)" />
              <LegendItem color={c.accent} mark="▮" label="Key tower" />
              <LegendItem color={c.warning} mark="→" label="Path so far and where the search stands" />
            </Row>
          </Stack>
        </Card>

        {r.after ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">{`After inserting ${r.input.target} with height ${r.input.newHeight}`}</T>
              <ScrollView horizontal tabIndex={0} accessibilityRole="image" accessibilityLabel={`Skip list after inserting ${r.input.target}: ${r.after.map((k) => `${k.key} height ${k.height}`).join(', ')}. Scroll sideways if it is wider than the screen.`}>
                <SkipDiagram keys={r.after} steps={[]} index={-1} newKey={r.input.target} />
              </ScrollView>
              <LegendItem color={c.success} mark="▮" label="New key: its pointers copy those of update[ ], which now point to it" />
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable label="Search steps" header={['#', 'Level', 'Next', 'Move', 'Stand on']} rows={r.steps.map((x, i) => [String(i + 1), String(x.level), x.next === null ? 'NIL' : String(x.next), x.kind, nm(x.at)])} testID="sk-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Level 1 holds every key in order; each higher level holds a subset and skips ahead. With coin flips (probability ½ to grow one more level) a list of n keys has about log₂ n levels and n extra pointers in all, and search, insertion and deletion take expected O(log n) time.'}</T>
            <T variant="small">{'Search: on each level move right while the next key is smaller than the target, then go down. The last node on each level is update[level]. Insertion splices the new tower in after update[1 … height]; deletion unlinks it from the same nodes.'}</T>
            <T variant="small">{'The worst case is still O(n): if every tower has height 1 the list is an ordinary linked list. Skip lists give balanced-tree speed without rotations, which is why databases such as Redis use them for sorted sets.'}</T>
            <T variant="caption" tone="faint">
              {`Up to ${SKIPLIST_LIMITS.maxKeys} different keys from 0 to ${SKIPLIST_LIMITS.maxKey}, heights 1 to ${SKIPLIST_LIMITS.maxHeight}. You choose the heights instead of coin flips. This search always goes down to level 1 (as insertion needs); a search that stops as soon as it sees the key on a high level can make fewer comparisons.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="skiplist" />
      </Stack>
    </Screen>
  );
}
