import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { parseRegWin, REGWIN_EXAMPLES, regwinSlot, solveRegWin, type RegWinResult, type RegWinRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The windows in a ring, with the procedure each one holds. */
function Ring({ windows, row }: { windows: number; row: RegWinRow }) {
  const { c } = useTheme();
  const held = new Map<number, number>();
  for (let d = row.oldest; d <= row.depth; d++) held.set(regwinSlot(d, windows), d);
  const at = (k: number) => {
    const angle = (2 * Math.PI * k) / windows - Math.PI / 2;
    return [140 + 94 * Math.cos(angle), 122 + 94 * Math.sin(angle)] as const;
  };
  return (
    <Svg width={280} height={246}>
      <G>
        <Circle cx={140} cy={122} r={94} fill="none" stroke={c.border} strokeWidth={10} />
        <Path d="M128,60 a64,64 0 0 1 58,16" fill="none" stroke={c.textMuted} strokeWidth={1.8} />
        <Path d="M190,80 l-10,-2 l6,-7 z" fill={c.textMuted} />
        <SvgText x={140} y={112} fontSize={12} textAnchor="middle" fill={c.textMuted}>
          a call moves
        </SvgText>
        <SvgText x={140} y={128} fontSize={12} textAnchor="middle" fill={c.textMuted}>
          clockwise
        </SvgText>
        {Array.from({ length: windows }, (_, k) => {
          const [x, y] = at(k);
          const d = held.get(k);
          const now = k === row.current;
          const color = now ? c.accent : d ? c.secondary : c.textMuted;
          return (
            <G key={k}>
              <Circle cx={x} cy={y} r={25} fill={c.card} />
              <Circle cx={x} cy={y} r={25} fill={color} fillOpacity={now ? 0.28 : d ? 0.18 : 0} stroke={color} strokeWidth={now ? 3 : 1.6} strokeDasharray={d ? undefined : '4 4'} />
              <SvgText x={x} y={y - 3} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {`W${k}`}
              </SvgText>
              <SvgText x={x} y={y + 12} fontSize={11} textAnchor="middle" fill={c.text}>
                {d ? `depth ${d}` : 'free'}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const list = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => String(from + i)).join(', ');

export default function RegWinLab() {
  const { c } = useTheme();
  const [windows, setWindows] = useState(REGWIN_EXAMPLES[0]!.windows);
  const [trace, setTrace] = useState(REGWIN_EXAMPLES[0]!.trace);
  const parsed = parseRegWin(windows, trace);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RegWinResult>(() => solveRegWin(parseRegWin(REGWIN_EXAMPLES[0]!.windows, REGWIN_EXAMPLES[0]!.trace).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRegWin(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Register windows" subtitle="A processor with a ring of register sets can call a procedure without touching memory, until the calls go too deep." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {REGWIN_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={windows === e.windows && trace === e.trace}
                  onPress={() => {
                    setWindows(e.windows);
                    setTrace(e.trace);
                  }}
                  testID={`rw-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Windows (3 to 8)" value={windows} onChangeText={setWindows} keyboardType="number-pad" testID="rw-windows" />
            <Input label="Program: C for a call, R for a return" value={trace} onChangeText={setTrace} autoCapitalize="characters" autoCorrect={false} testID="rw-trace" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Depth ${row.depth} runs in window ${row.current}. In registers: depth ${list(row.oldest, row.depth)}.`} style={{ alignItems: 'center' }}>
              <Ring windows={r.input.windows} row={row} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▶" label="running" />
              <LegendItem color={c.secondary} mark="□" label="waiting, still in registers" />
              <LegendItem color={c.textMuted} mark="–" label="free" />
            </Row>
            <T variant="small" testID="rw-memory">{`In memory: ${row.oldest > 1 ? `depth ${list(1, row.oldest - 1)}` : 'nothing'}.`}</T>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Calls and returns"
              header={['#', 'step', 'depth', 'window', 'memory']}
              rows={r.rows.map((x) => [String(x.step), x.op === 'C' ? 'call' : x.op === 'R' ? 'return' : 'start', String(x.depth), `W${x.current}`, x.trap ?? '—'])}
              testID="rw-table"
            />
            <T variant="small" testID="rw-registers">{`${r.input.windows} windows need 8 + 16 × ${r.input.windows} = ${r.registers} registers. A program sees 32 of them at a time.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A procedure sees 8 global, 8 in, 8 local and 8 out registers. The outs of the caller are the same registers as the ins of the procedure it calls, so arguments and results need no copying.'}</T>
            <T variant="small">{'One window is always kept free, because its registers overlap both neighbours in the ring. So with N windows, N − 1 procedures fit. One call more spills the oldest.'}</T>
            <T variant="small">{'Most programs go up and down a little around one depth, so spills are rare. Deep recursion is the bad case. So is switching to another program, when all windows in use must be saved.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: the SPARC layout, one window moved for each trap, and no switching between programs. The comparison assumes that a plain machine saves and restores 16 registers at every call and return. A good compiler often needs fewer.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="regwin" />
      </Stack>
    </Screen>
  );
}
