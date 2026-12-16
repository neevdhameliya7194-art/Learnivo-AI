import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseFdEquiv, solveFdEquiv, type FdEquivResult, type FdEquivRow } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Equivalent', attrs: 'A C D E H', f: 'A -> C\nAC -> D\nE -> AD\nE -> H', g: 'A -> CD\nE -> AH' },
  { label: 'One-way cover', attrs: 'A B C', f: 'A -> B\nB -> C', g: 'A -> B\nA -> C' },
  { label: 'Neither', attrs: 'A B C D', f: 'A -> B\nB -> C\nC -> D', g: 'A -> BC\nD -> A' },
  { label: 'Employee', attrs: 'R(id, name, dept, head)', f: 'id -> name, dept\ndept -> head', g: 'id -> name, dept, head\ndept -> head' },
];

function ClosurePicture({ row, attrs, width }: { row: FdEquivRow; attrs: string[]; width: number }) {
  const { c } = useTheme();
  const have = new Set(row.closure);
  const cellW = Math.max(34, Math.min(70, (width - 4) / attrs.length));
  const h = 46;
  return (
    <Svg width={width} height={h + 26}>
      {attrs.map((a, j) => {
        const inPlus = have.has(a);
        const isL = row.lhs.includes(a);
        const isR = row.rhs.includes(a);
        const stroke = isR ? (inPlus ? c.accent : c.danger) : isL ? c.secondary : c.border;
        return (
          <G key={a}>
            <Rect x={2 + j * cellW + 2} y={2} width={cellW - 4} height={h - 4} rx={6} fill={inPlus ? c.accent : c.card} fillOpacity={inPlus ? 0.25 : 1} stroke={stroke} strokeWidth={isR || isL ? 3 : 1} strokeDasharray={isR && !inPlus ? '5,3' : undefined} />
            <SvgText x={2 + j * cellW + cellW / 2} y={h / 2 + 5} fontSize={13} fill={c.text} textAnchor="middle" fontWeight="bold">
              {a.length > 6 ? `${a.slice(0, 5)}…` : a}
            </SvgText>
            <SvgText x={2 + j * cellW + cellW / 2} y={h + 16} fontSize={12} fill={c.text} textAnchor="middle">
              {isL ? 'left' : isR ? (inPlus ? 'right ✓' : 'right ✗') : ''}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function FdEquivLab() {
  const { c } = useTheme();
  const [attrs, setAttrs] = useState(EXAMPLES[0]!.attrs);
  const [f, setF] = useState(EXAMPLES[0]!.f);
  const [g, setG] = useState(EXAMPLES[0]!.g);
  const [width, setWidth] = useState(300);
  const parsed = parseFdEquiv(attrs, f, g);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FdEquivResult>(() => solveFdEquiv(parseFdEquiv(EXAMPLES[0]!.attrs, EXAMPLES[0]!.f, EXAMPLES[0]!.g).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFdEquiv(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const names = r.input.attrs;

  return (
    <Screen title="Equivalent FD sets" subtitle="Does F cover G, and G cover F? Test every dependency with the closure of its left side under the other set." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={attrs === e.attrs && f === e.f && g === e.g}
                  onPress={() => {
                    setAttrs(e.attrs);
                    setF(e.f);
                    setG(e.g);
                  }}
                  testID={`fe-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Attributes, such as A B C D or R(id, name, dept)" value={attrs} onChangeText={setAttrs} autoCorrect={false} testID="fe-attrs" />
            <Input label="Set F: one dependency per line, such as AB -> C" value={f} onChangeText={setF} autoCorrect={false} autoCapitalize="none" multiline testID="fe-f" />
            <Input label="Set G: one dependency per line" value={g} onChangeText={setG} autoCorrect={false} autoCapitalize="none" multiline testID="fe-g" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fe-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fe-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="fe-covers">
              {`F covers G: ${r.fCoversG ? 'yes' : 'no'}. G covers F: ${r.gCoversF ? 'yes' : 'no'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One dependency at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${row.fd} from ${row.from}: closure of the left side under ${row.under} is ${row.closure.join(', ')}; ${row.implied ? 'implied' : `missing ${row.missing.join(', ')}`}.`}
            >
              <ClosurePicture row={row} attrs={names} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▢" label="in the closure" />
              <LegendItem color={c.secondary} mark="▢" label="left side" />
              <LegendItem color={c.danger} mark="✗" label="right side not reached" />
            </Row>
            <T variant="small" tone="muted" testID="fe-steps">
              {row.steps.join(' ')}
            </T>
            <StepControls s={s} note={`${s.index + 1}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every test</T>
            <MonoTable
              label="Each dependency, the closure of its left side under the other set, and the verdict"
              header={['From', 'Dependency', 'Closure', 'Implied?']}
              rows={r.rows.map((x) => [x.from, x.fd, x.closure.every((a) => a.length === 1) ? x.closure.join('') : x.closure.join(', '), x.implied ? 'yes' : 'no'])}
              testID="fe-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'F covers G when every X → Y in G follows from F: compute X⁺ using only F and check that Y ⊆ X⁺. Do the same the other way round; F and G are equivalent (F⁺ = G⁺) when each covers the other.'}</T>
            <T variant="small">{'Equivalent sets can look very different: a minimal cover is just a smallest set equivalent to the original. Splitting X → YZ into X → Y and X → Z never changes F⁺.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 10 attributes and 12 dependencies in each set. Both sets must use the same attributes. The test is exact: closure decides implication by Armstrong’s axioms.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fdequiv" />
      </Stack>
    </Screen>
  );
}
