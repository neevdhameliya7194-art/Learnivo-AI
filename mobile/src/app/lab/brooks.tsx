import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseBrooks, solveBrooks, type BrooksResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook: 4 + 2 late', team: '4', each: '5000', loss: '250', added: '2', newEach: '840' },
  { label: 'Team as it is', team: '6', each: '5000', loss: '250', added: '0', newEach: '0' },
  { label: 'One strong hire', team: '4', each: '5000', loss: '250', added: '1', newEach: '3000' },
  { label: 'Double a big team', team: '10', each: '4000', loss: '300', added: '8', newEach: '1500' },
];

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');

/** Everyone on a circle, one line for every pair; the lines that newcomers bring are drawn on top. */
function TeamGraph({ team, added, size }: { team: number; added: number; size: number }) {
  const { c } = useTheme();
  const n = team + added;
  const mid = size / 2;
  const radius = mid - 26;
  const at = (i: number) => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    return { x: mid + radius * Math.cos(a), y: mid + radius * Math.sin(a) };
  };
  const old: [number, number][] = [];
  const fresh: [number, number][] = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) (b < team ? old : fresh).push([a, b]);
  const dot = n > 14 ? 10 : 13;
  return (
    <Svg width={size} height={size}>
      {old.map(([a, b]) => (
        <Line key={`o${a}-${b}`} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke={c.text} strokeOpacity={0.45} strokeWidth={1.5} />
      ))}
      {fresh.map(([a, b]) => (
        <Line key={`n${a}-${b}`} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke={c.danger} strokeOpacity={0.75} strokeWidth={1.5} strokeDasharray="5 3" />
      ))}
      {Array.from({ length: n }, (_, i) => (
        <G key={i}>
          <Circle cx={at(i).x} cy={at(i).y} r={dot} fill={c.card} stroke={i < team ? c.accent : c.danger} strokeWidth={2.5} />
          <SvgText x={at(i).x} y={at(i).y + 4} fontSize={dot > 10 ? 11 : 9} fontWeight="700" textAnchor="middle" fill={c.text}>
            {i < team ? `E${i + 1}` : `N${i - team + 1}`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function BrooksLab() {
  const { c } = useTheme();
  const [team, setTeam] = useState(EXAMPLES[0]!.team);
  const [each, setEach] = useState(EXAMPLES[0]!.each);
  const [loss, setLoss] = useState(EXAMPLES[0]!.loss);
  const [added, setAdded] = useState(EXAMPLES[0]!.added);
  const [newEach, setNewEach] = useState(EXAMPLES[0]!.newEach);
  const [width, setWidth] = useState(320);
  const parsed = parseBrooks(team, each, loss, added, newEach);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BrooksResult>(() => solveBrooks(parseBrooks('4', '5000', '250', '2', '840').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBrooks(parsed.values));
  const r = last;
  const size = Math.min(width, 340);
  const load = (e: (typeof EXAMPLES)[number]) => {
    setTeam(e.team);
    setEach(e.each);
    setLoss(e.loss);
    setAdded(e.added);
    setNewEach(e.newEach);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => team === e.team && each === e.each && loss === e.loss && added === e.added && newEach === e.newEach;
  const m = r.input.added;

  return (
    <Screen title="Brooks’s law" subtitle="Why can adding people to a late project make it later?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`bl-example-${i}`} />
              ))}
            </Row>
            <Input label="People on the team now (2 to 12)" value={team} onChangeText={setTeam} keyboardType="number-pad" testID="bl-team" />
            <Input label="Output of one person working alone (LOC a year)" value={each} onChangeText={setEach} keyboardType="decimal-pad" testID="bl-each" />
            <Input label="Output lost on each communication path (LOC a year)" value={loss} onChangeText={setLoss} keyboardType="decimal-pad" testID="bl-loss" />
            <Input label="People added late (0 to 8)" value={added} onChangeText={setAdded} keyboardType="number-pad" testID="bl-added" />
            <Input label="Output of each newcomer while learning (LOC a year)" value={newEach} onChangeText={setNewEach} keyboardType="decimal-pad" testID="bl-new" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who has to talk to whom</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Team graph: ${r.input.team} team members joined by ${r.pathsBefore} lines, one for every pair.${m > 0 ? ` ${m} newcomer${m === 1 ? '' : 's'} bring${m === 1 ? 's' : ''} ${r.newPaths} more lines, ${r.pathsAfter} in all.` : ''}`}
            >
              <TeamGraph team={r.input.team} added={m} size={size} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="○" label="E: on the team already" />
              <LegendItem color={c.text} mark="—" label={`Paths today: ${r.pathsBefore}`} />
              {m > 0 ? <LegendItem color={c.danger} mark="○" label="N: newcomer" /> : null}
              {m > 0 ? <LegendItem color={c.danger} mark="┄" label={`New paths (dashed): ${r.newPaths}`} /> : null}
            </Row>
            <T variant="caption" tone="muted">
              Each line is a pair of people who must keep each other up to date. People are added one at a time, but lines are added a whole team at a time.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`bl-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable
              label="Output of a team where everyone is experienced, by team size"
              header={['Team', 'Paths', 'LOC a year', '']}
              rows={r.sizes.map((q) => [String(q.size), String(q.paths), show(q.output), q.size === r.bestTeam ? 'highest' : q.size === r.input.team ? 'now' : ''])}
              testID="bl-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'paths = n(n − 1)/2\noutput = people × output each − paths × loss'}
            </T>
            <T variant="small">{'Fred Brooks, in The Mythical Man-Month: adding people to a late software project makes it later. Newcomers need time to learn, the old hands lose time teaching them, and the number of paths grows with the square of the team.'}</T>
            <T variant="small">{'Work that splits into separate pieces with little talking (testing many screens, say) suffers far less. That is why big projects are cut into small teams with narrow interfaces.'}</T>
            <T variant="caption" tone="faint">
              {'This is a simple textbook model, not a measurement. It treats every pair as one path with the same cost, counts output in lines of code (a rough measure), ignores the time the old hands spend teaching, and assumes every pair really does talk. Real teams lose less with good structure and more with bad.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="brooks" />
      </Stack>
    </Screen>
  );
}
