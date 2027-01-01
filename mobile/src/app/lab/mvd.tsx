import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseMvd, solveMvd, type MvdResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Course, teacher, book', attrs: 'Course, Teacher, Book', rows: 'DB, Smith, Korth; DB, Smith, Navathe; DB, Jones, Korth; DB, Jones, Navathe; OS, Galvin, Silberschatz; OS, Galvin, Tanenbaum', mvd: 'Course ->> Teacher' },
  { label: 'One row missing', attrs: 'Course, Teacher, Book', rows: 'DB, Smith, Korth; DB, Smith, Navathe; DB, Jones, Korth', mvd: 'Course ->> Teacher' },
  { label: 'Really an FD', attrs: 'Emp, Dept, Skill', rows: 'Ann, CS, Java; Ann, CS, SQL; Bob, EE, VLSI', mvd: 'Emp ->> Dept' },
  { label: 'Key on the left', attrs: 'Id, Name, City', rows: '1, Ann, Pune; 2, Bob, Pune; 3, Ann, Delhi', mvd: 'Id ->> Name' },
  { label: 'Two on the right', attrs: 'Student, Language, Sport, Level', rows: 'Asha, Hindi, Chess, Beginner; Asha, Hindi, Cricket, Advanced; Asha, Tamil, Chess, Beginner; Asha, Tamil, Cricket, Advanced', mvd: 'Student ->> Sport, Level' },
];

/** The table with rows shaded by X-group, the role of each column, and missing rows dashed. */
function TableView({ r, width }: { r: MvdResult; width: number }) {
  const { c } = useTheme();
  const { attrs, rows, x, y } = r.input;
  const tones = [c.accent, c.secondary, c.success, c.warning];
  const groupOf = new Map<number, number>();
  r.groups.forEach((g, gi) => g.rows.forEach((i) => groupOf.set(i, gi)));
  const cw = Math.max(78, Math.floor((width - 4) / attrs.length));
  const rh = 26;
  const head = 38;
  const all = [...rows.map((row, i) => ({ row, miss: false, g: groupOf.get(i)! })), ...r.groups.flatMap((g, gi) => g.missing.map((row) => ({ row, miss: true, g: gi })))];
  const w = cw * attrs.length + 4;
  const h = head + all.length * rh + 4;
  const role = (i: number) => (x.includes(i) ? 'X' : y.includes(i) ? 'Y' : 'Z');
  return (
    <ScrollView horizontal>
      <Svg width={w} height={h}>
        {attrs.map((a, i) => (
          <G key={`h-${i}`}>
            <SvgText x={2 + i * cw + cw / 2} y={15} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {a}
            </SvgText>
            <SvgText x={2 + i * cw + cw / 2} y={30} fontSize={10} textAnchor="middle" fill={c.text}>
              {role(i)}
            </SvgText>
          </G>
        ))}
        {all.map((e, k) => {
          const tone = tones[e.g % tones.length]!;
          const top = head + k * rh;
          return (
            <G key={`r-${k}`}>
              <Rect x={2} y={top + 1} width={w - 4} height={rh - 2} rx={4} fill={e.miss ? c.danger : tone} fillOpacity={e.miss ? 0.08 : 0.16} stroke={e.miss ? c.danger : 'none'} strokeWidth={1.5} strokeDasharray={e.miss ? '5 3' : undefined} />
              {e.row.map((v, i) => (
                <SvgText key={`v-${i}`} x={2 + i * cw + cw / 2} y={top + 17} fontSize={12} fontWeight={x.includes(i) ? 'bold' : 'normal'} fontStyle={e.miss ? 'italic' : 'normal'} textAnchor="middle" fill={c.text}>
                  {v}
                </SvgText>
              ))}
            </G>
          );
        })}
      </Svg>
    </ScrollView>
  );
}

export default function MvdLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [attrs, setAttrs] = useState(e0.attrs);
  const [rows, setRows] = useState(e0.rows);
  const [mvd, setMvd] = useState(e0.mvd);
  const [width, setWidth] = useState(320);
  const parsed = parseMvd(attrs, rows, mvd);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MvdResult>(() => solveMvd(parseMvd(e0.attrs, e0.rows, e0.mvd).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMvd(parsed.values));
  const r = last;
  const names = (cols: number[]) => cols.map((i) => r.input.attrs[i]!).join(', ') || '—';

  return (
    <Screen title="Multivalued dependencies and 4NF" subtitle="Does X ↠ Y hold in a table? Every Y value of an X-group must appear with every one of its other values; if it holds and X is not a key, split the table for fourth normal form." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={attrs === e.attrs && rows === e.rows && mvd === e.mvd}
                  onPress={() => {
                    setAttrs(e.attrs);
                    setRows(e.rows);
                    setMvd(e.mvd);
                  }}
                  testID={`mv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Attributes, separated by commas (2 to 6)" value={attrs} onChangeText={setAttrs} autoCorrect={false} testID="mv-attrs" />
            <Input label="Rows: values separated by commas, rows by semicolons (up to 20)" value={rows} onChangeText={setRows} autoCorrect={false} multiline testID="mv-rows" />
            <Input label="Dependency X ->> Y" value={mvd} onChangeText={setMvd} autoCorrect={false} autoCapitalize="none" testID="mv-mvd" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="mv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mv-roles">
              {`X = ${names(r.input.x)}; Y = ${names(r.input.y)}; Z = the rest = ${names(r.z)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The table by X-group</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.input.rows.length} rows in ${r.groups.length} groups by ${names(r.input.x)}; ${r.missing.length} missing rows.`}>
              <TableView r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▭" label="one X-group (shading changes per group)" />
              <LegendItem color={c.danger} mark="┄" label="missing row the MVD needs" />
            </Row>
            <MonoTable
              label="Each X-group: Y values times Z values"
              header={['X', 'Y values', 'Z values', 'Need', 'Have']}
              rows={r.groups.map((g) => [g.key, g.yValues.join(' | '), g.zValues.join(' | ') || '—', String(g.yValues.length * Math.max(1, g.zValues.length)), String(g.rows.length)])}
              testID="mv-groups"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Decomposition into X ∪ Y and X ∪ Z</T>
            <MonoTable label="First projection" header={r.r1.attrs} rows={r.r1.rows} testID="mv-r1" />
            <MonoTable label="Second projection" header={r.r2.attrs.length ? r.r2.attrs : ['—']} rows={r.r2.attrs.length ? r.r2.rows : [['—']]} testID="mv-r2" />
            <T variant="small" testID="mv-join">
              {`Natural join of the two projections: ${r.joinRows} row${r.joinRows === 1 ? '' : 's'} against ${r.input.rows.length} in the table${r.missing.length ? `, so ${r.missing.length} spurious` : ', so the split is lossless'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'X ↠ Y holds when, for any two rows with the same X, swapping their Y values gives rows that are also in the table. Within each X-group the Y values and the remaining Z values combine in every way.'}</T>
            <T variant="small">{'Every FD X → Y is also an MVD X ↠ Y, and X ↠ Y holds exactly when X ↠ Z does (complementation). The decomposition into X ∪ Y and X ∪ Z is lossless exactly when X ↠ Y holds.'}</T>
            <T variant="small">{'4NF: every non-trivial MVD X ↠ Y must have X as a superkey. 4NF implies BCNF. Two independent multi-valued facts about one key (a course\u2019s teachers and its books) belong in two tables.'}</T>
            <T variant="caption" tone="faint">
              {'A table can show that a dependency fails, but it cannot prove one holds for all future data: that is a design decision. Here "superkey" means no X value repeats in this table.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mvd" />
      </Stack>
    </Screen>
  );
}
