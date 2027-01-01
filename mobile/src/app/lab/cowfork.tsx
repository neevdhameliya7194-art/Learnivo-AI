import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseCowFork, solveCowFork, type CowResult, type CowRow } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Both write', pages: 'a b c d', script: 'fork P A, read A 1, write A 2 x, write P 2 y, write P 3 z' },
  { label: 'fork then exec', pages: 'a b c d', script: 'fork P A, exec A, write P 1 x' },
  { label: 'Two children', pages: 'a b c', script: 'fork P A, fork P B, write P 1 x, write A 1 y, write B 1 z, exit A' },
  { label: 'Child of a child', pages: 'a b', script: 'fork P A, write A 1 x, fork A B, write B 1 y, write A 1 z, exit P' },
];

/** Page tables on top, frames of memory below. */
function Memory({ row, pages, width }: { row: CowRow; pages: number; width: number }) {
  const { c } = useTheme();
  const left = 30;
  const gap = 6;
  const cw = Math.min(64, (width - left - gap * (pages - 1)) / pages);
  const [ph, step] = [38, 46];
  const top = 34;
  const framesTop = top + row.tables.length * step + 26;
  const per = Math.max(1, Math.floor((width + gap) / (50 + gap)));
  const fw = (width - gap * (per - 1)) / per;
  const height = framesTop + Math.max(1, Math.ceil(row.frames.length / per)) * 62;
  return (
    <Svg width={width} height={height}>
      {Array.from({ length: pages }, (_, j) => (
        <SvgText key={j} x={left + j * (cw + gap) + cw / 2} y={22} fontSize={12} textAnchor="middle" fill={c.text}>
          {cw < 48 ? `p${j + 1}` : `page ${j + 1}`}
        </SvgText>
      ))}
      {row.tables.map((t, i) => (
        <G key={t.name}>
          <SvgText x={4} y={top + i * step + 25} fontSize={16} fontWeight="700" fill={c.text}>
            {t.name}
          </SvgText>
          {t.entries ? (
            t.entries.map((e, j) => {
              const colour = e.writable ? c.accent : c.secondary;
              const x = left + j * (cw + gap);
              return (
                <G key={j}>
                  <Rect x={x + 1} y={top + i * step} width={cw - 2} height={ph} rx={6} fill={colour} fillOpacity={0.16} stroke={colour} strokeWidth={e.frame === row.touched ? 3 : 1.4} />
                  <SvgText x={x + cw / 2} y={top + i * step + 17} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {`F${e.frame}`}
                  </SvgText>
                  <SvgText x={x + cw / 2} y={top + i * step + 32} fontSize={12} textAnchor="middle" fill={c.text}>
                    {e.writable ? 'rw' : 'r'}
                  </SvgText>
                </G>
              );
            })
          ) : (
            <SvgText x={left} y={top + i * step + 25} fontSize={13} fill={c.text}>
              running a new program
            </SvgText>
          )}
        </G>
      ))}
      <SvgText x={4} y={framesTop - 8} fontSize={13} fontWeight="700" fill={c.text}>
        {row.frames.length ? 'Frames in memory' : 'No frames in use'}
      </SvgText>
      {row.frames.map((f, k) => {
        const x = (k % per) * (fw + gap);
        const y = framesTop + Math.floor(k / per) * 62;
        const hot = f.id === row.touched;
        return (
          <G key={f.id}>
            <Rect x={x + 1.5} y={y + 1.5} width={fw - 3} height={53} rx={6} fill={hot ? c.warning : c.cardAlt} fillOpacity={hot ? 0.22 : 1} stroke={hot ? c.warning : c.textMuted} strokeWidth={hot ? 3 : 1.2} />
            <SvgText x={x + fw / 2} y={y + 15} fontSize={11} textAnchor="middle" fill={c.text}>
              {`F${f.id}`}
            </SvgText>
            <SvgText x={x + fw / 2} y={y + 32} fontSize={15} fontWeight="700" textAnchor="middle" fill={c.text}>
              {f.value}
            </SvgText>
            <SvgText x={x + fw / 2} y={y + 48} fontSize={11} textAnchor="middle" fill={c.text}>
              {`users ${f.refs}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function CowForkLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCowFork(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CowResult>(() => solveCowFork(parseCowFork(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCowFork(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Copy-on-write fork" subtitle="Why fork() is fast even for a huge process: the pages are shared until someone writes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`cw-example-${i}`} />
              ))}
            </Row>
            <Input label="Pages of the first process, P" value={f.pages} onChangeText={(v) => setF({ ...f, pages: v })} autoCapitalize="none" autoCorrect={false} testID="cw-pages" />
            <Input label="Events: fork P A, write A 2 x, read P 1, exec A, exit A" value={f.script} onChangeText={(v) => setF({ ...f, script: v })} autoCapitalize="none" autoCorrect={false} testID="cw-script" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" testID="cw-event">
              {`After: ${row.label}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={[...row.tables.map((t) => (t.entries ? `${t.name} uses ${t.entries.map((e) => `frame ${e.frame}${e.writable ? '' : ' read-only'}`).join(', ')}` : `${t.name} runs a new program`)), ...row.frames.map((x) => `Frame ${x.id} holds ${x.value}, users ${x.refs}`)].join('. ')}
            >
              <Memory row={row} pages={r.input.pages.length} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="r" label="read-only" />
              <LegendItem color={c.accent} mark="rw" label="may write" />
              <LegendItem color={c.warning} mark="F" label="frame used now" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Against copying everything</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cw-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">fork() copies only the page table. Each frame has a count of its users, and the pages are read-only so that the first write traps into the kernel.</T>
            <T variant="small">On that write fault, a frame with several users is copied. A frame with one user is simply made writable again.</T>
            <T variant="small">Most children call exec at once. Then almost none of the parent’s memory was ever worth copying, and copy-on-write avoids it.</T>
            <T variant="caption" tone="faint">
              Every page here is private data that the program may write. Real processes also have code pages that stay read-only for good, and shared memory that is never copied. The page tables take memory too, which is not counted.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cowfork" />
      </Stack>
    </Screen>
  );
}
