import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { GCDT_EXAMPLES, gcdtIndex, parseGcdt, solveGcdt, type GcdtResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { a: string; b: string; c: string; d: string; first: string; last: string };

/** Rounds as dots. An arc joins two rounds that touch the same element: earlier to later. */
function Arcs({ r, width }: { r: GcdtResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const { first, last } = r.input;
  const X = (i: number) => 16 + ((i - first) * (w - 32)) / (last - first);
  const clash = new Set(r.pairs.filter((p) => p.kind !== 'same').flatMap((p) => [p.read, p.write]));
  return (
    <Svg width={w} height={190}>
      <G>
        {r.pairs
          .filter((p) => p.kind !== 'same')
          .map((p) => {
            const [x1, x2] = [X(p.write), X(p.read)];
            const flow = p.kind === 'flow';
            const h = Math.min(78, 16 + Math.abs(x2 - x1) * 0.45);
            const y = flow ? 86 : 104;
            return <Path key={p.write} d={`M ${x1} ${y} Q ${(x1 + x2) / 2} ${flow ? y - 2 * h : y + 2 * h} ${x2} ${y}`} fill="none" stroke={flow ? c.accent : c.warning} strokeWidth={2.2} strokeDasharray={flow ? undefined : '6 3'} />;
          })}
        {Array.from({ length: last - first + 1 }, (_, n) => first + n).map((i) => (
          <G key={i}>
            <Circle cx={X(i)} cy={95} r={10} fill={clash.has(i) ? c.dangerSoft : c.cardAlt} stroke={clash.has(i) ? c.danger : c.textMuted} strokeWidth={1.4} />
            <SvgText x={X(i)} y={99} fontSize={10} textAnchor="middle" fill={c.text}>
              {String(i).replace('-', '−')}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ a: e.a, b: e.b, c: e.c, d: e.d, first: e.first, last: e.last });
const START = pickFields(GCDT_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string; wide?: boolean }[] = [
  { key: 'a', label: 'a (write)' },
  { key: 'b', label: 'b (write)' },
  { key: 'c', label: 'c (read)' },
  { key: 'd', label: 'd (read)' },
  { key: 'first', label: 'First i' },
  { key: 'last', label: 'Last i' },
];

export default function GcdTestLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseGcdt(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GcdtResult>(() => solveGcdt(parseGcdt(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGcdt(parsed.values));
  const r = last;
  const { a, b, c: cc, d, first, last: end } = r.input;
  const rounds = Array.from({ length: end - first + 1 }, (_, n) => first + n);
  const m = (v: number) => String(v).replace('-', '−');

  return (
    <Screen title="GCD test" subtitle="Can the rounds of a loop run at the same time? One division gives a quick answer." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {GCDT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`gt-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: x.wide ? 280 : 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`gt-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="gt-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="mono" testID="gt-loop">{`for i = ${m(first)} to ${m(end)}: X[${gcdtIndex(a, b)}] = X[${gcdtIndex(cc, d)}] + 1`}</T>
            <T variant="small" testID="gt-test">{`Round x writes and round y reads the same element when ${m(a)}x ${cc < 0 ? '+' : '−'} ${Math.abs(cc)}y = d − b = ${m(r.gap)}. The left side is always a multiple of ${r.gcd}, and ${m(r.gap)} is ${r.possible ? '' : 'not '}one.`}</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Rounds ${first} to ${end}. ${r.flow} pairs where a later round reads what was written, ${r.anti} where an earlier round reads first.`} style={{ alignItems: 'center' }}>
              <Arcs r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="⌒" label="written, then read later" />
              <LegendItem color={c.warning} mark="⌣" label="read, then overwritten later" />
            </Row>
            <T variant="small" testID="gt-kinds">{`Flow dependences: ${r.flow}. Anti-dependences: ${r.anti}.${r.distance !== null ? ` They are always ${Math.abs(r.distance)} round${Math.abs(r.distance) === 1 ? '' : 's'} apart.` : ''}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What each round touches</T>
            <MonoTable label="Element written and read in each round" header={['i', 'writes', 'reads']} rows={rounds.map((i) => [m(i), `X[${m(a * i + b)}]`, `X[${m(cc * i + d)}]`])} testID="gt-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'X[a·i + b] = … X[c·i + d] …\na clash needs gcd(a, c) to divide d − b'}
            </T>
            <T variant="small">{'If it does not divide, no two rounds ever touch the same element. The compiler may run them in any order, or several at once.'}</T>
            <T variant="small">{'If it divides, the test proves nothing: the clash may lie outside the loop. Compilers then use a sharper test that looks at the bounds.'}</T>
            <T variant="small">{'A flow dependence is a real need for an earlier result. An anti-dependence only reuses a place, so a copy of the array removes it.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one loop, one array and indexes of the form a·i + b. With gcd 1, which is common, the test never rules anything out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gcdtest" />
      </Stack>
    </Screen>
  );
}
