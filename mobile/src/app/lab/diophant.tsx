import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { DIOPHANT_EXAMPLES, diophantNum, parseDiophant, solveDiophant, type DiophantResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const H = 250;
const PAD = { l: 14, r: 14, t: 16, b: 16 };

/** The line ax + by = c with a run of neighbouring whole-number solutions marked on it. */
function SolutionsChart({ r, width }: { r: DiophantResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 560));
  const pts = r.shown;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const padX = Math.max(1, (Math.max(...xs) - Math.min(...xs)) * 0.18);
  const padY = Math.max(1, (Math.max(...ys) - Math.min(...ys)) * 0.14);
  const x0 = Math.min(...xs) - padX;
  const x1 = Math.max(...xs) + padX;
  const y0 = Math.min(...ys) - padY;
  const y1 = Math.max(...ys) + padY;
  const sx = (x: number) => PAD.l + ((x - x0) / (x1 - x0)) * (w - PAD.l - PAD.r);
  const sy = (y: number) => H - PAD.b - ((y - y0) / (y1 - y0)) * (H - PAD.t - PAD.b);
  const first = pts[0]!;
  const last = pts.at(-1)!;
  // The part of the window where neither x nor y is negative.
  const qx = Math.max(x0, 0);
  const qy = Math.max(y0, 0);
  const rising = r.stepX * r.stepY > 0;
  return (
    <Svg width={w} height={H}>
      <G>
        {x1 > qx && y1 > qy ? <Rect x={sx(qx)} y={sy(y1)} width={sx(x1) - sx(qx)} height={sy(qy) - sy(y1)} fill={c.accent} fillOpacity={0.1} /> : null}
        {x0 < 0 && x1 > 0 ? <Line x1={sx(0)} y1={PAD.t - 8} x2={sx(0)} y2={H - PAD.b + 8} stroke={c.textFaint} strokeWidth={1} /> : null}
        {y0 < 0 && y1 > 0 ? <Line x1={PAD.l - 8} y1={sy(0)} x2={w - PAD.r + 8} y2={sy(0)} stroke={c.textFaint} strokeWidth={1} /> : null}
        <Line x1={sx(first.x)} y1={sy(first.y)} x2={sx(last.x)} y2={sy(last.y)} stroke={c.secondary} strokeWidth={2} />
        {pts.map((p) => {
          const ok = p.x >= 0 && p.y >= 0;
          const right = sx(p.x) > w * 0.62;
          return (
            <G key={p.t}>
              <Circle cx={sx(p.x)} cy={sy(p.y)} r={6} fill={ok ? c.accent : c.card} stroke={ok ? c.accent : c.text} strokeWidth={2} />
              <SvgText x={sx(p.x) + (right ? -10 : 10)} y={sy(p.y) + (rising === right ? -8 : 16)} fontSize={11} fontWeight={ok ? 'bold' : 'normal'} fill={c.text} textAnchor={right ? 'end' : 'start'}>
                {`(${diophantNum(p.x)}, ${diophantNum(p.y)})`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** No solution: the line slips between the whole-number points near the origin. */
function LatticeChart({ r, width }: { r: DiophantResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 420));
  const { a, b, c: k } = r.input;
  const n = a * a + b * b;
  const cx = Math.round((a * k) / n);
  const cy = Math.round((b * k) / n);
  const R = 2;
  // The nearest totals that can be made: multiples of the gcd on either side of c.
  const below = Math.floor(k / r.g) * r.g;
  const near = [below, below + r.g];
  const sx = (x: number) => PAD.l + ((x - (cx - R - 0.5)) / (2 * R + 1)) * (w - PAD.l - PAD.r);
  const sy = (y: number) => H - PAD.b - ((y - (cy - R - 0.5)) / (2 * R + 1)) * (H - PAD.t - PAD.b);
  // Clip the line to the window: walk along its direction (b, −a) from the point nearest the origin.
  const px = (a * k) / n;
  const py = (b * k) / n;
  const len = (R + 1.5) / Math.max(Math.abs(a), Math.abs(b));
  const through = (total: number) => ({ x: (a * total) / n, y: (b * total) / n });
  const grid: { x: number; y: number }[] = [];
  for (let x = cx - R; x <= cx + R; x++) for (let y = cy - R; y <= cy + R; y++) grid.push({ x, y });
  return (
    <Svg width={w} height={H}>
      <G>
        {grid.map((p) => (
          <Circle key={`${p.x},${p.y}`} cx={sx(p.x)} cy={sy(p.y)} r={p.x === 0 && p.y === 0 ? 6 : 4} fill={c.text} />
        ))}
        {near.map((total) => {
          const p = through(total);
          return <Line key={total} x1={sx(p.x - b * len)} y1={sy(p.y + a * len)} x2={sx(p.x + b * len)} y2={sy(p.y - a * len)} stroke={c.textFaint} strokeWidth={1.5} strokeDasharray="5 4" />;
        })}
        <Line x1={sx(px - b * len)} y1={sy(py + a * len)} x2={sx(px + b * len)} y2={sy(py - a * len)} stroke={c.secondary} strokeWidth={2} />
      </G>
    </Svg>
  );
}

const solve = (a: string, b: string, c: string) => {
  const p = parseDiophant(a, b, c);
  return p.values ? { r: solveDiophant(p.values) } : { error: p.error };
};
const FIRST = DIOPHANT_EXAMPLES[0];

export default function DiophantLab() {
  const { c } = useTheme();
  const [a, setA] = useState<string>(FIRST.a);
  const [b, setB] = useState<string>(FIRST.b);
  const [k, setK] = useState<string>(FIRST.c);
  const [width, setWidth] = useState(320);
  const now = solve(a, b, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DiophantResult>(() => solve(FIRST.a, FIRST.b, FIRST.c).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const A = Math.abs(r.input.a);
  const B = Math.abs(r.input.b);
  const many = r.nonNegCount > r.nonNeg.length;

  return (
    <Screen title="Diophantine equations" subtitle="ax + by = c in whole numbers: when it can be solved, and every solution." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {DIOPHANT_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && k === e.c}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setK(e.c);
                  }}
                  testID={`de-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="a" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="de-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="b" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="de-b" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="c" value={k} onChangeText={setK} keyboardType="numbers-and-punctuation" testID="de-c" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="de-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'a and b are whole numbers from −10000 to 10000 (not 0); c is from −1000000 to 1000000. Type a minus sign for negatives.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="de-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                r.solvable
                  ? `The line ${r.equation} with the whole-number points ${r.shown.map((p) => `(${diophantNum(p.x)}, ${diophantNum(p.y)})`).join(', ')} marked on it.`
                  : `The line ${r.equation} drawn over the whole-number points near it. It passes between them and touches none; dashed lines show the nearest totals that can be made.`
              }
            >
              {r.solvable ? <SolutionsChart r={r} width={width} /> : <LatticeChart r={r} width={width} />}
            </View>
            {r.solvable ? (
              <Row wrap gap={space.sm}>
                <LegendItem color={c.accent} mark="●" label="Solution with x ≥ 0 and y ≥ 0" />
                <LegendItem color={c.text} mark="○" label="Solution with a negative value" />
                <LegendItem color={c.secondary} mark="—" label={r.equation} />
              </Row>
            ) : (
              <Row wrap gap={space.sm}>
                <LegendItem color={c.text} mark="·" label="Whole-number points (the large one is the origin)" />
                <LegendItem color={c.secondary} mark="—" label={`${r.equation}: touches none of them`} />
                <LegendItem color={c.textFaint} mark="┄" label={`Totals ${diophantNum(Math.floor(r.input.c / r.g) * r.g)} and ${diophantNum(Math.floor(r.input.c / r.g) * r.g + r.g)}: the nearest that can be made`} />
              </Row>
            )}
            {r.solvable ? (
              <T variant="small" tone="muted" testID="de-step">
                {`Each step of t moves x by ${diophantNum(r.stepX)} (b ÷ gcd) and y by ${diophantNum(r.stepY)} (−a ÷ gcd), so a·x + b·y does not change.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Extended Euclidean table</T>
            <T variant="small" tone="muted">
              {`Every row keeps r = ${A}·s + ${B}·t. Each new row is the row two above minus q times the row above. The last row before r = 0 gives the gcd.`}
            </T>
            <MonoTable label="Extended Euclidean table with quotient, remainder, s and t" header={['q', 'r', 's', 't']} rows={r.rows.map((x) => [x.q === null ? '' : String(x.q), String(x.r), diophantNum(x.s), diophantNum(x.t)])} testID="de-euclid" />
            <T variant="small" testID="de-bezout">
              {`${A} × ${r.rows.at(-2)!.s < 0 ? `(${diophantNum(r.rows.at(-2)!.s)})` : r.rows.at(-2)!.s} + ${B} × ${r.rows.at(-2)!.t < 0 ? `(${diophantNum(r.rows.at(-2)!.t)})` : r.rows.at(-2)!.t} = ${r.g}${r.solvable ? `. Multiply by ${diophantNum(r.input.c)} ÷ ${r.g} = ${diophantNum(r.input.c / r.g)}${r.input.a < 0 || r.input.b < 0 ? ' and give s or t the sign of its coefficient' : ''} to get x = ${diophantNum(r.x0)}, y = ${diophantNum(r.y0)}.` : `, and ${diophantNum(r.input.c)} is not a multiple of ${r.g}.`}`}
            </T>
          </Stack>
        </Card>

        {r.solvable ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Solutions that are not negative</T>
              {r.nonNeg.length ? (
                <MonoTable label="Solutions with x and y not negative" header={['t', 'x', 'y']} rows={r.nonNeg.map((p) => [diophantNum(p.t), String(p.x), String(p.y)])} testID="de-table" />
              ) : (
                <T variant="small" testID="de-none">
                  {'x ≥ 0 and y ≥ 0 ask for values of t that do not exist: the two conditions leave no whole number between them.'}
                </T>
              )}
              {many ? (
                <T variant="small" tone="muted" testID="de-more">
                  {r.nonNegCount === Infinity ? `The first ${r.nonNeg.length} of infinitely many.` : `The first ${r.nonNeg.length} of ${r.nonNegCount}.`}
                </T>
              ) : null}
            </Stack>
          </Card>
        ) : null}

        {r.frobeniusNote ? (
          <Card>
            <Stack gap={space.xs}>
              <T variant="h3">Two pack sizes</T>
              <T variant="small" testID="de-frobenius">
                {r.frobeniusNote}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'ax + by = c has whole-number solutions exactly when gcd(a, b) divides c.'}</T>
            <T variant="small">{'From one solution (x₀, y₀), with g = gcd(a, b):\nx = x₀ + (b/g)·t,   y = y₀ − (a/g)·t   for every whole number t.'}</T>
            <T variant="small">{'To count the solutions with x ≥ 0 and y ≥ 0, turn both conditions into limits on t and count the whole numbers between them. With a and b of the same sign there are finitely many; with opposite signs, infinitely many.'}</T>
            <T variant="small">{'For two pack sizes a and b with no common factor, the largest total that cannot be made is ab − a − b, and (a − 1)(b − 1)/2 totals cannot be made.'}</T>
            <T variant="caption" tone="faint">
              {'Two unknowns only. The one solution shown is the one the Euclidean table gives; any other solution is an equally good starting point and gives the same set. The picture marks a few neighbouring solutions, not all of them, and its two axes use different scales.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="diophant" />
      </Stack>
    </Screen>
  );
}
