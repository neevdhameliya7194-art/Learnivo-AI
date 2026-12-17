import type { VisualSection } from '@learnivo/shared';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Row, T } from '@/components/ui/core';
import { FadeIn } from '@/components/ui/motion';
import { useTheme } from '@/theme/ThemeProvider';

type Steps = Extract<VisualSection, { kind: 'steps' }>;

/** A process as a timeline you can step through or play; the current step is lit and explained. */
export function StepsPlayer({ s, testID }: { s: Steps; testID?: string }) {
  const { c, reducedMotion } = useTheme();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const n = s.steps.length;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => (at < n - 1 ? setAt(at + 1) : setPlaying(false)), reducedMotion ? 3500 : 2600);
    return () => clearTimeout(t);
  }, [playing, at, n, reducedMotion]);
  const cur = s.steps[at]!;

  return (
    <View style={{ gap: 14 }} testID={testID}>
      <View style={styles.track}>
        {s.steps.map((st, i) => {
          const done = i < at;
          const on = i === at;
          return (
            <View key={i} style={styles.cellWrap}>
              {i > 0 ? <View style={[styles.link, { backgroundColor: i <= at ? c.accent : c.border }]} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Step ${i + 1}: ${st.label}`}
                accessibilityState={{ selected: on }}
                onPress={() => (setAt(i), setPlaying(false))}
                style={styles.hit}
              >
                <View style={[styles.dot, { borderColor: on || done ? c.accent : c.border, backgroundColor: on ? c.accent : done ? c.accentSoft : c.bgElevated }, on && { transform: [{ scale: 1.12 }] }]}>
                  <T variant="smallStrong" style={{ color: on ? c.accentText : done ? c.accent : c.textMuted }}>
                    {i + 1}
                  </T>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
      <FadeIn key={at} offset={8} duration={260}>
        <View style={[styles.panel, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
          <T variant="caption" style={{ color: c.accent }}>
            Step {at + 1} of {n}
          </T>
          <T variant="h3">{cur.label}</T>
          <T variant="body" tone="muted">
            {cur.detail}
          </T>
        </View>
      </FadeIn>
      <Row style={{ justifyContent: 'center' }} gap={12}>
        <IconButton icon={ChevronLeft} label="Previous step" onPress={() => (setAt(Math.max(0, at - 1)), setPlaying(false))} disabled={at === 0} />
        <IconButton
          icon={playing ? Pause : Play}
          label={playing ? 'Pause' : 'Play all steps'}
          tone="accent"
          onPress={() => {
            if (!playing && at === n - 1) setAt(0);
            setPlaying(!playing);
          }}
          testID={testID ? `${testID}-play` : undefined}
        />
        <IconButton icon={ChevronRight} label="Next step" onPress={() => (setAt(Math.min(n - 1, at + 1)), setPlaying(false))} disabled={at === n - 1} testID={testID ? `${testID}-next` : undefined} />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', rowGap: 10 },
  cellWrap: { flexDirection: 'row', alignItems: 'center' },
  link: { width: 14, height: 2, borderRadius: 1 },
  hit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  panel: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 6 },
});
