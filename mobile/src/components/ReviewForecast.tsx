import { reviewForecast } from '@learnivo/shared';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Button, Card, Row, SectionHeader, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Progress: flashcard reviews due on each of the next 7 days (ADR-162). Hidden with no cards. */
export function ReviewForecast() {
  const { c } = useTheme();
  const timeZone = useDb((s) => s.profile.timeZone);
  const decks = useDb((s) => s.data.decks);
  const cards = useCollection('cards');
  const live = useMemo(() => cards.filter((x) => !x.suspended && decks[x.deckId] && !decks[x.deckId]!.deletedAt), [cards, decks]);
  const days = useMemo(
    () =>
      reviewForecast(
        live.map((x) => x.srs),
        new Date(),
        7,
        timeZone,
      ),
    [live, timeZone],
  );
  if (!live.length) return null;
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((s, d) => s + d.count, 0);
  const today = days[0]!.count;
  return (
    <>
      <SectionHeader title="Flashcard reviews · next 7 days" />
      <Card testID="review-forecast">
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            height: 110,
            gap: space.sm,
          }}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Reviews due: ${days.map((d, i) => `${i === 0 ? 'today' : new Date(`${d.day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long' })} ${d.count}`).join(', ')}`}
        >
          {days.map((d, i) => (
            <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <T variant="caption" tone={d.count ? 'muted' : 'faint'}>
                {d.count}
              </T>
              <View
                style={{
                  width: '70%',
                  height: Math.max(3, (d.count / max) * 70),
                  borderRadius: radius.sm,
                  backgroundColor: i === 0 ? c.accent : c.secondary,
                  opacity: d.count ? 1 : 0.25,
                }}
              />
              <T variant="caption" tone="faint">
                {i === 0
                  ? 'Today'
                  : new Date(`${d.day}T00:00:00`).toLocaleDateString('en-IN', {
                      weekday: 'narrow',
                    })}
              </T>
            </View>
          ))}
        </View>
        <T variant="small" tone="muted" testID="review-forecast-summary">
          {total
            ? `${total} review${total === 1 ? '' : 's'} in the next 7 days${today ? `, ${today} of them now` : ''}. Small daily sessions beat one big catch-up.`
            : 'Nothing due in the next 7 days.'}
        </T>
        {today ? (
          <Row>
            <Button title={`Review ${today} now`} size="sm" onPress={() => router.push('/review')} />
          </Row>
        ) : null}
      </Card>
    </>
  );
}
