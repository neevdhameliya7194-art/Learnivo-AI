import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parsePost, POST_CLASSES, solvePost, type PostClass, type PostResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = ['NAND', 'AND OR', 'XOR AND 1', 'XOR NOT', 'MAJ NOT', 'IMPLIES 0'];

/** One row for each gate, one column for each class. A column of ticks only is a trap. */
function Classes({ r, width, chosen }: { r: PostResult; width: number; chosen: PostClass }) {
  const { c } = useTheme();
  const left = 84;
  const w = Math.min(64, (width - left) / 5);
  const h = 32;
  const top = 26;
  const bottom = top + r.rows.length * h;
  return (
    <Svg width={width} height={bottom + 30}>
      {POST_CLASSES.map((k, j) => {
        const trap = r.traps.includes(k.id);
        const x = left + j * w;
        const color = trap ? c.danger : c.accent;
        return (
          <G key={k.id}>
            <SvgText x={x + w / 2} y={16} textAnchor="middle" fontSize={13} fontWeight="700" fill={c.text}>
              {k.short}
            </SvgText>
            {r.rows.map((row, i) => (
              <G key={row.gate.name}>
                <Rect x={x + 2} y={top + i * h + 2} width={w - 4} height={h - 4} rx={6} fill={row.in[k.id] ? c.textMuted : c.accent} fillOpacity={row.in[k.id] ? 0.1 : 0.24} stroke={row.in[k.id] ? c.textMuted : c.accent} strokeWidth={1} />
                <SvgText x={x + w / 2} y={top + i * h + 21} textAnchor="middle" fontSize={14} fontWeight="700" fill={c.text}>
                  {row.in[k.id] ? '✓' : '✗'}
                </SvgText>
              </G>
            ))}
            <Rect x={x + 0.5} y={top - 1} width={w - 1} height={bottom - top + 2} rx={8} fill="none" stroke={color} strokeWidth={k.id === chosen ? 3 : trap ? 1.5 : 0} />
            <SvgText x={x + w / 2} y={bottom + 19} textAnchor="middle" fontSize={11} fontWeight="700" fill={c.text}>
              {trap ? 'trapped' : 'escapes'}
            </SvgText>
          </G>
        );
      })}
      {r.rows.map((row, i) => (
        <SvgText key={row.gate.name} x={left - 8} y={top + i * h + 21} textAnchor="end" fontSize={row.gate.name.length > 8 ? 10 : 13} fontWeight="700" fill={c.text}>
          {row.gate.name}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function PostLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!);
  const [cls, setCls] = useState<PostClass>('zero');
  const [width, setWidth] = useState(320);
  const parsed = parsePost(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PostResult>(() => solvePost(parsePost(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.gates)) setLast(solvePost(parsed.values));
  const r = last;
  const k = POST_CLASSES.findIndex((x) => x.id === cls);

  return (
    <Screen title="Functional completeness" subtitle="Which gates are enough to build everything?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x} label={x} selected={x === text} onPress={() => setText(x)} testID={`pc-example-${i}`} />
              ))}
            </Row>
            <Input label="Your set of gates" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="pc-text" />
            <T variant="caption" tone="faint">
              NOT, AND, OR, NAND, NOR, XOR, XNOR, IMPLIES, INHIBIT (a and not b), MAJ, MUX, the constants 0 and 1, or your own truth table such as 0111.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              testID="pc-grid"
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.rows.map((row) => `${row.gate.name} is in ${POST_CLASSES.filter((x) => row.in[x.id]).map((x) => x.name).join(', ') || 'no class'}.`).join(' ')}
            >
              <Classes r={r} width={width} chosen={cls} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="✓" label="the gate is in the class" />
              <LegendItem color={c.accent} mark="✗" label="it is not: a way out" />
              <LegendItem color={c.danger} mark="▯" label="no way out of this class" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Why?</T>
            <Row wrap gap={space.xs}>
              {POST_CLASSES.map((x) => (
                <Chip key={x.id} label={`${x.short} ${x.name}`} selected={x.id === cls} onPress={() => setCls(x.id)} testID={`pc-class-${x.id}`} />
              ))}
            </Row>
            <T variant="smallStrong" testID="pc-line" accessibilityLiveRegion="polite">
              {r.lines[k]!}
            </T>
            {r.rows.map((row) => (
              <T key={row.gate.name} variant="small" testID="pc-why">
                {`${row.gate.name}: ${row.why[cls]}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Built from your gates</T>
            <MonoTable
              label="Smallest formulas for NOT, AND, OR and XOR from your set of gates"
              testID="pc-table"
              header={['function', 'gates']}
              rows={r.formulas.map((f) => [f.name, f.formula === null ? 'cannot' : String(f.gates)])}
            />
            {r.formulas.filter((f) => f.formula !== null).map((f) => (
              <T key={f.name} variant="small" testID="pc-formula">
                {`${f.name} = ${f.formula}`}
              </T>
            ))}
            <T variant="small" testID="pc-reach">
              {`Your set can build ${r.reach} of the 16 functions of x and y.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Post’s theorem: a set of gates is functionally complete exactly when it escapes from all five classes. One gate may do the job for several classes.</T>
            <T variant="small">Each class is a trap because joining functions of a class only gives functions of the same class. AND and OR never turn a falling output out of a rising input, however many you use.</T>
            <T variant="small">NAND and NOR escape from all five alone. That is why a whole chip can be made of one kind of gate.</T>
            <T variant="caption" tone="faint">
              The constants 0 and 1 count as gates and are not free: add them to the set if you may use them. The number of gates is for a formula, where a part that is used twice is counted twice; a circuit can share it.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="postclass" />
      </Stack>
    </Screen>
  );
}
