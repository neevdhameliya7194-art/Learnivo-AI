import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Layers, RotateCcw } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { previewIntervals, RATINGS, type Rating } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, ProgressBar, Row, Screen, Stack, T } from '@/components/ui/core';
import { xpToast } from '@/components/ui/feedback';
import { Celebrate } from '@/components/ui/motion';
import { Markdown } from '@/components/ui/Markdown';
import { dueCards, logSession, reviewCardAction } from '@/services/learning';
import { getState, live } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import type { Card as FlashCard } from '@/types/models';

const LABEL: Record<Rating, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };

function buildQueue(deckId?: string, all?: boolean): FlashCard[] {
  const s = getState();
  let list = all && deckId ? live(s.data.cards).filter((c) => c.deckId === deckId) : dueCards();
  if (deckId) list = list.filter((c) => c.deckId === deckId);
  // New cards last, then oldest-due first; cap a session at 50 so it stays short.
  return list.sort((a, b) => (a.srs.reps === 0 ? 1 : 0) - (b.srs.reps === 0 ? 1 : 0) || a.srs.due.localeCompare(b.srs.due)).slice(0, 50);
}

export default function Review() {
  const { c } = useTheme();
  const { deck, all } = useLocalSearchParams<{ deck?: string; all?: string }>();
  const [queue, setQueue] = useState<FlashCard[]>(() => buildQueue(deck, all === '1'));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [stats, setStats] = useState<Record<Rating, number>>({ again: 0, hard: 0, good: 0, easy: 0 });
  const [xp, setXp] = useState(0);
  const relearned = useRef(new Set<string>());
  const started = useRef(0);
  const logged = useRef(false);

  useEffect(() => {
    started.current = Date.now();
  }, []);

  const card = queue[index];
  const done = !card && queue.length > 0;

  const rate = (rating: Rating) => {
    if (!card || !flipped) return;
    // Use the freshest copy of the card (it may have been edited or reviewed earlier in this session).
    const fresh = getState().data.cards[card.id] ?? card;
    const res = reviewCardAction(fresh, rating);
    setXp((x) => x + res.xp);
    xpToast(res.xp, 'review set');
    setStats((s) => ({ ...s, [rating]: s[rating] + 1 }));
    if (rating === 'again' && !relearned.current.has(card.id)) {
      relearned.current.add(card.id);
      setQueue((q) => [...q, { ...fresh, srs: res.srs }]);
    }
    setFlipped(false);
    setIndex((i) => i + 1);
  };

  useEffect(() => {
    if (done && !logged.current) {
      logged.current = true;
      // Only log time if no review-set session was already logged by the 10-card rule.
      const minutes = (Date.now() - started.current) / 60000;
      if (minutes >= 1 && stats.again + stats.hard + stats.good + stats.easy < 10) logSession('review', minutes);
    }
  }, [done, stats]);

  // Keyboard shortcuts on web: Space flips, 1–4 rate.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (['1', '2', '3', '4'].includes(e.key)) rate(RATINGS[Number(e.key) - 1]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!queue.length) {
    return (
      <Screen title="Review" back>
        <EmptyState icon={CheckCircle2} title="Nothing due right now" body="All caught up. Cards come back when spaced repetition says you’re about to forget them." action="Browse decks" onAction={() => router.replace('/study')} />
      </Screen>
    );
  }

  if (done) {
    const total = stats.again + stats.hard + stats.good + stats.easy;
    return (
      <Screen title="Session complete" back>
        <Celebrate trigger={total > 0 ? `session-${total}` : null} />
        <Card accent>
          <Row>
            <CheckCircle2 size={28} color={c.accent} />
            <T variant="h2">{total} reviews done</T>
          </Row>
          <Row wrap>
            {RATINGS.map((r) => (
              <Badge key={r} label={`${LABEL[r]} ${stats[r]}`} tone={r === 'again' ? 'danger' : r === 'hard' ? 'warning' : r === 'good' ? 'accent' : 'secondary'} />
            ))}
          </Row>
          {xp ? (
            <T variant="bodyStrong" tone="accent">
              +{xp} XP earned
            </T>
          ) : null}
          <T variant="small" tone="muted">
            Cards you found hard will come back sooner. Small daily sessions beat one long cram.
          </T>
        </Card>
        <Row wrap>
          <Button title="Done" onPress={() => router.back()} />
          <Button
            title="Review again"
            icon={RotateCcw}
            variant="secondary"
            onPress={() => {
              const q = buildQueue(deck, all === '1');
              setQueue(q);
              setIndex(0);
              setStats({ again: 0, hard: 0, good: 0, easy: 0 });
              relearned.current.clear();
              logged.current = false;
              started.current = Date.now();
            }}
          />
        </Row>
      </Screen>
    );
  }

  const deckTitle = getState().data.decks[card!.deckId]?.title ?? 'Deck';
  const intervals = previewIntervals(card!.srs);

  return (
    <Screen title="Review" subtitle={deckTitle} back>
      <Stack gap={space.sm}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small" tone="muted">
            Card {index + 1} of {queue.length}
          </T>
          {card!.srs.reps === 0 ? <Badge label="New" tone="secondary" /> : null}
        </Row>
        <ProgressBar value={index / queue.length} label="Session progress" />
      </Stack>

      <Pressable
        testID="flashcard"
        accessibilityRole="button"
        // No label: screen readers read the card itself (the question or answer text).
        accessibilityHint={Platform.OS === 'web' ? 'Space flips, keys 1 to 4 rate' : flipped ? 'Tap to see the question again' : 'Tap to reveal the answer'}
        onPress={() => setFlipped((f) => !f)}
        style={[styles.card, { backgroundColor: c.card, borderColor: flipped ? c.accent : c.border }]}>
        <T variant="caption" tone={flipped ? 'accent' : 'faint'} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
          {flipped ? 'Answer' : 'Question'}
        </T>
        <View style={{ width: '100%' }}>
          <Markdown source={flipped ? card!.back : card!.front} />
        </View>
        {!flipped ? (
          <T variant="small" tone="faint">
            Recall the answer, then tap to check
          </T>
        ) : null}
      </Pressable>

      {flipped ? (
        <View>
          <T variant="small" tone="muted" style={{ marginBottom: space.sm, textAlign: 'center' }}>
            How well did you remember?
          </T>
          <Row gap={space.sm}>
            {RATINGS.map((r) => (
              <Pressable
                key={r}
                testID={`rate-${r}`}
                accessibilityRole="button"
                accessibilityLabel={`${LABEL[r]}, next review in ${intervals[r]}`}
                onPress={() => rate(r)}
                style={({ pressed }) => [styles.rate, { borderColor: r === 'again' ? c.danger : r === 'hard' ? c.warning : r === 'good' ? c.accent : c.secondary, backgroundColor: pressed ? c.cardAlt : c.card }]}>
                <T variant="bodyStrong">{LABEL[r]}</T>
                <T variant="caption" tone="faint">
                  {intervals[r]}
                </T>
              </Pressable>
            ))}
          </Row>
        </View>
      ) : (
        <Button title="Show answer" icon={Layers} onPress={() => setFlipped(true)} testID="show-answer" />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 260, borderRadius: radius.xl, borderWidth: 2, padding: space.xl, alignItems: 'center', justifyContent: 'center', gap: space.md },
  rate: { flex: 1, minHeight: 64, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
