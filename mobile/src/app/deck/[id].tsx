import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, ArrowLeftRight, Download, FileUp, Flame, Layers, Pause, Pencil, Play, Plus, Save, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { isDueOn, isLeech, leechAdvice, LEECH_LAPSES, newSrsState, recallRate, reversedCards } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { Sheet } from '@/components/ui/Sheet';
import { OriginBadge } from '@/components/OriginBadge';
import { useCollection, useRecord } from '@/hooks/useCollection';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import type { Card as FlashCard } from '@/types/models';
import { parseCardLines } from '@/utils/cards';
import { exportTextFile, safeFileName } from '@/utils/exportFile';

export default function DeckScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const deck = useRecord('decks', isNew ? null : id);
  const tz = useDb((s) => s.profile.timeZone);
  const cards = useCollection('cards', { filter: (x) => x.deckId === id, sort: (a, b) => a.createdAt.localeCompare(b.createdAt) }, [id]);
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [editCard, setEditCard] = useState<FlashCard | 'new' | null>(null);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  const [renaming, setRenaming] = useState(false);
  const due = useMemo(() => cards.filter((x) => !x.suspended && isDueOn(x.srs, new Date(), tz)).length, [cards, tz]);
  // Cards forgotten again and again (ADR-161): shown with a fix, and filterable.
  const leeches = useMemo(() => cards.filter((x) => !x.suspended && isLeech(x.srs)), [cards]);
  const [onlyLeeches, setOnlyLeeches] = useState(false);
  const reviews = useCollection('reviews', { filter: (r) => r.deckId === id }, [id]);
  const recall = useMemo(() => recallRate(reviews, new Date()), [reviews]);
  // Search within a bigger deck (ADR-176): every word must appear on the front or back.
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (onlyLeeches && leeches.length ? leeches : cards).filter((x) => !words.length || words.every((w) => `${x.front}\n${x.back}`.toLowerCase().includes(w)));

  if (isNew) {
    return (
      <Screen title="New deck" back>
        <Stack>
          <Input label="Deck name" value={title} onChangeText={setTitle} placeholder="e.g. Computer Networks — OSI layers" autoFocus testID="deck-title" />
          {subjects.length ? (
            <>
              <T variant="smallStrong">Subject</T>
              <Row wrap>
                <Chip label="None" selected={!subjectId} onPress={() => setSubjectId(null)} />
                {subjects.map((s) => (
                  <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />
                ))}
              </Row>
            </>
          ) : null}
          <Button
            title="Create deck"
            icon={Plus}
            testID="create-deck"
            onPress={() => {
              if (title.trim().length < 2) return toast('Give the deck a name', 'error');
              const d = getState().create('decks', { title: title.trim(), subjectId, topicName: title.trim(), origin: 'manual', sourceDocId: null });
              router.replace(`/deck/${d.id}`);
            }}
          />
          <T variant="small" tone="muted">
            Tip: you can also generate a deck from a topic or document with AI (or offline extraction) in the Create tool.
          </T>
        </Stack>
      </Screen>
    );
  }

  if (!deck) {
    return (
      <Screen title="Deck" back>
        <EmptyState icon={Layers} title="Deck not found" action="Back to Study" onAction={() => router.replace('/study')} />
      </Screen>
    );
  }

  const openCard = (card: FlashCard | 'new') => {
    setFront(card === 'new' ? '' : card.front);
    setBack(card === 'new' ? '' : card.back);
    setEditCard(card);
  };

  // Back-to-front copies of short-answer cards (ADR-156); running it again adds nothing.
  const addReversed = () => {
    const add = reversedCards(cards);
    if (!add.length) return toast('Every short-answer card already has its reverse');
    const now = new Date();
    for (const c of add) getState().create('cards', { deckId: deck.id, front: c.front, back: c.back, srs: newSrsState(now) });
    toast(`Added ${add.length} reversed card${add.length === 1 ? '' : 's'}`, 'success');
  };

  const saveCard = () => {
    if (!front.trim() || !back.trim()) return toast('Both sides need text', 'error');
    if (editCard === 'new') getState().create('cards', { deckId: deck.id, front: front.trim(), back: back.trim(), srs: newSrsState(new Date()) });
    else if (editCard) getState().update('cards', editCard.id, { front: front.trim(), back: back.trim() });
    setEditCard(null);
  };

  return (
    <Screen title={deck.title} subtitle={`${cards.length} cards · ${due} due now`} back right={<IconButton icon={Pencil} label="Rename deck" onPress={() => { setTitle(deck.title); setRenaming(true); }} />}>
      <Row wrap>
        <OriginBadge origin={deck.origin} demo={deck.demo} />
        {recall ? <Badge label={`Recall ${recall.percent}% · last 30 days`} tone={recall.percent >= 85 ? 'accent' : recall.percent >= 70 ? 'muted' : 'warning'} /> : null}
      </Row>
      <Row wrap>
        <Button title={due ? `Review ${due} due` : 'Practice all'} icon={Play} disabled={!cards.length} onPress={() => router.push({ pathname: '/review', params: { deck: deck.id, all: due ? '0' : '1' } })} testID="review-deck" />
        <Button title="Add card" icon={Plus} variant="secondary" onPress={() => openCard('new')} testID="add-card" />
        <Button title="Import lines" icon={FileUp} variant="secondary" onPress={() => setImporting(true)} />
        {cards.filter((x) => !x.suspended && (x.srs.reps > 0 || x.srs.lapses > 0)).length >= 5 ? (
          <Button title="Practise hardest" icon={Flame} variant="secondary" onPress={() => router.push({ pathname: '/review', params: { deck: deck.id, hardest: '1' } })} testID="practise-hardest" />
        ) : null}
        {cards.length ? <Button title="Add reversed cards" icon={ArrowLeftRight} variant="secondary" onPress={addReversed} testID="add-reversed" /> : null}
      </Row>

      <SectionHeader title="Cards" />
      {cards.length > 10 ? <Input value={query} onChangeText={setQuery} placeholder={`Search ${cards.length} cards`} accessibilityLabel="Search cards in this deck" testID="deck-search" /> : null}
      {words.length && !shown.length ? (
        <T variant="small" tone="muted">
          No cards match “{query.trim()}”.
        </T>
      ) : null}
      {leeches.length ? (
        <Card style={{ borderColor: c.warning }} testID="leech-summary">
          <Row>
            <AlertTriangle size={18} color={c.warning} />
            <T variant="bodyStrong" style={{ flex: 1 }}>
              {leeches.length} card{leeches.length === 1 ? ' keeps' : 's keep'} slipping
            </T>
          </Row>
          <T variant="small" tone="muted">
            Forgotten {LEECH_LAPSES} or more times. More reviews rarely help; rewriting or splitting the card usually does. Each one shows a suggestion, or pause a card to skip it for now.
          </T>
          <Row>
            <Chip label="All cards" selected={!onlyLeeches} onPress={() => setOnlyLeeches(false)} />
            <Chip label="Only these" selected={onlyLeeches} onPress={() => setOnlyLeeches(true)} testID="leech-filter" />
          </Row>
        </Card>
      ) : null}
      {cards.length ? (
        <Stack gap={space.sm}>
          {shown.map((card) => (
            <Pressable key={card.id} accessibilityRole="button" accessibilityHint="Opens the card to edit" onPress={() => openCard(card)} style={({ pressed }) => [{ borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, padding: space.md, backgroundColor: pressed ? c.cardAlt : c.card, gap: 4 }]}>
              <T variant="bodyStrong" numberOfLines={2}>
                {card.front}
              </T>
              <T variant="small" tone="muted" numberOfLines={2}>
                {card.back}
              </T>
              <Row gap={6}>
                {card.suspended ? <Badge label="Paused" tone="muted" /> : isDueOn(card.srs, new Date(), tz) ? <Badge label="Due" tone="accent" /> : <Badge label={`Next: ${new Date(card.srs.due).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`} tone="muted" />}
                {card.srs.reps ? <Badge label={`${card.srs.reps} reviews`} tone="muted" /> : <Badge label="New" tone="secondary" />}
                {!card.suspended && isLeech(card.srs) ? <Badge label={`Forgotten ${card.srs.lapses} times`} tone="warning" /> : null}
              </Row>
              {!card.suspended && isLeech(card.srs) ? (
                <T variant="caption" tone="muted" testID="leech-advice">
                  {leechAdvice(card.front, card.back)}
                </T>
              ) : null}
            </Pressable>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={Layers} title="No cards yet" body="Add cards one by one or paste many lines like “TCP :: reliable, connection-oriented transport”." action="Add a card" onAction={() => openCard('new')} />
      )}

      <Row wrap style={{ marginTop: space.md }}>
        <Button
          title="Export CSV"
          icon={Download}
          size="sm"
          variant="ghost"
          disabled={!cards.length}
          onPress={async () => {
            const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
            const csv = ['front,back', ...cards.map((x) => `${esc(x.front)},${esc(x.back)}`)].join('\n');
            try {
              await exportTextFile(safeFileName(deck.title, 'csv'), csv, 'text/csv');
            } catch (e) {
              toast(e instanceof Error ? e.message : 'Export failed', 'error');
            }
          }}
        />
        <Button
          title="Delete deck"
          icon={Trash2}
          size="sm"
          variant="ghost"
          onPress={async () => {
            if (await confirm('Delete deck?', `${deck.title} and its ${cards.length} cards will be deleted.`, 'Delete', true)) {
              const s = getState();
              cards.forEach((x) => s.remove('cards', x.id));
              s.remove('decks', deck.id);
              router.back();
            }
          }}
        />
      </Row>

      <Sheet visible={!!editCard} title={editCard === 'new' ? 'New card' : 'Edit card'} onClose={() => setEditCard(null)}>
        <Input label="Front (question / term)" value={front} onChangeText={setFront} multiline style={{ minHeight: 80 }} testID="card-front" />
        <Input label="Back (answer)" value={back} onChangeText={setBack} multiline style={{ minHeight: 110 }} testID="card-back" />
        <Button title="Save card" icon={Save} onPress={saveCard} testID="save-card" />
        {editCard && editCard !== 'new' ? (
          <Button
            title={editCard.suspended ? 'Resume card' : 'Pause card'}
            icon={editCard.suspended ? Play : Pause}
            variant="secondary"
            testID="pause-card"
            onPress={() => {
              getState().update('cards', editCard.id, { suspended: !editCard.suspended });
              toast(editCard.suspended ? 'Card resumed: it comes back in reviews' : 'Card paused: it won’t come up in reviews until you resume it', 'success');
              setEditCard(null);
            }}
          />
        ) : null}
        {editCard && editCard !== 'new' ? (
          <Button
            title="Delete card"
            icon={Trash2}
            variant="danger"
            onPress={() => {
              getState().remove('cards', editCard.id);
              setEditCard(null);
            }}
          />
        ) : null}
      </Sheet>

      <Sheet visible={importing} title="Import cards from lines" onClose={() => setImporting(false)}>
        <T variant="small" tone="muted">
          One card per line. Use “front :: back”, a tab, or “Term: meaning”. Duplicates are skipped.
        </T>
        <Input value={importText} onChangeText={setImportText} multiline placeholder={'Deadlock :: a set of processes each waiting for a resource held by another\nThrashing: excessive paging that stalls useful work'} style={{ minHeight: 180 }} />
        <Button
          title={`Add ${parseCardLines(importText).length} cards`}
          icon={FileUp}
          disabled={!parseCardLines(importText).length}
          onPress={() => {
            const existing = new Set(cards.map((x) => x.front.toLowerCase()));
            const fresh = parseCardLines(importText).filter((x) => !existing.has(x.front.toLowerCase()));
            getState().createMany('cards', fresh.map((x) => ({ deckId: deck.id, ...x, srs: newSrsState(new Date()) })));
            toast(`${fresh.length} cards added`, 'success');
            setImportText('');
            setImporting(false);
          }}
        />
      </Sheet>

      <Sheet visible={renaming} title="Rename deck" onClose={() => setRenaming(false)}>
        <Input label="Deck name" value={title} onChangeText={setTitle} />
        <View style={{ height: space.xs }} />
        <Button
          title="Save"
          onPress={() => {
            if (title.trim().length >= 2) getState().update('decks', deck.id, { title: title.trim() });
            setRenaming(false);
          }}
        />
      </Sheet>
    </Screen>
  );
}
