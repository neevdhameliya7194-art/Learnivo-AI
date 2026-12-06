import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, ChevronLeft, ChevronRight, FileText, MessageSquare, Search, Sparkles, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Badge, Button, Card, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { deleteDocument, documentChunks, searchDocument } from '@/services/documents';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export default function DocumentScreen() {
  const { c } = useTheme();
  const { id, page } = useLocalSearchParams<{ id: string; page?: string }>();
  const doc = useRecord('documents', id);
  const chunkMap = useDb((s) => s.data.chunks);
  const chunks = useMemo(() => (doc ? documentChunks(doc.id) : []), [doc, chunkMap]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = useMemo(() => [...new Set(chunks.map((ch) => ch.page))].sort((a, b) => a - b), [chunks]);
  const [current, setCurrent] = useState(() => Number(page) || 1);
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');

  useEffect(() => {
    // Follow citation links that open this screen at a different page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (page && Number(page)) setCurrent(Number(page));
  }, [page]);

  const hits = useMemo(() => (doc && submitted ? searchDocument(doc.id, submitted, 8) : []), [doc, submitted]);

  if (!doc) {
    return (
      <Screen title="Document" back>
        <EmptyState icon={FileText} title="Document not found" body="Documents are stored on this device only. It may have been deleted or imported on another device." action="Import a document" onAction={() => router.replace('/import')} />
      </Screen>
    );
  }

  const pageIdx = Math.max(0, pages.indexOf(current));
  const shownPage = pages[pageIdx] ?? pages[0];
  const pageText = chunks
    .filter((ch) => ch.page === shownPage)
    .map((ch) => ch.text)
    .join('\n\n');

  return (
    <Screen title={doc.title} subtitle={`${doc.pageCount} page${doc.pageCount === 1 ? '' : 's'} · ${doc.kind.toUpperCase()} · stored on this device`} back>
      <Row wrap>
        {doc.demo ? <Badge label="Sample" tone="warning" /> : <Badge label="Private" tone="muted" />}
        {doc.scanned ? <Badge label="Little text found" tone="danger" /> : null}
      </Row>
      {doc.scanned ? (
        <Card style={{ borderColor: c.warning }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <AlertTriangle size={18} color={c.warning} />
            <T variant="small" style={{ flex: 1 }}>
              This looks like a scanned or image-only PDF. Learnivo can only use the text it found, so answers may say “not in the document”. Text recognition (OCR) for scans is planned; for now, paste the text in Import if you have it.
            </T>
          </Row>
        </Card>
      ) : null}
      <Row wrap>
        <Button title="Ask about it" icon={MessageSquare} onPress={() => router.push({ pathname: '/tutor', params: { doc: doc.id } })} testID="ask-document" />
        <Button title="Study pack" icon={Sparkles} variant="secondary" onPress={() => router.push({ pathname: '/create', params: { doc: doc.id } })} testID="document-study-pack" />
      </Row>

      <Stack gap={space.sm}>
        <Input value={query} onChangeText={setQuery} placeholder="Search inside this document" returnKeyType="search" onSubmitEditing={() => setSubmitted(query.trim())} accessibilityLabel="Search inside this document" />
        {submitted ? (
          hits.length ? (
            hits.map((h) => (
              <Pressable key={h.chunk.id} accessibilityRole="button" accessibilityLabel={`Go to page ${h.chunk.page}`} onPress={() => setCurrent(h.chunk.page)} style={({ pressed }) => [{ padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.cardAlt : c.card, gap: 4 }]}>
                <Row>
                  <Badge label={`p.${h.chunk.page}`} tone="secondary" />
                  <T variant="caption" tone="faint">
                    matches: {h.matchedTerms.slice(0, 5).join(', ')}
                  </T>
                </Row>
                <T variant="small" numberOfLines={3}>
                  {h.chunk.text}
                </T>
              </Pressable>
            ))
          ) : (
            <Row>
              <Search size={16} color={c.textFaint} />
              <T variant="small" tone="muted">
                No passage matches “{submitted}”.
              </T>
            </Row>
          )
        ) : null}
      </Stack>

      <SectionHeader title={`Page ${shownPage ?? '—'}`} />
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon={ChevronLeft} label="Previous page" disabled={pageIdx <= 0} onPress={() => setCurrent(pages[pageIdx - 1]!)} />
        <T variant="small" tone="muted">
          {pageIdx + 1} / {pages.length}
        </T>
        <IconButton icon={ChevronRight} label="Next page" disabled={pageIdx >= pages.length - 1} onPress={() => setCurrent(pages[pageIdx + 1]!)} />
      </Row>
      <Card>
        <T variant="body" selectable>
          {pageText || 'No text on this page.'}
        </T>
      </Card>
      <View style={{ height: space.md }} />
      <Button
        title="Delete document"
        icon={Trash2}
        variant="ghost"
        size="sm"
        onPress={async () => {
          if (await confirm('Delete document?', `${doc.title} and its search index will be removed from this device. Notes made from it stay.`, 'Delete', true)) {
            deleteDocument(doc.id);
            toast('Document deleted');
            router.back();
          }
        }}
      />
    </Screen>
  );
}
