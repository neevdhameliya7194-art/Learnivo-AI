import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { LSM_POLICIES, parseLsm, solveLsm, type LsmPolicy, type LsmResult, type LsmRun, type LsmStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; ops: string; memory: string; ratio: string; policy: LsmPolicy }[] = [
  { label: 'Tiering', ops: 'put d 1\nput a 2\nput f 3\nput b 4\nput a 5\nput e 6\nput c 7\nput g 8\nput h 9\nput k 10\nput j 11\nput i 12\nput m 13\nput n 14\nget a\nget f\nget z', memory: '2', ratio: '4', policy: 'tiering' },
  { label: 'Leveling', ops: 'put d 1\nput a 2\nput f 3\nput b 4\nput a 5\nput e 6\nput c 7\nput g 8\nput h 9\nput k 10\nput j 11\nput i 12\nput m 13\nput n 14\nget a\nget f\nget z', memory: '2', ratio: '4', policy: 'leveling' },
  { label: 'Deleting a key', ops: 'put a 1\nput b 2\nput c 3\ndel a\nget a\nput d 4\nput b 5\nget a\nget b', memory: '2', ratio: '3', policy: 'tiering' },
];

const CHIP = 36;
const GAP = 4;
const LEFT = 66;

/** Memory on top, then every level with its sorted runs, newest first. */
function Tree({ step, width }: { step: LsmStep; width: number }) {
  const { c } = useTheme();
  const perRow = Math.max(3, Math.floor((width - LEFT - 14) / (CHIP + GAP)));
  const looked = step.op.kind === 'get' ? step.op.key : null;
  const rows: { name: string; runs: LsmRun[]; disk: boolean }[] = [{ name: 'Memory', runs: [step.memory], disk: false }, ...step.levels.map((runs, i) => ({ name: `Level ${i + 1}`, runs, disk: true }))];
  let y = 8;
  const placed = rows.map((row) => {
    const top = y;
    const boxes = (row.runs.length ? row.runs : [[]]).map((run) => {
      const lines = Math.max(1, Math.ceil(run.length / perRow));
      const box = { run, y, h: lines * (CHIP + GAP) + 8 };
      y += box.h + 6;
      return box;
    });
    y += 8;
    return { ...row, top, boxes };
  });
  const diskY = placed[1] ? placed[1].top - 7 : null;
  return (
    <Svg width={width} height={y}>
      {diskY === null ? null : <Line x1={0} y1={diskY} x2={width} y2={diskY} stroke={c.textMuted} strokeWidth={1} strokeDasharray="5 4" />}
      {placed.map((row) => (
        <G key={row.name}>
          <SvgText x={2} y={row.top + 28} fontSize={13} fontWeight="700" fill={c.text}>
            {row.name}
          </SvgText>
          {row.boxes.map((b, i) => (
            <G key={i}>
              <Rect x={LEFT} y={b.y} width={width - LEFT - 2} height={b.h} rx={8} fill={row.disk ? c.secondary : c.accent} fillOpacity={b.run.length ? 0.14 : 0.04} stroke={row.disk ? c.secondary : c.accent} strokeWidth={1.4} strokeDasharray={b.run.length ? undefined : '4 4'} />
              {b.run.length ? null : (
                <SvgText x={LEFT + 12} y={b.y + 28} fontSize={13} fill={c.text}>
                  empty
                </SvgText>
              )}
              {b.run.map((e, j) => {
                const x = LEFT + 7 + (j % perRow) * (CHIP + GAP);
                const top = b.y + 6 + Math.floor(j / perRow) * (CHIP + GAP);
                const dead = e.value === null;
                const hit = e.key === looked;
                return (
                  <G key={e.key}>
                    <Rect x={x} y={top} width={CHIP} height={CHIP} rx={6} fill={dead ? c.danger : c.card} fillOpacity={dead ? 0.18 : 1} stroke={hit ? c.warning : dead ? c.danger : c.border} strokeWidth={hit ? 3 : 1.2} />
                    <SvgText x={x + CHIP / 2} y={top + 16} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {e.key}
                    </SvgText>
                    <SvgText x={x + CHIP / 2} y={top + 30} fontSize={12} textAnchor="middle" fill={c.text}>
                      {e.value ?? '×'}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          ))}
        </G>
      ))}
    </Svg>
  );
}

const say = (run: LsmRun) => (run.length ? run.map((e) => (e.value === null ? `${e.key} deleted` : `${e.key} ${e.value}`)).join(', ') : 'empty');

export default function LsmTreeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseLsm(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LsmResult>(() => solveLsm(parseLsm(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLsm(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="LSM tree" subtitle="How do databases like Cassandra and RocksDB take so many writes?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`lsm-example-${i}`} />
              ))}
            </Row>
            <Input label="Operations, one on each line: put key value, del key, get key" value={f.ops} onChangeText={(ops) => setF({ ...f, ops })} multiline numberOfLines={7} autoCorrect={false} autoCapitalize="none" testID="lsm-ops" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Keys in memory" value={f.memory} onChangeText={(memory) => setF({ ...f, memory })} keyboardType="number-pad" testID="lsm-memory" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Size ratio T" value={f.ratio} onChangeText={(ratio) => setF({ ...f, ratio })} keyboardType="number-pad" testID="lsm-ratio" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {LSM_POLICIES.map((p) => (
                <Chip key={p.id} label={p.name} selected={f.policy === p.id} onPress={() => setF({ ...f, policy: p.id })} testID={`lsm-policy-${p.id}`} />
              ))}
            </Row>
            <T variant="caption" tone="faint">
              {LSM_POLICIES.find((p) => p.id === f.policy)!.about}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lsm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lsm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After this step. Memory: ${say(step.memory)}. ${step.levels.map((l, i) => `Level ${i + 1}: ${l.length ? l.map(say).join('; then an older run: ') : 'empty'}`).join('. ')}.`}
            >
              <Tree step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▭" label="in memory" />
              <LegendItem color={c.secondary} mark="▭" label="sorted run on disk, newest first" />
              <LegendItem color={c.danger} mark="×" label="tombstone" />
              <LegendItem color={c.warning} mark="□" label="key looked up" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What it costs</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="lsm-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Nothing on disk is changed in place. New values and deletes are written as new sorted runs, in long sequential writes, and the newest copy of a key wins.</T>
            <T variant="small">Tiering merges less often, so it writes less but leaves more runs to search. Leveling keeps one run on each level, so reads are cheaper and writes cost more. With T = 2 the two behave almost alike. A B+ tree reads faster still but rewrites whole pages.</T>
            <T variant="small">A tombstone can be thrown away only when it reaches the oldest data. Dropped earlier, it would let an old copy of the key come back.</T>
            <T variant="caption" tone="faint">
              Costs here count entries and runs, not pages or bytes. Real systems also write a log first so that memory survives a crash, keep Bloom filters and an index for every run, and merge in the background, often one part of a level at a time.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lsmtree" />
      </Stack>
    </Screen>
  );
}
