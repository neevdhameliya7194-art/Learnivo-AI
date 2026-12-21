import { router, type Href } from 'expo-router';
import { ArrowRight, BookX, CalendarCheck, Hourglass, Layers, LifeBuoy, ListChecks, Sigma, Sparkles, Timer, Wand2, type LucideIcon } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { nextSteps, type FeatureId } from '@learnivo/shared';
import { stageOf } from '@learnivo/shared';
import { Button, Row, T } from '@/components/ui/core';
import { IconBubble } from '@/components/ui/IconBubble';
import { FadeIn } from '@/components/ui/motion';
import { dismissSuggestions, loadGuide, useGuide } from '@/services/guide';
import { markTried, useTriedTools } from '@/services/toolUsage';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, radius, space } from '@/theme/tokens';

const ICON: Record<string, LucideIcon> = { quiz: ListChecks, flashcards: Layers, visualize: Wand2, practice: ListChecks, mock: Timer, focus: Hourglass, planner: CalendarCheck, mistakes: BookX, formulas: Sigma, exam: LifeBuoy };

/**
 * "Try next": at a natural finishing point, up to two related features the student has not used yet.
 * Hiding it remembers those suggestions on this device so they never come back. Use at most one per screen.
 */
export function TryNext({ feature, topic, noteId, exclude, testID = 'try-next' }: { feature: FeatureId; topic?: string; noteId?: string; exclude?: string[]; testID?: string }) {
  const { c } = useTheme();
  const stage = useDb((s) => stageOf(s.profile));
  const tried = useTriedTools();
  const loaded = useGuide((s) => s.loaded);
  const dismissed = useGuide((s) => s.dismissed);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    void loadGuide();
  }, []);
  const excludeKey = exclude?.join(',') ?? '';
  const steps = useMemo(
    () => nextSteps(feature, { stage, tried, dismissed, exclude: excludeKey ? excludeKey.split(',') : [], noteId, topic }),
    [feature, stage, tried, dismissed, excludeKey, noteId, topic],
  );
  // Wait for the saved dismissals, so a hidden suggestion never flashes up.
  if (!loaded || hidden || !steps.length) return null;

  return (
    <FadeIn offset={8}>
      <View testID={testID} style={[styles.card, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6} style={{ flex: 1 }}>
            <Sparkles size={16} color={c.accent} />
            <T variant="smallStrong" tone="accent" accessibilityRole="header">
              Try next
            </T>
          </Row>
          <Button
            title="Hide"
            size="sm"
            variant="ghost"
            accessibilityLabel="Hide these suggestions"
            onPress={() => {
              setHidden(true);
              dismissSuggestions(steps.map((s) => s.id));
            }}
            testID={`${testID}-hide`}
          />
        </Row>
        {steps.map((s) => (
          <Pressable
            key={s.id}
            accessibilityRole="button"
            accessibilityHint="Opens it"
            onPress={() => {
              markTried(s.tool);
              router.push(s.href as Href);
            }}
            testID={`${testID}-${s.tool}`}
            style={({ pressed }) => [styles.row, { borderColor: c.border }, pressed && { backgroundColor: c.cardAlt }]}>
            <IconBubble icon={ICON[s.tool] ?? Sparkles} tint={c.accent} size={34} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="bodyStrong">{s.title}</T>
              <T variant="small" tone="muted">
                {s.body}
              </T>
            </View>
            <ArrowRight size={18} color={c.accent} />
          </Pressable>
        ))}
      </View>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, padding: space.md, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, paddingHorizontal: space.xs, borderRadius: radius.md },
});
