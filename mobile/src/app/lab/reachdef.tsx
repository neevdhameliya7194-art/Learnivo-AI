import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { REACHDEF_EXAMPLES, parseReachDef, reachDefSet, solveReachDef, type ReachDefResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** A row per line, a column per definition: filled when the definition reaches the start of the line. */
function ReachChart({ r, pass, width }: { r: ReachDefResult; pass: number; width: number }) {
  const { c } = useTheme();
  const p = r.passes[pass];
  const defs = r.defs;
  const left = 34;
  const top = 22;
  const w = Math.max(220, Math.min(width, 520));
  const cw = Math.min(44, (w - left - 6) / Math.max(1, defs.length));
  const rh = 24;
  const stmts = r.input.stmts;
  const inAt = (i: number) => (p ? p.in[i]! : []);
  return (
    <Svg width={left + Math.max(1, defs.length) * cw + 6} height={top + stmts.length * rh + 4}>
      <G>
        {defs.map((d, j) => (
          <SvgText key={d.id} x={left + j * cw + cw / 2} y={14} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
            {d.id}
          </SvgText>
        ))}
        {stmts.map((s, i) => {
          const y = top + i * rh;
          const changed = !!p && p.changed.includes(s.line);
          return (
            <G key={s.line}>
              <SvgText x={4} y={y + 16} fontSize={11} fontWeight={changed ? 'bold' : 'normal'} fill={c.text}>
                {String(s.line)}
              </SvgText>
              {defs.map((d, j) => {
                const reaches = inAt(i).includes(d.id);
                const mark = r.gen[i]!.includes(d.id) ? 'G' : r.kill[i]!.includes(d.id) ? 'K' : '';
                return (
                  <G key={d.id}>
                    <Rect x={left + j * cw + 1} y={y + 1} width={cw - 2} height={rh - 2} rx={3} fill={reaches ? c.accent : c.card} fillOpacity={reaches ? 0.25 : 1} stroke={c.border} strokeWidth={1} />
                    {mark ? (
                      <SvgText x={left + j * cw + cw / 2} y={y + 16} fontSize={10} fontWeight="bold" fill={c.text} textAnchor="middle">
                        {mark}
                      </SvgText>
                    ) : null}
                  </G>
                );
              })}
              {changed ? <Line x1={left - 6} y1={y + 3} x2={left - 6} y2={y + rh - 3} stroke={c.secondary} strokeWidth={3} /> : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (code: string) => {
  const p = parseReachDef(code);
  return p.values ? { r: solveReachDef(p.values) } : { error: p.error };
};
const first = REACHDEF_EXAMPLES[0].code;

export default function ReachDefLab() {
  const { c } = useTheme();
  const [code, setCode] = useState<string>(first);
  const [width, setWidth] = useState(320);
  const now = solve(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ReachDefResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const p = r.passes[s.index]!;

  return (
    <Screen title="Reaching definitions" subtitle="Which assignments can still be the value of a variable at each line? Forward data flow with gen and kill, solved pass by pass." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {REACHDEF_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={code === e.code} onPress={() => setCode(e.code)} testID={`rd-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Three-address code, one statement per line. Jumps: goto 3, if i > n goto 7, return s"
              value={code}
              onChangeText={setCode}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 150 }}
              testID="rd-code"
            />
            {now.error ? (
              <T variant="small" tone="danger" testID="rd-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 16 statements: x = y op z (op is + − * / %), x = y, x = −y, goto N, if x < y goto N (or if x goto N) and return x. Lines are numbered from 1, and each assignment is a definition d1, d2, … in line order.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rd-defs">
              {r.defs.length ? r.defs.map((d) => `${d.id}: line ${d.line} (${d.variable})`).join(', ') : 'No assignments, so no definitions.'}
            </T>
            <T variant="smallStrong" testID="rd-pass">
              {`Definitions reaching each line (IN) after pass ${p.pass}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Definitions reaching each line after pass ${p.pass}: ${r.input.stmts.map((x, i) => `line ${x.line} ${reachDefSet(p.in[i]!)}`).join('; ')}.`}
            >
              <ReachChart r={r} pass={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Reaches the start of the line" />
              <LegendItem color={c.text} mark="G" label="Generated here; K = killed here" />
              <LegendItem color={c.secondary} mark="|" label="Changed in this pass" />
            </Row>
            <StepControls s={s} note={`Pass ${p.pass}: ${p.changed.length ? `IN or OUT changed on line${p.changed.length === 1 ? '' : 's'} ${p.changed.join(', ')}.` : 'nothing changed, so the sets are final.'}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Final sets</T>
            <MonoTable
              label="Each line with its predecessors, gen, kill, IN and OUT sets"
              header={['Line', 'Statement', 'Prev', 'gen', 'kill', 'IN', 'OUT']}
              rows={r.input.stmts.map((x, i) => [String(x.line), x.text, r.preds[i]!.join(' ') || 'start', r.gen[i]!.join(' ') || '—', r.kill[i]!.join(' ') || '—', r.in[i]!.join(' ') || '—', r.out[i]!.join(' ') || '—'])}
              testID="rd-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Use–def chains</T>
            {r.uses.map((u, i) => (
              <T key={i} variant={u.defs.length + (u.fromEntry ? 1 : 0) > 1 ? 'smallStrong' : 'small'} testID={`rd-use-${i}`}>
                {`${u.variable} at line ${u.line} ← ${[...u.defs, ...(u.fromEntry ? ['entry value'] : [])].join(', ')}${u.constant !== null ? ` (constant ${String(u.constant).replace('-', '−')})` : ''}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'IN[n] = union of OUT[p] over the predecessors p.\nOUT[n] = gen[n] ∪ (IN[n] − kill[n]).'}</T>
            <T variant="small">{'gen is the line’s own definition; kill is every other definition of the same variable anywhere in the program. Information flows forwards, so lines are visited first to last; a loop needs an extra pass to carry definitions round the back edge.'}</T>
            <T variant="small">{'Use–def chains link each use to the definitions that may supply its value. When exactly one definition reaches and it assigns a constant, the constant can be propagated. “Entry value” means a path from the start never assigns the variable: an input, or a bug if it should have been set.'}</T>
            <T variant="caption" tone="faint">
              {'Each statement is its own node (textbooks often use basic blocks; the sets at block boundaries are the same). Every variable is a plain scalar: arrays, pointers and procedure calls, which make definitions ambiguous, are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="reachdef" />
      </Stack>
    </Screen>
  );
}
