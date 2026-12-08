import { useState } from 'react';
import { JOIN_INFO, JOIN_KINDS, joinTables, parseRelTable, type JoinKind, type JoinResult, type RelTable } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Employees and departments', left: 'id, name, dept\n1, Asha, 10\n2, Ravi, 20\n3, Meena, 30\n4, John, NULL', right: 'dept, dname\n10, CSE\n20, ECE\n40, Civil' },
  { label: 'Repeated values', left: 'sid, course\n1, DB\n1, OS\n2, DB\n3, CN', right: 'course, room\nDB, A1\nDB, A2\nOS, B1' },
  { label: 'Two shared columns', left: 'roll, sem, name\n1, 3, Asha\n2, 3, Ravi\n2, 4, Ravi', right: 'roll, sem, sgpa\n1, 3, 8.2\n2, 4, 7.5\n3, 3, 9.0' },
  { label: 'No shared column', left: 'colour\nred\nblue', right: 'size\nS\nM\nL' },
] as const;

interface Shown {
  key: string;
  left: RelTable;
  right: RelTable;
  r: JoinResult;
}
const solve = (l: string, rt: string, kind: JoinKind): { shown?: Shown; error?: string } => {
  const a = parseRelTable(l, 'R');
  if (!a.table) return { error: a.error };
  const b = parseRelTable(rt, 'S');
  if (!b.table) return { error: b.error };
  const out = joinTables(a.table, b.table, kind);
  if (!out.result) return { error: out.error };
  return { shown: { key: `${l}|${rt}|${kind}`, left: a.table, right: b.table, r: out.result } };
};

export default function JoinsLab() {
  const [left, setLeft] = useState<string>(EXAMPLES[0].left);
  const [right, setRight] = useState<string>(EXAMPLES[0].right);
  const [kind, setKind] = useState<JoinKind>('inner');
  const now = solve(left, right, kind);
  // The last valid join stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].left, EXAMPLES[0].right, 'inner').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const info = JOIN_INFO[r.kind];

  return (
    <Screen title="SQL joins" subtitle="Inner, left, right, full, natural and cross joins of two small tables, row by row." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={left === e.left && right === e.right}
                  onPress={() => {
                    setLeft(e.left);
                    setRight(e.right);
                    if (i === 3) setKind('cross');
                  }}
                  testID={`joins-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Table R (left): column names, then one row per line" value={left} onChangeText={setLeft} multiline numberOfLines={5} autoCorrect={false} autoCapitalize="none" testID="joins-left" />
            <Input label="Table S (right)" value={right} onChangeText={setRight} multiline numberOfLines={5} autoCorrect={false} autoCapitalize="none" testID="joins-right" />
            <T variant="smallStrong">Kind of join</T>
            <Row wrap gap={space.xs}>
              {JOIN_KINDS.map((k) => (
                <Chip key={k} label={JOIN_INFO[k].name} selected={kind === k} onPress={() => setKind(k)} testID={`joins-kind-${k}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="joins-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last join that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Separate values with commas. Up to 5 columns and 8 rows in each table. Write NULL (or leave a value empty) for a missing value. The tables are joined on the column names they share.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="joins-answer" accessibilityLiveRegion="polite">
              {info.name}: {r.count}
            </T>
            <T variant="small">{info.keeps}</T>
            <T variant="small" testID="joins-sql">
              {r.sql}
            </T>
            <T variant="small" tone="muted" testID="joins-algebra">
              Relational algebra: {r.algebra}
            </T>
            {r.notes.map((n) => (
              <T key={n} variant="small" testID="joins-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Result</T>
            {r.rows.length ? (
              <MonoTable header={r.header} rows={r.rows} label={`Result of the ${info.name.toLowerCase()}: ${r.rows.length} row${r.rows.length === 1 ? '' : 's'}`} testID="joins-table" />
            ) : (
              <T variant="small" testID="joins-empty">
                The result has no rows.
              </T>
            )}
            {r.shared.length ? (
              <T variant="small" tone="muted" testID="joins-alone">
                Rows of R with no partner: {r.leftAlone.length ? r.leftAlone.join(', ') : 'none'}. Rows of S with no partner: {r.rightAlone.length ? r.rightAlone.join(', ') : 'none'}.
              </T>
            ) : null}
          </Stack>
        </Card>

        {r.shared.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Every kind, side by side</T>
              <MonoTable
                header={['Join', 'Rows']}
                rows={JOIN_KINDS.map((k) => [JOIN_INFO[k].name, String(r.sizes[k])])}
                label="Number of rows each kind of join gives for these two tables"
                testID="joins-sizes"
              />
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Left = inner + unmatched left rows. Right = inner + unmatched right rows. Full = inner + both. The cross product has (rows of R) × (rows of S) rows.</T>
            <T variant="small">A natural join compares every column the tables share and shows each of them once; an ON join keeps both copies.</T>
            <T variant="caption" tone="faint">Values are compared exactly as typed, so CSE and cse are different. Real databases may return the rows in another order; without ORDER BY the order is not guaranteed.</T>
          </Stack>
        </Card>
        <PractiseLink topics="joins" />
      </Stack>
    </Screen>
  );
}
