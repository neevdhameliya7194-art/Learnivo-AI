import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseLinScan, solveLinScan, type LinScanResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One spill', vars: 'a:1-14 b:2-5 c:3-10 d:4-12 e:6-8 f:9-16 g:11-13', regs: '3' },
  { label: 'Same, 4 registers', vars: 'a:1-14 b:2-5 c:3-10 d:4-12 e:6-8 f:9-16 g:11-13', regs: '4' },
  { label: 'A long-lived variable', vars: 'n:1-20 a:2-4 b:3-6 c:5-8 d:7-10 e:9-12', regs: '2' },
  { label: 'New one spilled', vars: 'a:1-5 b:2-6 c:3-12 d:7-9', regs: '2' },
];

/** What has happened to a variable by step `at`: not reached (−1), in memory (0) or a register from 1. */
function placeAt(r: LinScanResult, name: string, at: number): number {
  const i = r.steps.findIndex((x) => x.v.name === name);
  if (i > at) return -1;
  const spill = r.spillStep[name];
  if (spill !== undefined && spill <= at) return 0;
  return r.steps[i]!.held.indexOf(name) + 1;
}

function Intervals({ r, width, at }: { r: LinScanResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 560));
  const left = 48;
  const row = 22;
  const lo = Math.min(...r.input.vars.map((v) => v.start));
  const hi = Math.max(...r.input.vars.map((v) => v.end)) + 1;
  const base = r.steps.length * row + 6;
  const sx = (t: number) => left + ((t - lo) / (hi - lo)) * (w - left - 12);
  const gap = Math.max(1, Math.ceil((hi - lo) / 8));
  const ticks = Array.from({ length: Math.ceil((hi - lo) / gap) }, (_, i) => lo + i * gap);
  const now = r.steps[at]!.v.start;
  return (
    <Svg width={w} height={base + 20}>
      <G>
        <Rect x={sx(now)} y={0} width={sx(now + 1) - sx(now)} height={base} fill={c.warning} fillOpacity={0.22} />
        {ticks.map((t) => (
          <G key={t}>
            <Line x1={sx(t)} y1={2} x2={sx(t)} y2={base} stroke={c.border} />
            <SvgText x={(sx(t) + sx(t + 1)) / 2} y={base + 14} fontSize={10} textAnchor="middle" fill={c.text}>
              {String(t)}
            </SvgText>
          </G>
        ))}
        {r.steps.map(({ v }, i) => {
          const y = 4 + i * row;
          const p = placeAt(r, v.name, at);
          const col = p < 0 ? c.textFaint : p === 0 ? c.danger : c.accent;
          return (
            <G key={v.name}>
              <SvgText x={left - 6} y={y + 13} fontSize={11} fontWeight={i === at ? '700' : '400'} textAnchor="end" fill={c.text}>
                {v.name}
              </SvgText>
              <Rect x={sx(v.start)} y={y + 1} width={sx(v.end + 1) - sx(v.start)} height={row - 5} rx={3} fill={col} fillOpacity={p < 0 ? 0.1 : 0.25} stroke={i === at ? c.text : col} strokeWidth={i === at ? 2 : 1} strokeDasharray={p === 0 ? '4,3' : undefined} />
              {p >= 0 ? (
                <SvgText x={(sx(v.start) + sx(v.end + 1)) / 2} y={y + 13} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {p === 0 ? 'M' : `R${p}`}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function LinScanLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [vars, setVars] = useState(e0.vars);
  const [regs, setRegs] = useState(e0.regs);
  const [width, setWidth] = useState(320);
  const parsed = parseLinScan(vars, regs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LinScanResult>(() => solveLinScan(parseLinScan(e0.vars, e0.regs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLinScan(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const st = r.steps[s.index]!;

  return (
    <Screen title="Linear-scan register allocation" subtitle="One pass over the live intervals decides which variables get a register and which go to memory." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={vars === ex.vars && regs === ex.regs}
                  onPress={() => {
                    setVars(ex.vars);
                    setRegs(ex.regs);
                  }}
                  testID={`ln-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Live intervals, name:first-last instruction" value={vars} onChangeText={setVars} autoCapitalize="none" autoCorrect={false} testID="ln-vars" />
            <Input label="Registers (1 to 6)" value={regs} onChangeText={setRegs} keyboardType="number-pad" testID="ln-regs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ln-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ln-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Live intervals in order of their start. After this step: ${r.steps.slice(0, s.index + 1).map(({ v }) => `${v.name} ${placeAt(r, v.name, s.index) === 0 ? 'in memory' : `in R${placeAt(r, v.name, s.index)}`}`).join(', ')}.`}
            >
              <Intervals r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="R1" label="In a register" />
              <LegendItem color={c.danger} mark="M" label="Spilled to memory" />
              <LegendItem color={c.textFaint} mark=" " label="Not reached yet" />
              <LegendItem color={c.warning} mark="|" label="Current instruction" />
            </Row>
            <T variant="small" tone="muted" testID="ln-held">
              {`Registers now: ${st.held.map((x, i) => `R${i + 1} ${x ?? 'free'}`).join(', ')}.`}
            </T>
            <StepControls s={s} note={st.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable label="Registers after each step" header={['At', 'Var', 'Ends', ...st.held.map((_, i) => `R${i + 1}`), 'Spilled']} rows={r.steps.map((x) => [String(x.v.start), x.v.name, String(x.v.end), ...x.held.map((y) => y ?? '—'), x.spilled ?? '—'])} testID="ln-table" />
            <T variant="small" testID="ln-pressure">
              {`Register pressure: at instruction ${r.pressureAt}, ${r.pressure} variable${r.pressure === 1 ? ' is' : 's are'} live at once, so ${r.pressure} register${r.pressure === 1 ? '' : 's'} would hold everything.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'visit intervals by start point\n  free registers whose interval has ended\n  a register is free?  use it\n  else spill the interval that ends last'}
            </T>
            <T variant="small">{'Spilling the interval that ends last frees a register for the longest time, so the fewest variables are spilled. That is not always the cheapest choice: a variable used inside a loop is costly to keep in memory, and real compilers weigh that.'}</T>
            <T variant="small">{'Graph colouring usually gives better code but takes longer. Linear scan makes one pass, so just-in-time compilers, which compile while the program runs, prefer it.'}</T>
            <T variant="caption" tone="faint">
              {'The method of Poletto and Sarkar (1999), with one interval for each variable and no holes. A register can be reused only after the last instruction of its interval. A spilled variable stays in memory for its whole life; real allocators can split an interval, and need a spare register to load spilled values.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="linscan" />
      </Stack>
    </Screen>
  );
}
