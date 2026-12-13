import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseLiveness, solveLiveness, type LivenessResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'While loop sum', code: 'i = 1\ns = 0\nif i > n goto 7\ns = s + i\ni = i + 1\ngoto 3\nreturn s', exit: '' },
  { label: 'Dead temporary', code: 't1 = a + b\nt2 = t1 * c\nt3 = a - b\nx = t2 + t1\nreturn x', exit: '' },
  { label: 'Do-while loop', code: 'a = 0\nb = a + 1\nc = c + b\na = b * 2\nif a < n goto 2\nreturn c', exit: '' },
  { label: 'Live at the end', code: 'x = a + b\ny = x * 2\nz = y + x', exit: 'z' },
];

/** Live-range chart: a row per line, a column per variable, a filled cell when the variable is live on entry. */
function LiveChart({ r, pass, width }: { r: LivenessResult; pass: number; width: number }) {
  const { c } = useTheme();
  const p = r.passes[pass]!;
  const vars = r.vars;
  const left = 34;
  const top = 22;
  const w = Math.max(220, Math.min(width, 520));
  const cw = Math.min(44, (w - left - 6) / Math.max(1, vars.length));
  const rh = 24;
  const stmts = r.input.stmts;
  return (
    <Svg width={left + vars.length * cw + 6} height={top + stmts.length * rh + 4} accessibilityLabel={`Variables live on entry after pass ${p.pass}: ${stmts.map((s, i) => `line ${s.line} {${p.in[i]!.join(', ')}}`).join('; ')}.`}>
      <G>
        {vars.map((v, j) => (
          <SvgText key={v} x={left + j * cw + cw / 2} y={14} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
            {v}
          </SvgText>
        ))}
        {stmts.map((s, i) => {
          const y = top + i * rh;
          const changed = p.changed.includes(s.line);
          return (
            <G key={s.line}>
              <SvgText x={4} y={y + 16} fontSize={11} fontWeight={changed ? 'bold' : 'normal'} fill={c.text}>
                {String(s.line)}
              </SvgText>
              {vars.map((v, j) => {
                const live = p.in[i]!.includes(v);
                const mark = s.def.includes(v) && s.use.includes(v) ? 'U D' : s.def.includes(v) ? 'D' : s.use.includes(v) ? 'U' : '';
                return (
                  <G key={v}>
                    <Rect x={left + j * cw + 1} y={y + 1} width={cw - 2} height={rh - 2} rx={3} fill={live ? c.accent : c.card} fillOpacity={live ? 0.25 : 1} stroke={c.border} strokeWidth={1} />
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

const solve = (code: string, exit: string) => {
  const p = parseLiveness(code, exit);
  return p.values ? { r: solveLiveness(p.values) } : { error: p.error };
};

export default function LivenessLab() {
  const { c } = useTheme();
  const [code, setCode] = useState(EXAMPLES[0]!.code);
  const [exit, setExit] = useState(EXAMPLES[0]!.exit);
  const [width, setWidth] = useState(320);
  const now = solve(code, exit);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LivenessResult>(() => solve(EXAMPLES[0]!.code, EXAMPLES[0]!.exit).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const p = r.passes[s.index]!;

  return (
    <Screen title="Live-variable analysis" subtitle="Which variables still matter at each line? Backward data flow, solved pass by pass." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={code === e.code && exit === e.exit}
                  onPress={() => {
                    setCode(e.code);
                    setExit(e.exit);
                  }}
                  testID={`lv-example-${i}`}
                />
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
              testID="lv-code"
            />
            <Input label="Variables live after the end (optional)" value={exit} onChangeText={setExit} autoCapitalize="none" autoCorrect={false} testID="lv-exit" />
            {now.error ? (
              <T variant="small" tone="danger" testID="lv-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 16 statements: x = y op z (op is + − * / %), x = y, x = −y, goto N, if x < y goto N (or if x goto N) and return x. Lines are numbered from 1.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" testID="lv-pass">
              {`Live on entry (IN) after pass ${p.pass}`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <LiveChart r={r} pass={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Live on entry to the line" />
              <LegendItem color={c.text} mark="U" label="Used here; D = defined here" />
              <LegendItem color={c.secondary} mark="|" label="Changed in this pass" />
            </Row>
            <StepControls s={s} note={`Pass ${p.pass}: ${p.changed.length ? `IN or OUT changed on line${p.changed.length === 1 ? '' : 's'} ${p.changed.join(', ')}.` : 'nothing changed, so the sets are final.'}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Final sets</T>
            <MonoTable
              label="Each line with its use, def, successors, OUT and IN sets"
              header={['Line', 'Statement', 'use', 'def', 'Next', 'OUT', 'IN']}
              rows={r.input.stmts.map((x, i) => [String(x.line), x.text, x.use.join(' ') || '—', x.def.join(' ') || '—', x.succ.join(' ') || 'end', r.out[i]!.join(' ') || '—', r.in[i]!.join(' ') || '—'])}
              testID="lv-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'OUT[n] = union of IN[s] over the successors s.\nIN[n] = use[n] ∪ (OUT[n] − def[n]).'}</T>
            <T variant="small">{'Information flows backwards, so visiting the lines from last to first settles the sets in few passes. A loop needs one extra pass to carry values round the back edge.'}</T>
            <T variant="small">{'An assignment whose variable is not in OUT is dead and can be removed. The most variables live at one point is the fewest registers that can hold them all without spilling.'}</T>
            <T variant="caption" tone="faint">
              {'Each statement is its own node, and every variable is a plain scalar: arrays, pointers and procedure calls, which make liveness harder, are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="liveness" />
      </Stack>
    </Screen>
  );
}
