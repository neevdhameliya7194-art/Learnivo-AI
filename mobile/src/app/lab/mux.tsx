import { useState } from 'react';
import { muxImplement, parseMinterms, type BoolFunction, type MuxResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Σm(1, 3, 5, 6)', vars: 3, m: '1, 3, 5, 6', d: '' },
  { label: 'Majority of A, B, C', vars: 3, m: '3, 5, 6, 7', d: '' },
  { label: '4 variables', vars: 4, m: '0, 1, 3, 4, 8, 9, 15', d: '' },
  { label: 'With don’t-cares', vars: 4, m: '1, 3, 4, 11, 12, 13, 14, 15', d: '0, 2' },
] as const;

function build(vars: number, m: string, d: string, dataVar: string | null): { fn: BoolFunction; r: MuxResult } | { error: string } {
  const p = parseMinterms(m, d, vars);
  if (p.error) return { error: p.error };
  const fn = p.fn!;
  const r = muxImplement(fn, dataVar && fn.vars.includes(dataVar) ? dataVar : fn.vars[0]!);
  return 'error' in r ? r : { fn, r: dataVar === null ? (muxImplement(fn, null) as MuxResult) : r };
}

export default function MuxLab() {
  const [vars, setVars] = useState<number>(3);
  const [m, setM] = useState<string>(EXAMPLES[0].m);
  const [d, setD] = useState<string>('');
  const [dataVar, setDataVar] = useState<string | null>('A');
  const names = ['A', 'B', 'C', 'D'].slice(0, vars);
  // A data variable that no longer exists (fewer variables chosen) falls back to A.
  const dv = dataVar === null ? null : names.includes(dataVar) ? dataVar : 'A';
  const key = [vars, m, d, dv].join('|');
  const out = build(vars, m, d, dv);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ v: { fn: BoolFunction; r: MuxResult }; key: string }>(() => ({ v: build(3, EXAMPLES[0].m, '', 'A') as { fn: BoolFunction; r: MuxResult }, key }));
  if (!('error' in out) && last.key !== key) setLast({ v: out, key });
  const { fn, r } = last.v;

  return (
    <Screen title="Multiplexer implementation" subtitle="Build any function of 2 to 4 variables from one multiplexer, with the implementation table." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={vars === e.vars && m === e.m && d === e.d}
                  onPress={() => {
                    setVars(e.vars);
                    setM(e.m);
                    setD(e.d);
                  }}
                  testID={`mux-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Variables</T>
            <Row wrap gap={space.xs}>
              {[2, 3, 4].map((v) => (
                <Chip key={v} label={`${v} (${['A', 'B', 'C', 'D'].slice(0, v).join(', ')})`} selected={vars === v} onPress={() => setVars(v)} testID={`mux-vars-${v}`} />
              ))}
            </Row>
            <Input label="Minterms where F = 1" value={m} onChangeText={setM} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="mux-minterms" />
            <Input label="Don't-cares (optional)" value={d} onChangeText={setD} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="mux-dontcares" />
            <T variant="smallStrong">On the data inputs</T>
            <Row wrap gap={space.xs}>
              {names.map((v) => (
                <Chip key={v} label={v} selected={dv === v} onPress={() => setDataVar(v)} testID={`mux-data-${v}`} />
              ))}
              <Chip label="None: all on selects" selected={dv === null} onPress={() => setDataVar(null)} testID="mux-data-none" />
            </Row>
            {'error' in out ? (
              <T variant="small" tone="danger" testID="mux-error" accessibilityLiveRegion="polite">
                {out.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mux-answer" accessibilityLiveRegion="polite">
              {r.size} MUX: {r.inputs.map((v, i) => `I${i} = ${v}`).join(', ')}
            </T>
            <T variant="small" testID="mux-selects">
              Select lines: {r.selects.join(', ')} (most significant first){r.dataVar ? `. Data variable: ${r.dataVar}.` : '.'}
            </T>
            {r.table.length ? (
              <MonoTable
                header={['', ...r.table.map((t) => `I${t.input}`)]}
                rows={[
                  [`${r.dataVar}′`, ...r.table.map((t) => (fn.ones.includes(t.low) ? `(${t.low})` : fn.dontCares.includes(t.low) ? `${t.low}x` : String(t.low)))],
                  [r.dataVar!, ...r.table.map((t) => (fn.ones.includes(t.high) ? `(${t.high})` : fn.dontCares.includes(t.high) ? `${t.high}x` : String(t.high)))],
                  ['input', ...r.inputs],
                ]}
                label="Implementation table. Minterms where F is 1 are in brackets; an x marks a don't-care"
                testID="mux-table"
              />
            ) : null}
            <T variant="caption" tone="faint">
              In the table, a minterm in brackets is a 1 of F; an x after it marks a don’t-care. A prime (′) means NOT.
            </T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="mux-step">
                {i + 1}. {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A 2ⁿ:1 multiplexer can make any function of n + 1 variables: n of them drive the select lines and the last one, its complement, 0 or 1 goes to each data input.</T>
            <T variant="small">For each data input compare the two minterms it covers: both 0 → 0, both 1 → 1, only the one with the variable = 1 → the variable, only the other → its complement.</T>
            <T variant="caption" tone="faint">Books often put the first variable (A) on the data inputs; others use the last. Both work, with different inputs.</T>
          </Stack>
        </Card>
        <PractiseLink topics="mux" />
      </Stack>
    </Screen>
  );
}
