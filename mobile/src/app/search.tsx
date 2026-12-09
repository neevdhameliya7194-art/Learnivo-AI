import { searchAll, type SearchItem, type SearchKind } from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { FileText, Layers, ListChecks, MessageSquare, NotebookPen, Search as SearchIcon, SquareCheck } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useDeferredValue, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Card, Chip, EmptyState, Row, Screen, Stack, T } from '@/components/ui/core';
import { live, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space, type } from '@/theme/tokens';

const KINDS: { kind: SearchKind; label: string; icon: LucideIcon }[] = [
  { kind: 'note', label: 'Notes', icon: NotebookPen },
  { kind: 'card', label: 'Cards', icon: Layers },
  { kind: 'quiz', label: 'Quizzes', icon: ListChecks },
  { kind: 'document', label: 'Documents', icon: FileText },
  { kind: 'chat', label: 'Chats', icon: MessageSquare },
  { kind: 'task', label: 'Tasks', icon: SquareCheck },
];
const ICON = Object.fromEntries(KINDS.map((k) => [k.kind, k.icon])) as Record<SearchKind, LucideIcon>;
const KIND_LABEL: Record<SearchKind, string> = { note: 'Note', card: 'Flashcard', quiz: 'Quiz', document: 'Document', chat: 'Tutor chat', task: 'Task' };

/** Search everything on this device (ADR-148). Works offline; nothing is sent anywhere. */
export default function SearchScreen() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(params.q ?? '');
  const [only, setOnly] = useState<SearchKind | null>(null);
  const query = useDeferredValue(q);
  const data = useDb((s) => s.data);

  const items = useMemo(() => {
    const out: SearchItem[] = [];
    for (const n of live(data.notes)) out.push({ kind: 'note', key: `note:${n.id}`, title: n.title || 'Untitled note', text: n.body, route: `/note/${n.id}`, updatedAt: n.updatedAt });
    for (const card of live(data.cards)) {
      const deck = data.decks[card.deckId];
      if (!deck || deck.deletedAt) continue;
      out.push({ kind: 'card', key: `card:${card.id}`, title: card.front, text: card.back, route: `/deck/${deck.id}`, updatedAt: card.updatedAt, label: deck.title });
    }
    for (const quiz of live(data.quizzes)) {
      const text = quiz.questions.map((x) => [x.prompt, ...x.options, x.explanation].join(' ')).join('\n');
      out.push({ kind: 'quiz', key: `quiz:${quiz.id}`, title: quiz.title, text, route: `/quiz/${quiz.id}`, updatedAt: quiz.updatedAt });
    }
    for (const ch of live(data.chunks)) {
      const doc = data.documents[ch.documentId];
      if (!doc || doc.deletedAt) continue;
      out.push({ kind: 'document', key: `doc:${ch.id}`, title: doc.title, text: ch.text, route: `/document/${doc.id}?page=${ch.page}`, updatedAt: doc.updatedAt, label: `Page ${ch.page}` });
    }
    for (const m of live(data.messages)) {
      const conv = data.conversations[m.conversationId];
      if (!conv || conv.deletedAt || !m.content.trim()) continue;
      out.push({ kind: 'chat', key: `msg:${m.id}`, title: conv.title || 'Tutor chat', text: m.content, route: `/tutor?c=${conv.id}`, updatedAt: m.updatedAt, label: m.role === 'user' ? 'You asked' : 'Tutor answer' });
    }
    for (const t of live(data.tasks)) out.push({ kind: 'task', key: `task:${t.id}`, title: t.title, text: '', route: `/task?id=${t.id}`, updatedAt: t.updatedAt, label: t.done ? 'Done' : t.due ? `Due ${t.due}` : undefined });
    return out;
  }, [data]);

  const hits = useMemo(() => searchAll(items, query, 200), [items, query]);
  const counts = useMemo(() => {
    const m = new Map<SearchKind, number>();
    for (const h of hits) m.set(h.item.kind, (m.get(h.item.kind) ?? 0) + 1);
    return m;
  }, [hits]);
  // A filter whose kind has no results for the new words would hide everything (and its chip): show all instead.
  const active = only && counts.get(only) ? only : null;
  const shown = (active ? hits.filter((h) => h.item.kind === active) : hits).slice(0, 60);
  const typed = query.trim().length > 0;

  return (
    <Screen title="Search everything" back>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md }}>
        <SearchIcon size={18} color={c.textFaint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          autoFocus
          placeholder="Notes, cards, quizzes, documents, chats, tasks"
          placeholderTextColor={c.textFaint}
          accessibilityLabel="Search everything"
          returnKeyType="search"
          style={[type.body, { flex: 1, color: c.text, minHeight: 48 }]}
          testID="search-input"
        />
      </View>

      {typed && hits.length ? (
        <Row wrap>
          <Chip label={`All ${hits.length}`} selected={!active} onPress={() => setOnly(null)} />
          {KINDS.filter((k) => counts.get(k.kind)).map((k) => (
            <Chip key={k.kind} label={`${k.label} ${counts.get(k.kind)}`} icon={k.icon} selected={active === k.kind} onPress={() => setOnly(active === k.kind ? null : k.kind)} testID={`search-filter-${k.kind}`} />
          ))}
        </Row>
      ) : null}

      {!typed ? (
        <EmptyState icon={SearchIcon} title="Find anything you’ve saved" body="Search your notes, flashcards, quizzes, imported documents (by page), tutor chats and tasks. It works offline and stays on this device." />
      ) : !hits.length ? (
        <EmptyState icon={SearchIcon} title="Nothing found" body={`No saved material contains every word of “${query.trim()}”. Try fewer or different words.`} />
      ) : (
        <Stack gap={space.sm} testID="search-results">
          {shown.map((h) => {
            const Icon = ICON[h.item.kind];
            return (
              <Card key={h.item.key} onPress={() => router.push(h.item.route as never)} label={`${KIND_LABEL[h.item.kind]}: ${h.item.title}`} testID="search-hit">
                <Row style={{ alignItems: 'flex-start' }}>
                  <Icon size={18} color={c.accent} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="bodyStrong" numberOfLines={2}>
                      {h.item.title}
                    </T>
                    <T variant="caption" tone="faint">
                      {[KIND_LABEL[h.item.kind], h.item.label].filter(Boolean).join(' · ')}
                    </T>
                    {h.snippet ? <Highlighted text={h.snippet} marks={h.marks} /> : null}
                  </View>
                </Row>
              </Card>
            );
          })}
          {(active ? (counts.get(active) ?? 0) : hits.length) > shown.length ? (
            <T variant="small" tone="muted">
              Showing the best {shown.length}. Add another word to narrow it down.
            </T>
          ) : null}
        </Stack>
      )}
    </Screen>
  );
}

function Highlighted({ text, marks }: { text: string; marks: [number, number][] }) {
  const { c } = useTheme();
  const parts: { s: string; on: boolean }[] = [];
  let at = 0;
  for (const [s, e] of marks) {
    if (s > at) parts.push({ s: text.slice(at, s), on: false });
    parts.push({ s: text.slice(s, e), on: true });
    at = e;
  }
  if (at < text.length) parts.push({ s: text.slice(at), on: false });
  return (
    <T variant="small" tone="muted" numberOfLines={3}>
      {parts.map((p, i) =>
        p.on ? (
          <T key={i} variant="small" style={{ color: c.text, fontWeight: '700', backgroundColor: c.accentSoft }}>
            {p.s}
          </T>
        ) : (
          p.s
        ),
      )}
    </T>
  );
}
