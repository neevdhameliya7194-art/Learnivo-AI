import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { EXTSORT_EXAMPLES, parseExtSort, showExtKey, solveExtSort, type ExtSortPass, type ExtSortResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "My keys": every run of the current pass as a row of pages, wrapping on narrow screens. */
function Runs({ pass, perPage, width }: { pass: ExtSortPass; perPage: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const label = 50;
  const pw = perPage * 22 + 8;
  const ph = 22;
  const fit = Math.max(1, Math.floor((w - label) / (pw + 4)));
  const rows: { run: number[][]; i: number; top: number }[] = [];
  let y = 4;
  for (const [i, run] of pass.runKeys.entries()) {
    rows.push({ run, i, top: y });
    y += Math.ceil(run.length / fit) * (ph + 4) + 8;
  }
  const tint = [c.accent, c.secondary];
  return (
    <Svg width={w} height={y}>
      {rows.map(({ run, i, top }) => (
        <G key={i}>
          <SvgText x={0} y={top + 15} fontSize={10} fontWeight="bold" fill={c.text}>
            {`Run ${i + 1}`}
          </SvgText>
          {run.map((page, k) => {
            const x = label + (k % fit) * (pw + 4);
            const py = top + Math.floor(k / fit) * (ph + 4);
            return (
              <G key={k}>
                <Rect x={x} y={py} width={pw} height={ph} rx={4} fill={tint[i % 2]} fillOpacity={0.18} stroke={tint[i % 2]} strokeWidth={1.2} />
                <SvgText x={x + pw / 2} y={py + 15} fontSize={10} textAnchor="middle" fill={c.text}>
                  {page.map(showExtKey).join(' ')}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

/** "Big file": the number of runs after each pass, the current pass highlighted. */
function Funnel({ r, index, width }: { r: ExtSortResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const rowH = 30;
  const max = Math.log10(r.passes[0]!.runs + 1);
  const left = 58;
  return (
    <Svg width={w} height={r.passes.length * rowH + 6}>
      {r.passes.map((p, i) => {
        const bw = Math.max(6, ((w - left - 90) * Math.log10(p.runs + 1)) / (max || 1));
        const on = i === index;
        return (
          <G key={i}>
            <SvgText x={0} y={i * rowH + 19} fontSize={11} fontWeight={on ? 'bold' : 'normal'} fill={c.text}>
              {`Pass ${p.pass}`}
            </SvgText>
            <Rect x={left} y={i * rowH + 5} width={bw} height={20} rx={4} fill={on ? c.accent : c.secondary} fillOpacity={on ? 0.35 : 0.15} stroke={on ? c.accent : c.secondary} strokeWidth={on ? 2 : 1} />
            <SvgText x={left + bw + 6} y={i * rowH + 19} fontSize={11} fontWeight={on ? 'bold' : 'normal'} fill={c.text}>
              {`${group(p.runs)} ${p.runs === 1 ? 'run' : 'runs'}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

type Form = { mode: string; buffers: string; pages: string; keys: string; perPage: string };
const fromExample = (i: number): Form => {
  const e = EXTSORT_EXAMPLES[i]!;
  return { mode: e.mode, buffers: e.buffers, pages: e.pages, keys: e.keys, perPage: e.perPage };
};
const first = fromExample(0);
const solve = (f: Form) => {
  const p = parseExtSort(f.mode, f.buffers, f.pages, f.keys, f.perPage);
  return p.values ? { r: solveExtSort(p.values) } : { error: p.error };
};

export default function ExtSortLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ExtSortResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const pass = r.passes[s.index]!;
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const keys = r.input.mode === 'keys';

  return (
    <Screen title="External merge sort" subtitle="How a database sorts a file far bigger than memory: sorted runs in pass 0, then (B − 1)-way merges pass after pass, with the page I/O cost." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXTSORT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(form) === JSON.stringify(fromExample(i))} onPress={() => setForm(fromExample(i))} testID={`es-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Sort my keys" selected={form.mode === 'keys'} onPress={() => setForm((f) => ({ ...f, mode: 'keys' }))} testID="es-keys-mode" />
              <Chip label="Big file (counts only)" selected={form.mode === 'file'} onPress={() => setForm((f) => ({ ...f, mode: 'file' }))} testID="es-file-mode" />
            </Row>
            <Input label="Buffer pages in memory, B" value={form.buffers} onChangeText={set('buffers')} keyboardType="number-pad" testID="es-buffers" />
            {form.mode === 'file' ? (
              <Input label="Pages in the file, N" value={form.pages} onChangeText={set('pages')} keyboardType="number-pad" testID="es-pages" />
            ) : (
              <>
                <Input label="Keys to sort (up to 48 whole numbers)" value={form.keys} onChangeText={set('keys')} multiline keyboardType="numbers-and-punctuation" testID="es-keylist" />
                <Input label="Records per page (1 to 4)" value={form.perPage} onChangeText={set('perPage')} keyboardType="number-pad" testID="es-perpage" />
              </>
            )}
            {now.error ? (
              <T variant="small" tone="danger" testID="es-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="es-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" testID="es-pass">
              {`After pass ${pass.pass}: ${group(pass.runs)} ${pass.runs === 1 ? 'run' : 'runs'}${pass.runPages.length && pass.runPages.length <= 12 ? ` of ${pass.runPages.join(', ')} ${pass.runPages.length === 1 && pass.runPages[0] === 1 ? 'page' : 'pages'}` : ''}.`}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={keys ? `Runs after pass ${pass.pass}: ${pass.runKeys.map((run, i) => `run ${i + 1}: ${run.flat().map(showExtKey).join(', ')}`).join('; ')}.` : `Runs after each pass: ${r.passes.map((p) => `pass ${p.pass} ${p.runs}`).join(', ')}.`}
            >
              {keys ? <Runs pass={pass} perPage={r.input.perPage} width={width} /> : <Funnel r={r} index={s.index} width={width} />}
            </View>
            {keys ? (
              <Row wrap gap={space.md}>
                <LegendItem color={c.accent} mark="▭" label="a page of a run" />
                <LegendItem color={c.secondary} mark="▭" label="the next run" />
              </Row>
            ) : null}
            <StepControls s={s} note={pass.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Passes and cost</T>
            <MonoTable
              label="Runs after each pass"
              header={['Pass', 'Merges', 'Runs', 'Page I/Os']}
              rows={r.passes.map((p) => [String(p.pass), p.pass === 0 ? `sort ${p.fanIn} pages` : `${p.fanIn}-way`, group(p.runs), group(2 * r.input.pages)])}
              testID="es-table"
            />
            {r.steps.slice(-3).map((x, i) => (
              <T key={i} variant="small" testID={`es-step-${i}`}>
                {x}
              </T>
            ))}
            {keys ? (
              <T variant="small" testID="es-sorted">
                {`Sorted: ${r.sorted.map(showExtKey).join(' ')}`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'runs after pass 0 = ⌈N / B⌉\npasses = 1 + ⌈log_(B−1) ⌈N / B⌉⌉\ncost   = 2N × passes page I/Os'}
            </T>
            <T variant="small">{'A merge keeps one buffer page per input run and one for output, so B buffers merge B − 1 runs at once. Each pass reads and writes the whole file.'}</T>
            <T variant="small">{'Two passes are enough for files up to B(B − 1) pages, so even a small buffer pool sorts huge files in 2 or 3 passes. More buffers cut passes far more than a faster disk would.'}</T>
            <T variant="caption" tone="faint">
              {'Every page is counted the same (no difference between sequential and random I/O), the final output is written to disk, and refinements such as replacement selection (longer runs), double buffering and blocked I/O are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="extsort" />
      </Stack>
    </Screen>
  );
}
