import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect } from 'react-native-svg';
import { parseTruck, solveTruck, TRUCK_EXAMPLES, truckLost, type TruckResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** One block for each file, lost ones first, with the limit marked. */
function LostBar({ lost, total, limit, width }: { lost: number; total: number; limit: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const step = (w - 4) / total;
  const at = 2 + (limit / 100) * (w - 4);
  return (
    <Svg width={w} height={44}>
      <G>
        {Array.from({ length: total }, (_, i) => {
          const color = i < lost ? c.danger : c.accent;
          return <Rect key={i} x={2 + i * step + 1} y={10} width={step - 2} height={24} rx={3} fill={color} fillOpacity={i < lost ? 0.6 : 0.2} stroke={color} strokeWidth={1.5} />;
        })}
        <Line x1={at} x2={at} y1={2} y2={42} stroke={c.text} strokeWidth={2.4} strokeDasharray="4 3" />
      </G>
    </Svg>
  );
}

const START = TRUCK_EXAMPLES[0]!;

export default function TruckFacLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START.text);
  const [limit, setLimit] = useState(START.limit);
  // Who has left; null means the smallest group that stops the project.
  const [left, setLeft] = useState<string[] | null>(null);
  const [width, setWidth] = useState(320);
  const parsed = parseTruck(text, limit);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TruckResult>(() => solveTruck(parseTruck(START.text, START.limit).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveTruck(parsed.values));
    setLeft(null);
  }
  const r = last;
  const { files, people } = r.input;
  const gone = left ?? r.group;
  const lost = truckLost(r.input, gone);
  const share = (lost.length * 100) / files.length;
  const stopped = share > r.input.limit + 1e-9;
  const pct = String(Number(share.toPrecision(4)));

  return (
    <Screen title="Truck factor" subtitle="How many people could leave before too much of the project is a mystery to everyone who stays?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TRUCK_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && limit === e.limit}
                  onPress={() => {
                    setText(e.text);
                    setLimit(e.limit);
                  }}
                  testID={`tf-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Files, one on each line, with the people who know them" value={text} onChangeText={setText} multiline autoCorrect={false} testID="tf-files" />
            <Input label="The project stops when more than this % of files is lost" value={limit} onChangeText={setLimit} keyboardType="decimal-pad" testID="tf-limit" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="tf-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who has left? Tap to change</T>
            <Row wrap gap={space.xs}>
              {people.map((p, i) => (
                <Chip key={p} label={gone.includes(p) ? `${p} left` : p} selected={gone.includes(p)} onPress={() => setLeft(gone.includes(p) ? gone.filter((x) => x !== p) : [...gone, p])} testID={`tf-person-${i}`} />
              ))}
            </Row>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${lost.length} of ${files.length} files lost. The limit is ${r.input.limit} percent.`} style={{ alignItems: 'center' }}>
              <LostBar lost={lost.length} total={files.length} limit={r.input.limit} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="✕" label="nobody knows it" />
              <LegendItem color={c.accent} mark="✓" label="still known" />
              <LegendItem color={c.text} mark="¦" label={`limit ${r.input.limit}%`} />
            </Row>
            <T variant="small" testID="tf-now">{`${lost.length} of ${files.length} files lost (${pct}%). ${stopped ? 'The project stops.' : 'The project can go on.'}`}</T>
            <Stack gap={space.xs}>
              {files.map((x, i) => {
                const isLost = lost.includes(x.name);
                return (
                  <View key={x.name} testID={`tf-file-${i}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs, padding: space.xs, borderRadius: radius.sm, borderWidth: 1, borderColor: isLost ? c.danger : c.border }}>
                    <T variant="smallStrong">{x.name}</T>
                    <T variant="small" tone="muted">
                      {isLost ? 'nobody left' : `known by ${x.people.filter((p) => !gone.includes(p)).join(', ')}`}
                    </T>
                  </View>
                );
              })}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the risk is</T>
            <MonoTable label="Files known by each person" header={['person', 'files', 'alone']} rows={people.map((p, i) => [p, String(r.counts[i]), String(r.single.filter((x) => x.person === p).length)])} testID="tf-table" />
            <T variant="small" testID="tf-single">{r.single.length ? `Known by one person only: ${r.single.map((x) => `${x.file} (${x.person})`).join(', ')}. Teach these to someone else first.` : 'Every file is known by at least two people.'}</T>
            <T variant="small" testID="tf-greedy">{`Quick method, always taking away whoever knows most of the files still covered: ${r.greedy.join(', ')}. ${r.greedy.length > r.factor ? `That is ${r.greedy.length} people, but ${r.group.join(' and ')} are enough. The quick method gives a number that is too comforting.` : 'Here it finds the right number too.'}`}</T>
            {r.groups > 1 ? <T variant="small" testID="tf-groups">{`${r.groups} different groups of ${r.factor} would stop the project. The answer names one of them.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The truck factor is the fewest people whose leaving stops the project. A factor of 1 means that one resignation, illness or long holiday is enough.'}</T>
            <T variant="small">{'Raise it by sharing work: code reviews, pair programming, short notes on how things run, and giving a task to someone who has not done it before.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: every file counts the same, and a person either knows a file or does not. Tools that read the history of a repository must guess who knows what from who changed it. This number describes a risk in the team, not how good anyone is.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="truckfac" />
      </Stack>
    </Screen>
  );
}
