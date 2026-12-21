import { router } from 'expo-router';
import { BookOpenCheck, Eye, Layers, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { stageOf, STAGES } from '@learnivo/shared';
import { DECK_LIBRARY, LIBRARY_SUBJECTS, libraryFor, type LibraryDeck } from '@learnivo/shared/src/deckLibrary';
import { Badge, Button, Card, Chip, Row, Screen, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { Sheet } from '@/components/ui/Sheet';
import { useCollection } from '@/hooks/useCollection';
import { addedLibraryDecks, addLibraryDeck } from '@/services/deckLibrary';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const PREVIEW_CARDS = 8;

/** Ready-made decks: curated, original flashcards that work offline; adding one makes it the student's own deck. */
export default function DeckLibraryScreen() {
  const { c } = useTheme();
  const stage = useDb((s) => stageOf(s.profile));
  const decks = useCollection('decks');
  const added = useMemo(() => addedLibraryDecks(decks), [decks]);
  const [subject, setSubject] = useState<string | null>(null);
  const [preview, setPreview] = useState<LibraryDeck | null>(null);
  const list = useMemo(() => libraryFor(stage, subject), [stage, subject]);
  const stageLabel = STAGES.find((s) => s.id === stage)?.label ?? 'your stage';
  const forStage = (d: LibraryDeck) => d.stages.includes(stage);

  const add = (d: LibraryDeck) => {
    try {
      const r = addLibraryDeck(d.id);
      setPreview(null);
      if (r.existing) {
        router.push(`/deck/${r.deck.id}`);
        return;
      }
      toast(`Added “${d.title}”: ${r.added} cards ready to review`, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add the deck', 'error');
    }
  };
  const open = (deckId: string) => {
    setPreview(null);
    router.push(`/deck/${deckId}`);
  };

  return (
    <Screen title="Ready-made decks" subtitle={`${DECK_LIBRARY.length} free decks · work offline`} back>
      <Card accent>
        <Row style={{ alignItems: 'flex-start' }}>
          <BookOpenCheck size={20} color={c.accent} />
          <T variant="small" style={{ flex: 1 }}>
            Flashcards written and checked for Learnivo, from Class 9 science to DBMS. Add one and it becomes your own deck: review it with spaced repetition, edit any card, or delete it.
          </T>
        </Row>
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <Chip label="All subjects" selected={!subject} onPress={() => setSubject(null)} testID="library-subject-all" />
        {LIBRARY_SUBJECTS.map((s) => (
          <Chip key={s} label={s} selected={subject === s} onPress={() => setSubject(s)} testID={`library-subject-${s.toLowerCase().replace(/\s+/g, '-')}`} />
        ))}
      </ScrollView>
      <T variant="caption" tone="faint">
        Decks for {stageLabel} come first. You can change your stage in Profile.
      </T>

      <Stack>
        {list.map((d) => {
          const mine = added.get(d.id);
          return (
            <Card key={d.id} testID={`library-deck-${d.id}`}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="h3">{d.title}</T>
                  <T variant="caption" tone="faint">
                    {d.subject} · {d.cards.length} cards
                  </T>
                </View>
                {mine ? <Badge label="In your decks" tone="accent" /> : forStage(d) ? <Badge label={`For ${stageLabel}`} tone="secondary" /> : null}
              </Row>
              <T variant="small" tone="muted">
                {d.description}
              </T>
              <Row wrap gap={space.xs}>
                <Button title="Preview" icon={Eye} size="sm" variant="secondary" accessibilityLabel={`Preview ${d.title}`} onPress={() => setPreview(d)} testID={`library-preview-${d.id}`} />
                {mine ? (
                  <Button title="Open" icon={Layers} size="sm" accessibilityLabel={`Open ${d.title}`} onPress={() => open(mine)} testID={`library-open-${d.id}`} />
                ) : (
                  <Button title="Add to my decks" icon={Plus} size="sm" accessibilityLabel={`Add to my decks: ${d.title}`} onPress={() => add(d)} testID={`library-add-${d.id}`} />
                )}
              </Row>
            </Card>
          );
        })}
      </Stack>

      <Sheet visible={!!preview} title={preview?.title ?? 'Preview'} onClose={() => setPreview(null)}>
        {preview ? (
          <Stack gap={space.sm}>
            <T variant="small" tone="muted">
              {preview.subject} · {preview.cards.length} cards. The first {Math.min(PREVIEW_CARDS, preview.cards.length)}:
            </T>
            {preview.cards.slice(0, PREVIEW_CARDS).map((card) => (
              <View key={card.front} style={{ borderLeftWidth: 3, borderColor: c.accent, paddingLeft: space.sm, gap: 2 }}>
                <T variant="smallStrong">{card.front}</T>
                <T variant="small" tone="muted">
                  {card.back}
                </T>
              </View>
            ))}
            {added.get(preview.id) ? (
              <Button title="Open my copy" icon={Layers} onPress={() => open(added.get(preview.id)!)} testID="library-preview-open" />
            ) : (
              <Button title={`Add all ${preview.cards.length} cards to my decks`} icon={Plus} onPress={() => add(preview)} testID="library-preview-add" />
            )}
          </Stack>
        ) : null}
      </Sheet>
    </Screen>
  );
}
