import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { VERYBUSY_EXAMPLES, parseVeryBusy, solveVeryBusy, veryBusySet, type VeryBusyResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** A row per line, a column per expression: filled when the expression is very busy at the start of the line. */
function BusyChart({ r, pass, width }: { r: VeryBusyResult; pass: number; width: number }) {
  const { c } = useTheme();
  const p = r.passes[pass];
  const exprs = r.exprs;
  const left = 34;
  const top = 22;
  const w = Math.max(220, Math.min(width, 520));
  const cw = Math.min(44, (w - left - 6) / Math.max(1, exprs.length));
  const rh = 24;
  const stmts = r.input.stmts;
  const inAt = (i: number) => (p ? p.in[i]! : []);
  return (
    <Svg width={left + Math.max(1, exprs.length) * cw + 6} height={top + stmts.length * rh + 4}>
      <G>
        {exprs.map((e, j) => (
          <SvgText key={e.id} x={left + j * cw + cw / 2} y={14} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
            {e.id}
          </SvgText>
        ))}
        {stmts.map((s, i) => {
          const y = top + i * rh;
          const changed = !!p && p.changed.includes(s.line);
          const dead = r.endless.includes(s.line);
          return (
            <G key={s.line}>
              <SvgText x={4} y={y + 16} fontSize={11} fontWeight={changed ? 'bold' : 'normal'} fill={c.text}>
                {dead ? `${s.line}∞` : String(s.line)}
              </SvgText>
              {exprs.map((e, j) => {
                const busy = inAt(i).includes(e.id);
                const hoisted = r.hoist.some((h) => h.line === s.line && h.id === e.id);
                const mark = hoisted ? 'H' : r.use[i]!.includes(e.id) ? 'U' : r.kill[i]!.includes(e.id) ? 'K' : '';
                return (
                  <G key={e.id}>
                    <Rect
                      x={left + j * cw + 1}
                      y={y + 1}
                      width={cw - 2}
                      height={rh - 2}
                      rx={3}
                      fill={busy ? c.accent : c.card}
                      fillOpacity={busy ? 0.25 : 1}
                      stroke={hoisted ? c.secondary : c.border}
                      strokeWidth={hoisted ? 2 : 1}
                    />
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
  const p = parseVeryBusy(code);
  return p.values ? { r: solveVeryBusy(p.values) } : { error: p.error };
};
const first = VERYBUSY_EXAMPLES[0].code;

export default function VeryBusyLab() {
  const { c } = useTheme();
  const [code, setCode] = useState<string>(first);
  const [width, setWidth] = useState(320);
  const now = solve(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VeryBusyResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const p = r.passes[s.index]!;

  return (
    <Screen title="Very busy expressions" subtitle="Which expressions will every path ahead compute before either operand changes? Backward data flow with intersection, solved pass by pass." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {VERYBUSY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={code === e.code} onPress={() => setCode(e.code)} testID={`vb-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Three-address code, one statement per line. Jumps: goto 3, if i < n goto 2, return w"
              value={code}
              onChangeText={setCode}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 150 }}
              testID="vb-code"
            />
            {now.error ? (
              <T variant="small" tone="danger" testID="vb-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 16 statements: x = y op z (op is + − * / %), x = y, x = −y, goto N, if x < y goto N (or if x goto N) and return x. Lines are numbered from 1; each different right side y op z is an expression e1, e2, … in order of first appearance.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="vb-exprs">
              {r.exprs.length ? r.exprs.map((e) => `${e.id}: ${e.text}`).join(', ') : 'No line computes y op z, so there are no expressions.'}
            </T>
            <T variant="smallStrong" testID="vb-pass">
              {`Expressions very busy at the start of each line (IN) after pass ${p.pass}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Expressions very busy at the start of each line after pass ${p.pass}: ${r.input.stmts.map((x, i) => `line ${x.line} ${veryBusySet(p.in[i]!)}`).join('; ')}.`}
            >
              <BusyChart r={r} pass={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Very busy at the start of the line" />
              <LegendItem color={c.text} mark="U" label="Used (computed) here; K = killed here" />
              <LegendItem color={c.secondary} mark="H" label="Very busy after this branch: can be hoisted" />
              <LegendItem color={c.secondary} mark="|" label="Changed in this pass" />
            </Row>
            <StepControls s={s} note={`Pass ${p.pass}: ${p.changed.length ? `IN or OUT changed on line${p.changed.length === 1 ? '' : 's'} ${p.changed.join(', ')}.` : 'nothing changed, so the sets are final.'}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Final sets</T>
            <MonoTable
              label="Each line with its successors, use, kill, IN and OUT sets"
              header={['Line', 'Statement', 'Next', 'use', 'kill', 'IN', 'OUT']}
              rows={r.input.stmts.map((x, i) => [String(x.line), x.text, x.succ.join(' ') || 'end', r.use[i]!.join(' ') || '—', r.kill[i]!.join(' ') || '—', r.in[i]!.join(' ') || '—', r.out[i]!.join(' ') || '—'])}
              testID="vb-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Code hoisting</T>
            {r.hoist.length ? (
              r.hoist.map((x, i) => (
                <T key={`${x.line}-${x.id}`} variant="small" testID={`vb-hoist-${i}`}>
                  {`Line ${x.line}: ${x.text} (${x.id}) is very busy after this branch. Compute it once into a temporary just before line ${x.line} and use the temporary on both sides.`}
                </T>
              ))
            ) : (
              <T variant="small" testID="vb-hoist-none">
                No expression is computed on every way out of a branch before its operands change.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'OUT[n] = ∅ where the program ends; otherwise the intersection of IN[s] over the successors s.\nIN[n] = use[n] ∪ (OUT[n] − kill[n]).'}</T>
            <T variant="small">{'It is a backward must problem: information flows against the arrows, and an expression counts only if every path ahead computes it. So the meet is intersection and every set starts as the full set U and shrinks.'}</T>
            <T variant="small">{'use is the expression the line computes. The right side is read before the assignment, so i = i + 1 uses i + 1 and then kills it for the lines above. kill is every expression that uses the variable the line assigns.'}</T>
            <T variant="small">{'Hoisting a very busy expression above a branch makes the program smaller, not faster: each path still computes it once. Compare the four classic analyses: reaching definitions (forward, any path), available expressions (forward, all paths), live variables (backward, any path), very busy expressions (backward, all paths).'}</T>
            <T variant="caption" tone="faint">
              {'Each statement is its own node (textbooks often use basic blocks; the sets at block boundaries are the same). Expressions are matched as written, so a + b and b + a count as different. A line that can never reach the end is marked ∞: with no path to the end, the rule holds emptily and every expression counts as very busy there, so nothing is offered for hoisting. Whether an expression could trap (divide by zero) when moved is not checked. Arrays, pointers and calls are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="verybusy" />
      </Stack>
    </Screen>
  );
}
