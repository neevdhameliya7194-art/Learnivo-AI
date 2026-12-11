import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseLU, showLU, solveLU, type LUMethod, type LUResult, type LUStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; a: string; b: string; method: LUMethod };
const EXAMPLES: Ex[] = [
  { label: '3×3 system', a: '2 1 1; 4 -6 0; -2 7 2', b: '5 -2 9', method: 'doolittle' },
  { label: 'Crout', a: '1 1 1; 4 3 -1; 3 5 3', b: '1 6 4', method: 'crout' },
  { label: '2×2, no b', a: '4 3; 6 3', b: '', method: 'doolittle' },
  { label: '4×4', a: '4 -2 1 3; 3 6 -4 2; 2 1 8 -5; 1 -3 2 9', b: '1 2 3 4', method: 'doolittle' },
];

/** L and U side by side: entries not yet worked out are dots, the current one is highlighted and the entries it used are tinted. */
function Factors({ r, step, at, width }: { r: LUResult; step: LUStep; at: number; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  const gap = 22;
  const cell = Math.min(58, Math.floor((width - gap - 4) / (2 * n)));
  const font = cell >= 46 ? 12 : cell >= 36 ? 10 : 9;
  const top = 20;
  const known = new Set(r.steps.slice(0, at + 1).map((s) => `${s.which}${s.i},${s.j}`));
  const k = Math.min(step.i, step.j);
  const used = (which: 'L' | 'U', i: number, j: number) => (which === 'L' ? i === step.i && j < k : j === step.j && i < k);
  const grid = (which: 'L' | 'U', m: number[][], x0: number) => (
    <G>
      <SvgText x={x0 + (cell * n) / 2} y={13} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {which}
      </SvgText>
      {m.map((row, i) =>
        row.map((v, j) => {
          const fixed = which === 'L' ? j > i || (i === j && r.input.method === 'doolittle') : j < i || (i === j && r.input.method === 'crout');
          const current = step.which === which && step.i === i && step.j === j;
          const shown = fixed || known.has(`${which}${i},${j}`);
          const tint = current ? c.accent : used(which, i, j) ? c.secondary : null;
          return (
            <G key={`${i}-${j}`}>
              <Rect x={x0 + j * cell} y={top + i * cell} width={cell - 2} height={cell - 2} rx={4} fill={tint ?? c.cardAlt} fillOpacity={tint ? 0.3 : 1} stroke={current ? c.accent : c.border} strokeWidth={current ? 2 : 1} />
              <SvgText x={x0 + j * cell + (cell - 2) / 2} y={top + i * cell + cell / 2 + 3} fontSize={font} fontWeight={current ? 'bold' : 'normal'} textAnchor="middle" fill={fixed ? c.textMuted : c.text}>
                {shown ? showLU(v) : '·'}
              </SvgText>
            </G>
          );
        }),
      )}
    </G>
  );
  return (
    <Svg width={width} height={top + n * cell + 4}>
      {grid('L', r.L, 2)}
      <SvgText x={2 + n * cell + gap / 2} y={top + (n * cell) / 2 + 4} fontSize={14} textAnchor="middle" fill={c.text}>
        ×
      </SvgText>
      {grid('U', r.U, 2 + n * cell + gap)}
    </Svg>
  );
}

export default function LULab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseLU(v.a, v.b, v.method);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LUResult>(() => solveLU(parseLU(e0.a, e0.b, e0.method).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLU(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const fmt = (m: number[][]) => m.map((row, i) => [String(i + 1), ...row.map(showLU)]);
  const head = ['', ...Array.from({ length: r.n }, (_, j) => String(j + 1))];

  return (
    <Screen title="LU decomposition" subtitle="Factorise A = LU by Doolittle or Crout, entry by entry, then solve Ax = b by forward and back substitution." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`lu-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Doolittle (1s on L)" selected={v.method === 'doolittle'} onPress={() => setV((o) => ({ ...o, method: 'doolittle' }))} testID="lu-doolittle" />
              <Chip label="Crout (1s on U)" selected={v.method === 'crout'} onPress={() => setV((o) => ({ ...o, method: 'crout' }))} testID="lu-crout" />
            </Row>
            <Input label="Matrix A: rows separated by ; (2×2 to 4×4)" value={v.a} onChangeText={(a) => setV((o) => ({ ...o, a }))} autoCorrect={false} testID="lu-a" />
            <Input label="b (optional, one number per row)" value={v.b} onChangeText={(b) => setV((o) => ({ ...o, b }))} autoCorrect={false} testID="lu-b" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lu-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lu-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="lu-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Entry by entry</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`L and U after step ${s.index + 1}: ${step.text}`}
            >
              <Factors r={r} step={step} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Worked out now" />
              <LegendItem color={c.secondary} mark="■" label="Products it uses" />
              <LegendItem color={c.textMuted} mark="1" label="Fixed 0s and 1s" />
            </Row>
            <StepControls s={s} note={step.text} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">L and U</T>
            <MonoTable label="L" header={head} rows={fmt(r.L)} testID="lu-l" />
            <MonoTable label="U" header={head} rows={fmt(r.U)} testID="lu-u" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Doolittle: row k of U, then column k of L. uₖⱼ = aₖⱼ − Σ lₖₛuₛⱼ and lᵢₖ = (aᵢₖ − Σ lᵢₛuₛₖ) ÷ uₖₖ. Crout swaps the roles: column k of L, then row k of U divided by lₖₖ.'}</T>
            <T variant="small">{'det A = product of the diagonal that is not all 1s. One factorisation solves Ax = b for many b: Ly = b from the top, then Ux = y from the bottom.'}</T>
            <T variant="caption" tone="faint">
              {'No row swaps (no partial pivoting), so a zero pivot stops the method even when A is invertible; real software uses PA = LU. Values are decimals with four significant figures, and sizes are 2×2 to 4×4.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lu" />
      </Stack>
    </Screen>
  );
}
