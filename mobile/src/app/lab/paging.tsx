import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { OS_LIMITS, PAGE_INFO, pageReplacement, parseReferenceString, type PageAlgorithm } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

const START = '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1';
const ALGOS: PageAlgorithm[] = ['fifo', 'lru', 'optimal', 'clock'];
const FRAME_CHOICES = Array.from({ length: OS_LIMITS.maxFrames }, (_, i) => i + 1);

export default function PagingLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const [algo, setAlgo] = useState<PageAlgorithm>('fifo');
  const [frames, setFrames] = useState(3);
  const parsed = useMemo(() => parseReferenceString(text), [text]);
  const [refs, setRefs] = useState<number[]>(() => parseReferenceString(START).refs);
  if (!parsed.error && parsed.refs.join(',') !== refs.join(',')) setRefs(parsed.refs);
  const r = useMemo(() => pageReplacement(refs, frames, algo), [refs, frames, algo]);
  const all = useMemo(() => ALGOS.map((a) => ({ a, faults: pageReplacement(refs, frames, a).faults })), [refs, frames]);
  const s = useStepper(r.steps.length, `${algo}|${frames}|${refs.join(',')}`);
  const cur = r.steps[s.index]!;
  const soFar = r.steps.slice(0, s.index + 1);
  const faultsSoFar = soFar.filter((x) => x.fault).length;
  const hitsSoFar = soFar.length - faultsSoFar;

  return (
    <Screen title="Page replacement" subtitle="Count page faults for FIFO, LRU, optimal and second chance" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Input label={`Reference string (up to ${OS_LIMITS.maxRefs} page numbers)`} value={text} onChangeText={setText} error={parsed.error} testID="page-input" />
            <T variant="smallStrong">Frames</T>
            <Row wrap gap={space.xs}>
              {FRAME_CHOICES.map((n) => (
                <Chip key={n} label={String(n)} selected={frames === n} onPress={() => setFrames(n)} testID={`page-frames-${n}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {ALGOS.map((a) => (
                <Chip key={a} label={PAGE_INFO[a].name} selected={algo === a} onPress={() => setAlgo(a)} testID={`page-${a}`} />
              ))}
            </Row>
            <T variant="small" tone="muted">
              {PAGE_INFO[algo].rule}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <ScrollView horizontal tabIndex={0} accessibilityLabel="Table of frames after each reference. Scroll sideways if it is wider than the screen.">
              <View style={{ flexDirection: 'row', gap: 4 }} testID="page-table">
                {r.steps.map((st, i) => {
                  const shown = i <= s.index;
                  const now = i === s.index;
                  return (
                    <View
                      key={i}
                      accessible
                      accessibilityLabel={shown ? `Reference ${i + 1}, page ${st.ref}: ${st.fault ? 'fault' : 'hit'}. Frames: ${st.frames.map((f) => (f === null ? 'empty' : f)).join(', ')}` : `Reference ${i + 1}, page ${st.ref}: not reached yet`}
                      style={{ alignItems: 'center', gap: 3 }}>
                      <T variant="smallStrong" tone={shown ? 'default' : 'muted'}>
                        {st.ref}
                      </T>
                      {st.frames.map((f, k) => {
                        const changed = shown && st.slot === k;
                        return (
                          <View
                            key={k}
                            style={{
                              width: 36,
                              height: 34,
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderRadius: radius.sm / 2,
                              borderWidth: now ? 2 : 1,
                              borderStyle: shown ? 'solid' : 'dashed',
                              borderColor: changed ? (st.fault ? c.warning : c.accent) : c.border,
                              backgroundColor: changed ? (st.fault ? c.warningSoft : c.accentSoft) : shown ? c.card : c.cardAlt,
                            }}>
                            <T variant="small">{shown && f !== null ? (st.bits ? `${f}·${st.bits[k]}` : f) : ''}</T>
                          </View>
                        );
                      })}
                      <T variant="caption" tone="muted" style={{ minHeight: 16 }}>
                        {shown ? (st.fault ? 'F' : 'H') : ''}
                      </T>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="F" label="Fault: page loaded here" />
              <LegendItem color={c.accent} mark="H" label="Hit: page already here" />
              {algo === 'clock' ? (
                <T variant="small" tone="muted">
                  7·1 = page 7, reference bit 1
                </T>
              ) : null}
            </Row>
            <Row wrap gap={space.lg}>
              <T variant="smallStrong" testID="page-so-far">
                So far: {faultsSoFar} fault{faultsSoFar === 1 ? '' : 's'}, {hitsSoFar} hit{hitsSoFar === 1 ? '' : 's'}
              </T>
              <T variant="smallStrong" testID="page-total">
                Total: {r.faults} faults in {r.steps.length} references ({Math.round((r.faults / r.steps.length) * 100)}%)
              </T>
            </Row>
            <StepControls s={s} note={cur.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">
              Same string, {frames} frame{frames === 1 ? '' : 's'}, every algorithm
            </T>
            {all.map(({ a, faults }) => (
              <Row key={a} style={{ justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: c.border }}>
                <T variant={a === algo ? 'smallStrong' : 'small'}>{PAGE_INFO[a].name}</T>
                <T variant="small" testID={`page-compare-${a}`}>
                  {faults} faults
                </T>
              </Row>
            ))}
            <T variant="caption" tone="faint">
              Try 1 2 3 4 1 2 5 1 2 3 4 5 with FIFO on 3 frames and then 4: more frames give more faults (Belady’s anomaly). LRU and optimal never do this.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="page" />
      </Stack>
    </Screen>
  );
}
