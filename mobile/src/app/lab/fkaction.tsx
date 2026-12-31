import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { FK_EXAMPLES, FK_LABEL, FK_ROWS, FK_RULES, fkName, solveFkAction, type FkInput, type FkKey, type FkStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const COLS = { Dept: { x: 4, w: 74 }, Student: { x: 108, w: 112 }, Loan: { x: 250, w: 76 } } as const;
const H = 42;

/** The three tables side by side, with a line for every reference. */
function Tables({ step }: { step: FkStep }) {
  const { c } = useTheme();
  const place = (id: string) => {
    const row = FK_ROWS.find((r) => r.id === id)!;
    const peers = FK_ROWS.filter((r) => r.table === row.table);
    return { ...COLS[row.table], y: 28 + (4 - peers.length) * 26 + peers.indexOf(row) * 52 };
  };
  return (
    <Svg width={330} height={236}>
      <G>
        {(['Dept', 'Student', 'Loan'] as const).map((t) => (
          <SvgText key={t} x={COLS[t].x + COLS[t].w / 2} y={16} fontSize={12} textAnchor="middle" fill={c.textMuted}>
            {t}
          </SvgText>
        ))}
        {FK_ROWS.flatMap((r) =>
          r.refs
            .filter((f) => f.to !== null && f.key !== 'mentor')
            .map((f) => {
              const [from, to] = [place(r.id), place(f.to!)];
              const cut = step.nulled.includes(`${r.id}|${f.key}`);
              return <Line key={`${r.id}${f.key}`} x1={to.x + to.w} y1={to.y + H / 2} x2={from.x} y2={from.y + H / 2} stroke={cut ? c.warning : c.textMuted} strokeWidth={1.6} strokeDasharray={cut ? '3 5' : undefined} />;
            }),
        )}
        {FK_ROWS.map((r) => {
          const p = place(r.id);
          const gone = step.deleted.includes(r.id);
          const stop = step.blocked.includes(r.id);
          const isNull = step.nulled.some((k) => k.startsWith(`${r.id}|`));
          const color = gone ? c.danger : stop ? c.secondary : isNull ? c.warning : c.accent;
          const mentor = r.refs.find((f) => f.key === 'mentor');
          const two = r.table !== 'Dept';
          const second = mentor
            ? `mentor: ${mentor.to === null || step.nulled.includes(`${r.id}|mentor`) ? 'NULL' : fkName(mentor.to)}`
            : step.nulled.includes(`${r.id}|loan`)
              ? 'NULL'
              : r.refs[0]
                ? fkName(r.refs[0].to!)
                : '';
          return (
            <G key={r.id}>
              <Rect x={p.x} y={p.y} width={p.w} height={H} rx={8} fill={c.card} />
              <Rect x={p.x} y={p.y} width={p.w} height={H} rx={8} fill={color} fillOpacity={gone || stop || isNull ? 0.2 : 0.08} stroke={color} strokeWidth={gone || stop ? 2.4 : 1.4} strokeDasharray={gone ? '5 4' : undefined} />
              <SvgText x={p.x + p.w / 2} y={p.y + (two ? 17 : 26)} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {`${r.name}${gone ? ' ✕' : stop ? ' !' : ''}`}
              </SvgText>
              {two ? (
                <SvgText x={p.x + p.w / 2} y={p.y + 33} fontSize={11.5} textAnchor="middle" fill={c.text}>
                  {second}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const TARGETS = FK_ROWS.filter((r) => r.table !== 'Loan').map((r) => r.id);
const KEYS: { key: FkKey; about: string }[] = [
  { key: 'dept', about: 'the department of a student' },
  { key: 'mentor', about: 'another student, or NULL' },
  { key: 'loan', about: 'who borrowed the book' },
];

export default function FkActionLab() {
  const { c } = useTheme();
  const [input, setInput] = useState<FkInput>(FK_EXAMPLES[0]!.input);
  const r = solveFkAction(input);
  const s = useStepper(r.steps.length, JSON.stringify(input));
  const step = r.steps[s.index]!;
  const child = (id: string) => id.toLowerCase().replace(':', '');

  return (
    <Screen title="Foreign keys and ON DELETE" subtitle="Delete one row and follow what happens to the rows that refer to it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FK_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.input) === JSON.stringify(input)} onPress={() => setInput(e.input)} testID={`fka-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Delete this row</T>
            <Row wrap gap={space.xs}>
              {TARGETS.map((id) => (
                <Chip key={id} label={fkName(id)} selected={input.target === id} onPress={() => setInput({ ...input, target: id })} testID={`fka-delete-${child(id)}`} />
              ))}
            </Row>
            {KEYS.map((k) => (
              <Stack key={k.key} gap={space.xs}>
                <T variant="smallStrong">{`${FK_LABEL[k.key]} ON DELETE`}</T>
                <T variant="caption" tone="muted">
                  {k.about}
                </T>
                <Row wrap gap={space.xs}>
                  {FK_RULES.map((rule) => (
                    <Chip key={rule} label={rule} selected={input[k.key] === rule} onPress={() => setInput({ ...input, [k.key]: rule })} testID={`fka-${k.key}-${rule.split(' ')[0]!.toLowerCase()}`} />
                  ))}
                </Row>
              </Stack>
            ))}
            <Chip label={`loan.student is ${input.notNull ? 'NOT NULL' : 'allowed to be NULL'}`} selected={input.notNull} onPress={() => setInput({ ...input, notNull: !input.notNull })} testID="fka-notnull" />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fka-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Marked for deletion: ${step.deleted.map(fkName).join(', ')}.${step.blocked.length ? ` Stopped by ${step.blocked.map(fkName).join(', ')}.` : ''}`}
              style={{ alignItems: 'center' }}>
              <Tables step={step} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="✕" label="deleted" />
              <LegendItem color={c.warning} mark="∅" label="set to NULL" />
              <LegendItem color={c.secondary} mark="!" label="stops the delete" />
              <LegendItem color={c.accent} mark="□" label="stays" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The keys in SQL</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="fka-sql">
              {`dept REFERENCES Dept ON DELETE ${input.dept}\nmentor REFERENCES Student ON DELETE ${input.mentor}\nstudent ${input.notNull ? 'NOT NULL ' : ''}REFERENCES Student ON DELETE ${input.loan}`}
            </T>
            <T variant="small" testID="fka-after">{`Left afterwards: ${r.after.map((x) => fkName(x.id)).join(', ')}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A foreign key must never point at a row that does not exist. ON DELETE says how the database keeps that promise. Without the clause it is NO ACTION: refuse.'}</T>
            <T variant="small">{'CASCADE suits parts that mean nothing alone, such as the lines of an order. It can run through many tables from one small DELETE.'}</T>
            <T variant="small">{'SET NULL suits a link that may be missing. It fails on a NOT NULL column. A DELETE works completely or not at all.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: fixed tables and only DELETE. NO ACTION is checked at the end, as in the SQL standard and in PostgreSQL. RESTRICT refuses even when the other row would be deleted too. MySQL treats both as RESTRICT, and SET DEFAULT is not shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fkaction" />
      </Stack>
    </Screen>
  );
}
