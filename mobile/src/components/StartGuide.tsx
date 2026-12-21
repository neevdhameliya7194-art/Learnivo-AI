import { router, type Href } from 'expo-router';
import { ArrowRight, Compass } from 'lucide-react-native';
import { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { firstStep, guideSteps } from '@learnivo/shared';
import type { Stage } from '@learnivo/shared';
import { Button, Card, Row, T } from '@/components/ui/core';
import { SoftGlow } from '@/components/ui/Gradient';
import { IconBubble } from '@/components/ui/IconBubble';
import { FadeIn } from '@/components/ui/motion';
import { finishGuide, setGuideStep, useGuide } from '@/services/guide';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, radius, space } from '@/theme/tokens';

/**
 * The starting guide: four short steps in a card on Home (never a blocking pop-up), shown the first
 * time on this device. "Try it" opens the tool and leaves the guide on the next step for later.
 */
export function StartGuide({ stage }: { stage: Stage }) {
  const { c } = useTheme();
  const stored = useGuide((s) => s.step);
  const steps = useMemo(() => guideSteps(stage), [stage]);
  const i = Math.min(stored, steps.length - 1);
  const step = steps[i]!;
  const last = i === steps.length - 1;
  const advance = () => (last ? finishGuide() : setGuideStep(i + 1));

  return (
    <View testID="start-guide" style={[styles.card, { backgroundColor: c.glass, borderColor: c.accent }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
      <SoftGlow color={c.accent} size={240} opacity={0.16} style={{ right: -90, top: -120 }} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={6} style={{ flex: 1 }}>
          <Compass size={16} color={c.accent} />
          <T variant="smallStrong" tone="accent" testID="guide-progress">
            Starting guide · {i + 1} of {steps.length}
          </T>
        </Row>
        <Button title="Skip" size="sm" variant="ghost" accessibilityLabel="Skip the starting guide" onPress={finishGuide} testID="guide-skip" />
      </Row>
      <FadeIn key={step.id} offset={6}>
        <View style={{ gap: 4 }} accessibilityLiveRegion="polite">
          <T variant="h3" accessibilityRole="header" testID="guide-title">
            {step.title}
          </T>
          <T variant="small" tone="muted">
            {step.body}
          </T>
        </View>
      </FadeIn>
      {/* Step dots (the "1 of 4" text above says the same for screen readers). */}
      <View style={styles.dots} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {steps.map((s, k) => (
          <View key={s.id} style={[styles.dot, { backgroundColor: k === i ? c.accent : c.border, width: k === i ? 18 : 8 }]} />
        ))}
      </View>
      <Row wrap style={{ justifyContent: 'space-between' }}>
        <Row gap={space.xs}>
          {i > 0 ? <Button title="Back" size="sm" variant="ghost" onPress={() => setGuideStep(i - 1)} testID="guide-back" /> : null}
          <Button title={last ? 'Done' : 'Next'} size="sm" variant="secondary" onPress={advance} testID="guide-next" />
        </Row>
        {step.action ? (
          <Button
            title={step.action.label}
            icon={ArrowRight}
            size="sm"
            onPress={() => {
              const href = step.action!.href;
              advance();
              router.push(href as Href);
            }}
            testID="guide-try"
          />
        ) : null}
      </Row>
    </View>
  );
}

/** A new student's single next action once the guide is done (until they have studied a little). */
export function FirstStepCard({ stage }: { stage: Stage }) {
  const { c } = useTheme();
  const f = firstStep(stage);
  return (
    <Card testID="home-first-step">
      <Row style={{ alignItems: 'flex-start' }}>
        <IconBubble icon={Compass} tint={c.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="h3">{f.title}</T>
          <T variant="small" tone="muted">
            {f.body}
          </T>
        </View>
      </Row>
      <Button title={f.label} icon={ArrowRight} size="sm" onPress={() => router.push(f.href as Href)} style={{ alignSelf: 'flex-start' }} testID="home-first-step-go" />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, padding: space.lg, gap: space.sm, overflow: 'hidden' },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 2 },
  dot: { height: 8, borderRadius: 4 },
});
