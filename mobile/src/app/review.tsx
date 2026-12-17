import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Layers, RotateCcw, Undo2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { checkTypedAnswer, hardestFirst, previewIntervals, RATINGS, type Rating, type TypedAnswerResult } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, Input, ProgressBar, Row, Screen, Stack, T } from '@/components/ui/core';
import { toast, xpToast } from '@/components/ui/feedback';
import { GradientFill } from '@/components/ui/Gradient';
import { Celebrate, NATIVE_DRIVER } from '@/components/ui/motion';
import { Markdown } from '@/components/ui/Markdown';
import { TryNext } from '@/components/TryNext';
import { dueCards, logSession, reviewCardAction, undoReview, type ReviewUndo } from '@/services/learning';
import { markTried } from '@/services/toolUsage';
import { getState, live, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import type { Card as FlashCard } from '@/types/models';

const LABEL: Record<Rating, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };

function buildQueue(deckId?: string, all?: boolean, hardest?: boolean): FlashCard[] {
  const s = getState();
  // Practise hardest (ADR-172): the deck's 20 lowest-ease reviewed cards, due or not.
  if (hardest && deckId) return hardestFirst(live(s.data.cards).filter((c) => c.deckId === deckId && !c.suspended));
  let list = all && deckId ? live(s.data.cards).filter((c) => c.deckId === deckId && !c.suspended) : dueCards();
  if (deckId) list = list.filter((c) => c.deckId === deckId);
  // New cards last, then oldest-due first; cap a session at 50 so it stays short.
  return list.sort((a, b) => (a.srs.reps === 0 ? 1 : 0) - (b.srs.reps === 0 ? 1 : 0) || a.srs.due.localeCompare(b.srs.due)).slice(0, 50);
}

export default function Review() {
  const { c, reducedMotion } = useTheme();
  const { deck, all, hardest } = useLocalSearchParams<{ deck?: string; all?: string; hardest?: string }>();
  const [queue, setQueue] = useState<FlashCard[]>(() => buildQueue(deck, all === '1', hardest === '1'));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  // Each side turns in like a real card (skipped with Reduce motion).
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) return;
    turn.setValue(1);
    const a = Animated.spring(turn, { toValue: 0, useNativeDriver: NATIVE_DRIVER, speed: 16, bounciness: 4 });
    a.start();
    return () => a.stop();
  }, [flipped, reducedMotion, turn]);
  const [stats, setStats] = useState<Record<Rating, number>>({ again: 0, hard: 0, good: 0, easy: 0 });
  const [xp, setXp] = useState(0);
  // Undo the last rating (ADR-165): one step back, restoring queue position and counts.
  const [last, setLast] = useState<{ undo: ReviewUndo; rating: Rating; index: number; queueLength: number; relearnAdded: boolean } | null>(null);
  // Type the answer first (ADR-167): optional, remembered on this device.
  const typeAnswers = useDb((s) => !!s.settings.typeAnswers);
  const [typed, setTyped] = useState('');
  const [typedResult, setTypedResult] = useState<TypedAnswerResult | null>(null);
  const relearned = useRef(new Set<string>());
  // The first card rated Again or Hard: "Try next" offers to visualize its topic.
  const [hardTopic, setHardTopic] = useState<string | null>(null);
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
    if (rating === 'again' || rating === 'hard') setHardTopic((t) => t ?? fresh.front);
    const relearnAdded = rating === 'again' && !relearned.current.has(card.id);
    if (relearnAdded) {
      relearned.current.add(card.id);
      setQueue((q) => [...q, { ...fresh, srs: res.srs }]);
    }
    setLast({ undo: res.undo, rating, index, queueLength: queue.length, relearnAdded });
    setTyped('');
    setTypedResult(null);
    setFlipped(false);
    setIndex((i) => i + 1);
  };

  const checkTyped = () => {
    if (!card) return;
    setTypedResult(typed.trim() ? checkTypedAnswer(typed, card.back) : null);
    setFlipped(true);
  };

  const undo = () => {
    if (!last) return;
    undoReview(last.undo);
    setStats((s) => ({ ...s, [last.rating]: Math.max(0, s[last.rating] - 1) }));
    if (last.relearnAdded) {
      relearned.current.delete(last.undo.cardId);
      setQueue((q) => q.slice(0, last.queueLength));
    }
    setIndex(last.index);
    setTypedResult(null);
    setFlipped(true);
    setLast(null);
    toast('Last rating undone', 'success');
  };

  useEffect(() => {
    if (done && !logged.current) {
      logged.current = true;
      markTried('flashcards');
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
      else if (e.key === 'z' || e.key === 'u') undo();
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
          {last ? <Button title={`Undo “${LABEL[last.rating]}”`} icon={Undo2} variant="ghost" onPress={undo} testID="undo-review" /> : null}
          <Button
            title="Review again"
            icon={RotateCcw}
            variant="secondary"
            onPress={() => {
              const q = buildQueue(deck, all === '1', hardest === '1');
              setQueue(q);
              setIndex(0);
              setStats({ again: 0, hard: 0, good: 0, easy: 0 });
              setLast(null);
              relearned.current.clear();
              setHardTopic(null);
              logged.current = false;
              started.current = Date.now();
            }}
          />
        </Row>
        {total > 0 ? <TryNext feature="review_done" topic={hardTopic ?? getState().data.decks[queue[0]?.deckId ?? '']?.title} /> : null}
      </Screen>
    );
  }

  const deckTitle = getState().data.decks[card!.deckId]?.title ?? 'Deck';
  const intervals = previewIntervals(card!.srs);

  return (
    <Screen title={hardest === '1' ? 'Hardest cards' : 'Review'} subtitle={deckTitle} back>
      <Stack gap={space.sm}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small" tone="muted">
            Card {index + 1} of {queue.length}
          </T>
          {card!.srs.reps === 0 ? <Badge label="New" tone="secondary" /> : null}
        </Row>
        <ProgressBar value={index / queue.length} label="Session progress" />
        <Row>
          <Chip label="Type answers" selected={typeAnswers} onPress={() => getState().setSettings({ typeAnswers: !typeAnswers })} testID="type-answers" />
        </Row>
      </Stack>

      <Animated.View style={{ transform: [{ perspective: 1000 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }}>
      <Pressable
        testID="flashcard"
        accessibilityRole="button"
        // No label: screen readers read the card itself (the question or answer text).
        accessibilityHint={Platform.OS === 'web' ? 'Space flips, keys 1 to 4 rate, Z undoes' : flipped ? 'Tap to see the question again' : 'Tap to reveal the answer'}
        onPress={() => setFlipped((f) => !f)}
        style={[styles.card, { backgroundColor: c.card, borderColor: flipped ? c.accent : c.border }]}>
        {/* A soft glow in the corner: indigo on the question side, teal on the answer side. */}
        <GradientFill colors={[c.card, c.card]} glows={[{ color: flipped ? c.accent : c.secondary, x: '100%', y: '0%', r: '85%', opacity: 0.2 }, { color: c.accent, x: '0%', y: '100%', r: '60%', opacity: 0.08 }]} />
        <View style={styles.cardBody}>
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
        </View>
      </Pressable>
      </Animated.View>

      {flipped && typedResult ? (
        <Card style={{ borderColor: typedResult.match === 'miss' ? c.danger : typedResult.match === 'partial' ? c.warning : c.accent }} testID="typed-result">
          <T variant="bodyStrong">
            {typedResult.match === 'exact' ? 'Exactly right' : typedResult.match === 'close' ? 'Right, with small differences' : typedResult.match === 'partial' ? `Partly right: ${Math.round(typedResult.coverage * 100)}% of the key words` : 'Not quite'}
          </T>
          <T variant="small" tone="muted">
            You typed: {typed.trim()}
          </T>
          <T variant="caption" tone="faint">
            Compared word by word, so a correct answer in different words can score low. You decide the rating.
          </T>
        </Card>
      ) : null}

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
                // No label: the button reads its own text (rating, interval, "Suggested").
                accessibilityHint={`Next review in ${intervals[r]}`}
                onPress={() => rate(r)}
                style={({ pressed }) => [styles.rate, { borderColor: r === 'again' ? c.danger : r === 'hard' ? c.warning : r === 'good' ? c.accent : c.secondary, backgroundColor: pressed ? c.cardAlt : c.card }]}>
                <T variant="bodyStrong">{LABEL[r]}</T>
                <T variant="caption" tone="faint">
                  {intervals[r]}
                </T>
                {typedResult?.suggested === r ? (
                  <T variant="caption" tone="accent" testID="suggested-rating">
                    Suggested
                  </T>
                ) : null}
              </Pressable>
            ))}
          </Row>
        </View>
      ) : typeAnswers ? (
        <Stack gap={space.sm}>
          <Input label="Your answer" value={typed} onChangeText={setTyped} onSubmitEditing={checkTyped} returnKeyType="done" autoCapitalize="none" placeholder="Type what you remember" testID="typed-answer" />
          <Button title={typed.trim() ? 'Check answer' : 'Show answer'} icon={Layers} onPress={checkTyped} testID="show-answer" />
        </Stack>
      ) : (
        <Button title="Show answer" icon={Layers} onPress={() => setFlipped(true)} testID="show-answer" />
      )}
      {last ? (
        <Row style={{ justifyContent: 'center' }}>
          <Button title={`Undo “${LABEL[last.rating]}”`} icon={Undo2} size="sm" variant="ghost" onPress={undo} testID="undo-review" />
        </Row>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 260, borderRadius: radius.xl, borderWidth: 2, padding: space.xl, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardBody: { width: '100%', alignItems: 'center', gap: space.md },
  rate: { flex: 1, minHeight: 64, borderRadius: radius.lg, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
