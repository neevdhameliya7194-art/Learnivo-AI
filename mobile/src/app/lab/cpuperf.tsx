import { useState } from 'react';
import { parseMachine, parseMix, showPerf, showSeconds, solvePerf, type PerfResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Four classes, 2 GHz', mix: 'ALU 50 1\nLoad 20 2\nStore 10 2\nBranch 20 3', ghz: '2', millions: '1000' },
  { label: 'Slow floating point', mix: 'Floating point 25 4\nOther 75 1.33', ghz: '3', millions: '500' },
  { label: 'One class', mix: 'All 100 2.5', ghz: '4', millions: '2000' },
] as const;

interface Shown {
  key: string;
  r: PerfResult;
}
const solve = (mix: string, ghz: string, millions: string): { shown?: Shown; error?: string } => {
  const m = parseMix(mix);
  if (!m.classes) return { error: m.error };
  const p = parseMachine(ghz, millions);
  if (p.ghz === undefined || p.millions === undefined) return { error: p.error };
  return { shown: { key: `${m.classes.map((c) => `${c.name}:${c.percent}:${c.cpi}`).join('|')}|${p.ghz}|${p.millions}`, r: solvePerf({ classes: m.classes, ghz: p.ghz, millions: p.millions }) } };
};

export default function CpuPerfLab() {
  const [mix, setMix] = useState<string>(EXAMPLES[0].mix);
  const [ghz, setGhz] = useState<string>(EXAMPLES[0].ghz);
  const [millions, setMillions] = useState<string>(EXAMPLES[0].millions);
  const now = solve(mix, ghz, millions);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].mix, EXAMPLES[0].ghz, EXAMPLES[0].millions).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;

  return (
    <Screen title="CPU performance" subtitle="Average CPI from an instruction mix, then CPU time and the MIPS rating from the clock rate." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mix === e.mix && ghz === e.ghz && millions === e.millions}
                  onPress={() => {
                    setMix(e.mix);
                    setGhz(e.ghz);
                    setMillions(e.millions);
                  }}
                  testID={`perf-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Instruction mix: name, share in percent, CPI" value={mix} onChangeText={setMix} multiline numberOfLines={4} autoCorrect={false} autoCapitalize="none" testID="perf-mix" />
            <Input label="Clock rate (GHz)" value={ghz} onChangeText={setGhz} keyboardType="decimal-pad" testID="perf-ghz" />
            <Input label="Instructions executed (millions)" value={millions} onChangeText={setMillions} keyboardType="decimal-pad" testID="perf-count" />
            {now.error ? (
              <T variant="small" tone="danger" testID="perf-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'One class per line, up to 8. The shares must add up to 100%.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="perf-answer" accessibilityLiveRegion="polite">
              CPI {showPerf(r.cpi)}, CPU time {showSeconds(r.time)}
            </T>
            <T variant="small" testID="perf-cpi">
              {r.cpiLine}
            </T>
            <T variant="small" testID="perf-cycle">
              {r.cycleLine}
            </T>
            <T variant="small" testID="perf-time">
              {r.timeLine}
            </T>
            <T variant="small" testID="perf-mips">
              {r.mipsLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the time goes</T>
            <MonoTable
              header={['Class', 'Share', 'CPI', 'Cycles', 'Time']}
              rows={r.shares.map((s) => [s.name, `${showPerf(s.percent)}%`, showPerf(s.cpi), showPerf(s.cycles), `${showPerf(s.share)}%`])}
              label="Each instruction class with its share of the instructions, its CPI, the cycles it adds to an average instruction and its share of the CPU time"
              testID="perf-table"
            />
            <T variant="small" testID="perf-biggest">
              {r.biggestLine}
            </T>
            <T variant="caption" tone="muted">
              {'Cycles = share × CPI, the part of the average CPI that comes from this class. Time = cycles ÷ average CPI.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'CPU time = instruction count × CPI × clock cycle time = instruction count × CPI ÷ clock rate.'}</T>
            <T variant="small">{'A faster clock helps only if CPI and the instruction count do not rise with it. A change that lowers one usually raises another.'}</T>
            <T variant="caption" tone="faint">
              {'MIPS compares machines fairly only when they run the same instruction set and the same program: a machine can have a higher MIPS rating and still take longer. Cache misses and input/output time are not part of this equation.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cpuperf" />
      </Stack>
    </Screen>
  );
}
