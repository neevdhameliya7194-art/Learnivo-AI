import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseLossless, solveLossless, tableauCell, type LosslessResult, type Tableau } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Common key', attrs: 'A B C', fds: 'A -> B', rels: 'AB; AC' },
  { label: 'Lossy split', attrs: 'A B C D', fds: 'AB -> C\nC -> D\nD -> A', rels: 'AB; BCD' },
  { label: 'Five relations', attrs: 'A B C D E', fds: 'A -> C\nB -> C\nC -> D\nDE -> C\nCE -> A', rels: 'AD; AB; BE; CDE; AE' },
  { label: 'Chain of projections', attrs: 'A B C D', fds: 'A -> B\nB -> C\nC -> D\nD -> A', rels: 'AB; BC; CD' },
  { label: 'Employee and dept', attrs: 'R(id, name, dept, head)', fds: 'id -> name, dept\ndept -> head', rels: 'R1(id, name, dept); R2(dept, head)' },
];

function TableauPicture({ table, attrs, full, width }: { table: Tableau; attrs: string[]; full?: number; width: number }) {
  const { c } = useTheme();
  const left = 34;
  const top = 22;
  const cellW = Math.max(30, Math.min(64, (width - left - 4) / attrs.length));
  const cellH = 28;
  return (
    <Svg width={width} height={top + table.length * cellH + 4}>
      {attrs.map((a, j) => (
        <SvgText key={a} x={left + j * cellW + cellW / 2} y={15} fontSize={12} fill={c.text} textAnchor="middle" fontWeight="bold">
          {a.length > 6 ? `${a.slice(0, 5)}…` : a}
        </SvgText>
      ))}
      {table.map((row, i) => (
        <G key={i}>
          <SvgText x={2} y={top + i * cellH + cellH / 2 + 4} fontSize={12} fill={c.text} fontWeight="bold">
            {`R${i + 1}`}
          </SvgText>
          {row.map((v, j) => (
            <G key={j}>
              <Rect x={left + j * cellW + 1} y={top + i * cellH + 1} width={cellW - 2} height={cellH - 2} rx={4} fill={v < 0 ? c.accent : c.secondary} fillOpacity={v < 0 ? 0.3 : 0.1} stroke={i === full ? c.accent : c.border} strokeWidth={i === full ? 2.5 : 1} />
              <SvgText x={left + j * cellW + cellW / 2} y={top + i * cellH + cellH / 2 + 4} fontSize={12} fill={c.text} textAnchor="middle" fontWeight={v < 0 ? 'bold' : 'normal'}>
                {tableauCell(v)}
              </SvgText>
            </G>
          ))}
        </G>
      ))}
    </Svg>
  );
}

export default function LosslessLab() {
  const { c } = useTheme();
  const [attrs, setAttrs] = useState(EXAMPLES[0]!.attrs);
  const [fds, setFds] = useState(EXAMPLES[0]!.fds);
  const [rels, setRels] = useState(EXAMPLES[0]!.rels);
  const [width, setWidth] = useState(300);
  const parsed = parseLossless(attrs, fds, rels);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LosslessResult>(() => solveLossless(parseLossless(EXAMPLES[0]!.attrs, EXAMPLES[0]!.fds, EXAMPLES[0]!.rels).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLossless(parsed.values));
  const r = last;
  const names = r.input.schema.attrs;
  const s = useStepper(r.steps.length + 1, JSON.stringify(r.input));
  const table = s.index === 0 ? r.start : r.steps[s.index - 1]!.table;
  const isLast = s.index === r.steps.length;
  const note =
    s.index === 0
      ? `Start: each row has a where its relation has the attribute, and b with its own row number elsewhere.${r.steps.length ? '' : ' No dependency changes anything.'}`
      : `${s.index}. ${r.steps[s.index - 1]!.note}`;
  const ending = isLast ? (r.lossless ? ` Row ${r.fullRow! + 1} is all a: lossless.` : ' Nothing else changes and no row is all a: lossy.') : '';
  const relName = (i: number) => `R${i + 1}(${r.input.rels[i]!.join(', ')})`;

  return (
    <Screen title="Lossless join test" subtitle="Is a decomposition lossless and does it keep every dependency? The tableau (chase) test step by step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={attrs === e.attrs && fds === e.fds && rels === e.rels}
                  onPress={() => {
                    setAttrs(e.attrs);
                    setFds(e.fds);
                    setRels(e.rels);
                  }}
                  testID={`lj-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Attributes of R, such as A B C D" value={attrs} onChangeText={setAttrs} autoCapitalize="none" autoCorrect={false} testID="lj-attrs" />
            <Input label="Functional dependencies, one per line (AB -> C)" value={fds} onChangeText={setFds} autoCapitalize="none" autoCorrect={false} multiline testID="lj-fds" />
            <Input label="Decomposition: relations separated by ; (AB; BC)" value={rels} onChangeText={setRels} autoCapitalize="none" autoCorrect={false} testID="lj-rels" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lj-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lj-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.binary ? (
              <T variant="small" testID="lj-binary">
                {`Two-relation rule: ${r.binary}`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The tableau, one change at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Tableau${s.index ? ` after step ${s.index}` : ' at the start'}: ${table.map((row, i) => `R${i + 1}: ${row.map(tableauCell).join(' ')}`).join('; ')}.`}
            >
              <TableauPicture table={table} attrs={names} full={isLast ? r.fullRow : undefined} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▢" label="a: the relation has this attribute" />
              <LegendItem color={c.secondary} mark="▢" label="bk: an unknown value, first in row k" />
            </Row>
            <StepControls s={s} note={note + ending} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Dependency preservation</T>
            {r.checks.map((x, i) => (
              <T key={i} variant="small" tone={x.preserved ? undefined : 'danger'} testID="lj-check">
                {`${x.preserved ? '✓' : '✗'} ${x.note}`}
              </T>
            ))}
            <MonoTable label="Relations of the decomposition" header={['Relation', 'Dependencies inside it']} rows={r.input.rels.map((_, i) => [relName(i), r.checks.filter((x) => x.inside === i).map((x) => x.fd).join(', ') || '—'])} testID="lj-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Lossless join: joining the relations back gives exactly R, with no extra (spurious) rows. For two relations it is lossless when R1 ∩ R2 → R1 or R1 ∩ R2 → R2, that is, the common attributes are a key of one side.'}</T>
            <T variant="small">{'Tableau test: a row per relation, a where it has the attribute. Rows that agree on X are made equal on Y for every X → Y. Some row all a means lossless.'}</T>
            <T variant="small">{'Dependency preserving: every dependency can be checked inside the relations without joining them. BCNF decomposition is always lossless but may lose dependencies; 3NF synthesis keeps both.'}</T>
            <T variant="caption" tone="faint">
              {'Only functional dependencies are used (no multivalued ones). The relations together must contain every attribute of R. Up to 10 attributes, 20 dependencies and 6 relations.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lossless" />
      </Stack>
    </Screen>
  );
}
