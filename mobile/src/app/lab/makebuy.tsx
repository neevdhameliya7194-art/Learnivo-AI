import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { MAKEBUY_EXAMPLES, fmtCost, parseMakeBuy, solveMakeBuy, type MakeBuyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { options: string; budget: string };

/** The tree from left to right: a square for our choice, circles for chance, costs at the ends. */
function Tree({ r, width }: { r: MakeBuyResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const f = fmtCost;
  const rowH = 30;
  const [root, n1, n2, end] = [10, 0.41 * w, 0.66 * w, w - 54];
  // Give every outcome a line, and every option at least enough room for its name and value.
  const heights = r.input.options.map((o) => Math.max(46, o.branches.reduce((s, b) => s + Math.max(1, b.sub.length), 0) * rowH + 12));
  const tops = heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0));
  const total = heights.reduce((a, b) => a + b, 0);
  const nodes = r.input.options.map((o, i) => {
    const lines = o.branches.reduce((s, b) => s + Math.max(1, b.sub.length), 0);
    const first = tops[i]! + (heights[i]! - lines * rowH) / 2 + rowH / 2 + 3;
    const kids = o.branches.map((b, k) => {
      const before = o.branches.slice(0, k).reduce((s, x) => s + Math.max(1, x.sub.length), 0);
      const ys = Array.from({ length: Math.max(1, b.sub.length) }, (_, q) => first + (before + q) * rowH);
      return { b, ys, y: (ys[0]! + ys[ys.length - 1]!) / 2 };
    });
    return { kids, y: (kids[0]!.y + kids[kids.length - 1]!.y) / 2 };
  });
  const mid = (nodes[0]!.y + nodes[nodes.length - 1]!.y) / 2;
  return (
    <Svg width={w} height={total + 6}>
      <G>
        <Line x1={root} x2={root} y1={nodes[0]!.y} y2={nodes[nodes.length - 1]!.y} stroke={c.textMuted} strokeWidth={1.6} />
        {nodes.map((n, i) => {
          const best = i === r.choice;
          const tone = best ? c.accent : c.textMuted;
          const row = r.rows[i]!;
          const inner = n.kids.filter((k) => k.b.cost === null);
          return (
            <G key={row.name}>
              <Line x1={root} x2={n1} y1={n.y} y2={n.y} stroke={tone} strokeWidth={best ? 3 : 1.6} />
              <SvgText x={root + 10} y={n.y - 7} fontSize={12} fontWeight="700" fill={c.text}>
                {row.name}
              </SvgText>
              <SvgText x={root + 10} y={n.y + 16} fontSize={12} fill={c.text}>
                {`= ${f(row.expected)}`}
              </SvgText>
              <Line x1={n1} x2={n1} y1={n.kids[0]!.y} y2={n.kids[n.kids.length - 1]!.y} stroke={c.textMuted} strokeWidth={1.4} />
              {n.kids.map((k, j) => (
                <G key={j}>
                  <Line x1={n1} x2={k.b.cost === null ? n2 : end} y1={k.y} y2={k.y} stroke={c.textMuted} strokeWidth={1.4} />
                  <SvgText x={n1 + 14} y={k.y - 5} fontSize={11} fill={c.text}>
                    {f(k.b.p)}
                  </SvgText>
                  {k.b.cost !== null ? (
                    <SvgText x={end + 5} y={k.y + 4} fontSize={12} fontWeight="700" fill={c.text}>
                      {f(k.b.cost)}
                    </SvgText>
                  ) : (
                    <G>
                      <Line x1={n2} x2={n2} y1={k.ys[0]!} y2={k.ys[k.ys.length - 1]!} stroke={c.textMuted} strokeWidth={1.4} />
                      <SvgText x={n1 + 14} y={k.y + 15} fontSize={11} fill={c.text}>
                        {`= ${f(row.inner[inner.indexOf(k)]!)}`}
                      </SvgText>
                      {k.b.sub.map((sub, q) => (
                        <G key={q}>
                          <Line x1={n2} x2={end} y1={k.ys[q]!} y2={k.ys[q]!} stroke={c.textMuted} strokeWidth={1.4} />
                          <SvgText x={n2 + 12} y={k.ys[q]! - 5} fontSize={11} fill={c.text}>
                            {f(sub.p)}
                          </SvgText>
                          <SvgText x={end + 5} y={k.ys[q]! + 4} fontSize={12} fontWeight="700" fill={c.text}>
                            {f(sub.cost!)}
                          </SvgText>
                        </G>
                      ))}
                      <Circle cx={n2} cy={k.y} r={6} fill={c.secondary} />
                    </G>
                  )}
                </G>
              ))}
              <Circle cx={n1} cy={n.y} r={7} fill={c.secondary} />
            </G>
          );
        })}
        <Rect x={root - 8} y={mid - 8} width={16} height={16} fill={c.warning} />
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ options: e.options, budget: e.budget });
const START = pickFields(MAKEBUY_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseMakeBuy(f.options, f.budget);
  return v.values ? { r: solveMakeBuy(v.values) } : { error: v.error };
};

export default function MakeBuyLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MakeBuyResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtCost;
  const [pickRow, safe, bud] = [r.rows[r.choice]!, r.rows[r.safest]!, r.rows[r.budgetChoice]!];

  return (
    <Screen title="Make or buy" subtitle="Build it, reuse it, buy it or hire someone: compare the choices with a decision tree." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MAKEBUY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`mb-example-${i}`} />
              ))}
            </Row>
            <Input label="One option on each line: name, then chance and cost pairs" value={f.options} onChangeText={(t) => setF({ ...f, options: t })} multiline autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 130 }} testID="mb-options" />
            <T variant="caption" tone="muted">
              {'Brackets hold a second round of chances: Reuse: 0.5 250, 0.5 (0.4 320, 0.6 480). Costs can be in any unit, such as thousands of rupees.'}
            </T>
            <Input label="Budget, in the same unit" value={f.budget} onChangeText={(t) => setF({ ...f, budget: t })} keyboardType="decimal-pad" testID="mb-budget" />
            {now.error ? (
              <T variant="small" tone="danger" testID="mb-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The tree</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Decision tree. Expected costs: ${r.rows.map((x) => `${x.name} ${fm(x.expected)}`).join(', ')}.`} style={{ alignItems: 'center' }}>
              <Tree r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="■" label="our choice" />
              <LegendItem color={c.secondary} mark="●" label="chance" />
              <LegendItem color={c.accent} mark="—" label="lowest expected cost" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Expected cost of each option</T>
            {r.rows.map((x, i) => (
              <T key={x.name} variant="small" testID={`mb-row-${i}`}>
                {`${x.name}: ${x.working}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Look at the risk too</T>
            <MonoTable label="Range of costs and chance to stay in budget" header={['', 'Mean', 'Best', 'Worst', `≤ ${fm(r.input.budget)}`]} rows={r.rows.map((x) => [x.name, fm(x.expected), fm(x.best), fm(x.worst), `${fm(x.within * 100)}%`])} testID="mb-table" />
            <T variant="small" testID="mb-risk">
              {r.safest === r.choice && r.budgetChoice === r.choice
                ? `${pickRow.name} also has the lowest worst case, ${fm(pickRow.worst)}, and no option has a better chance of staying within ${fm(r.input.budget)}.`
                : `${safe.name} has the lowest worst case, ${fm(safe.worst)}${r.safest === r.choice ? '' : `, against ${fm(pickRow.worst)} for ${pickRow.name}`}. The best chance of staying within ${fm(r.input.budget)} is ${fm(bud.within * 100)}%, with ${bud.name}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'expected cost = Σ chance × cost'}
            </T>
            <T variant="small">{'Work from the right-hand ends back to the square. At a circle, average with the chances. At the square, take the lowest.'}</T>
            <T variant="small">{'The expected cost is an average over many similar projects. You run the project once, so a small team may sensibly prefer an option with a milder worst case.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: costs only, one choice and at most two rounds of chance. Delivery time, quality, support, licences and dependence on a vendor also matter and are not in the tree. The answer is only as good as the chances you type.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="makebuy" />
      </Stack>
    </Screen>
  );
}
