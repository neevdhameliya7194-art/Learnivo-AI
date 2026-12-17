import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { AVAILEXPR_EXAMPLES, availExprSet, parseAvailExpr, solveAvailExpr, type AvailExprResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** A row per line, a column per expression: filled when the expression is available at the start of the line. */
function AvailChart({ r, pass, width }: { r: AvailExprResult; pass: number; width: number }) {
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
          const dead = r.unreachable.includes(s.line);
          return (
            <G key={s.line}>
              <SvgText x={4} y={y + 16} fontSize={11} fontWeight={changed ? 'bold' : 'normal'} fill={c.text}>
                {dead ? `${s.line}×` : String(s.line)}
              </SvgText>
              {exprs.map((e, j) => {
                const avail = inAt(i).includes(e.id);
                const redundant = r.computes[i] === e.id && avail && !dead;
                const mark = redundant ? 'R' : r.gen[i]!.includes(e.id) ? 'G' : r.kill[i]!.includes(e.id) ? 'K' : '';
                return (
                  <G key={e.id}>
                    <Rect
                      x={left + j * cw + 1}
                      y={y + 1}
                      width={cw - 2}
                      height={rh - 2}
                      rx={3}
                      fill={avail ? c.accent : c.card}
                      fillOpacity={avail ? 0.25 : 1}
                      stroke={redundant ? c.secondary : c.border}
                      strokeWidth={redundant ? 2 : 1}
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
  const p = parseAvailExpr(code);
  return p.values ? { r: solveAvailExpr(p.values) } : { error: p.error };
};
const first = AVAILEXPR_EXAMPLES[0].code;

export default function AvailExprLab() {
  const { c } = useTheme();
  const [code, setCode] = useState<string>(first);
  const [width, setWidth] = useState(320);
  const now = solve(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AvailExprResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const p = r.passes[s.index]!;

  return (
    <Screen title="Available expressions" subtitle="Which expressions has every path already computed, with neither operand changed since? Forward data flow with intersection, solved pass by pass." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {AVAILEXPR_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={code === e.code} onPress={() => setCode(e.code)} testID={`ae-example-${i}`} />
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
              testID="ae-code"
            />
            {now.error ? (
              <T variant="small" tone="danger" testID="ae-error" accessibilityLiveRegion="polite">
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
            <T variant="h3" testID="ae-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ae-exprs">
              {r.exprs.length ? r.exprs.map((e) => `${e.id}: ${e.text}`).join(', ') : 'No line computes y op z, so there are no expressions.'}
            </T>
            <T variant="smallStrong" testID="ae-pass">
              {`Expressions available at the start of each line (IN) after pass ${p.pass}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Expressions available at each line after pass ${p.pass}: ${r.input.stmts.map((x, i) => `line ${x.line} ${availExprSet(p.in[i]!)}`).join('; ')}.`}
            >
              <AvailChart r={r} pass={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Available at the start of the line" />
              <LegendItem color={c.text} mark="G" label="Generated here; K = killed here" />
              <LegendItem color={c.secondary} mark="R" label="Recomputed while available" />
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
              testID="ae-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Common subexpressions</T>
            {r.redundant.length ? (
              r.redundant.map((x, i) => (
                <T key={x.line} variant="small" testID={`ae-redundant-${i}`}>
                  {`Line ${x.line}: ${x.text} (${x.id}) is already available. Save it in a temporary where it is computed and reuse it here.`}
                </T>
              ))
            ) : (
              <T variant="small" testID="ae-redundant-none">
                No line recomputes an expression that every path has already computed.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'IN[1] = ∅; IN[n] = intersection of OUT[p] over the predecessors p.\nOUT[n] = gen[n] ∪ (IN[n] − kill[n]).'}</T>
            <T variant="small">{'It is a must problem: an expression is available only if every path computes it. So the meet is intersection, and every OUT starts as the full set U and shrinks. Starting at ∅ would wrongly lose expressions that a loop keeps.'}</T>
            <T variant="small">{'gen is the expression the line computes, unless the line then assigns one of its operands (i = i + 1 computes i + 1 and kills it at once). kill is every expression that uses the variable the line assigns.'}</T>
            <T variant="caption" tone="faint">
              {'Each statement is its own node (textbooks often use basic blocks; the sets at block boundaries are the same). Expressions are matched as written, so a + b and b + a count as different. Lines no path reaches are marked × and left out of the intersections. Arrays, pointers and calls are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="availexpr" />
      </Stack>
    </Screen>
  );
}
