import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, ChevronLeft, ChevronRight, Cloud, FileText, MessageSquare, Radar, ScanText, Search, Sparkles, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Badge, Button, Card, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T, Toggle } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import type { HybridHit } from '@learnivo/shared';
import { useMeaningAvailable } from '@/hooks/useAiStatus';
import { useAuth } from '@/services/auth';
import { prepareMeaning, refreshMeaning, removeMeaning, searchDocumentSmart, useMeaning } from '@/services/meaning';
import { CLOUD_DOC_BYTES, cloudBytesUsed, CloudLimitError, deleteDocument, documentChunks, documentCloudBytes, setDocumentCloud } from '@/services/documents';
import { useDb, type Data } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Markdown } from '@/components/ui/Markdown';

/** Chunks keep one line per paragraph; restore paragraph breaks, keeping table rows together. */
function photoPageMarkdown(text: string): string {
  const lines = text.split('\n');
  return lines.map((l, i) => (i === 0 ? '' : l.trimStart().startsWith('|') && lines[i - 1]!.trimStart().startsWith('|') ? '\n' : '\n\n') + l).join('');
}

export default function DocumentScreen() {
  const { c } = useTheme();
  const { id, page } = useLocalSearchParams<{ id: string; page?: string }>();
  const doc = useRecord('documents', id);
  const chunkMap = useDb((s) => s.data.chunks);
  const docMap = useDb((s) => s.data.documents);
  const signedIn = useAuth((s) => !!s.session);
  const chunks = useMemo(() => (doc ? documentChunks(doc.id, chunkMap) : []), [doc, chunkMap]);
  const pages = useMemo(() => [...new Set(chunks.map((ch) => ch.page))].sort((a, b) => a - b), [chunks]);
  const [current, setCurrent] = useState(() => Number(page) || 1);
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [found, setFound] = useState<{ hits: HybridHit[]; meaning: boolean } | null>(null);
  const meaning = useMeaning((m) => (id ? m[id] : undefined));
  const meaningAvailable = useMeaningAvailable();

  useEffect(() => {
    if (id) void refreshMeaning(id);
  }, [id, chunkMap]);

  const runSearch = async () => {
    const q = query.trim();
    setSubmitted(q);
    setFound(null);
    if (!q || !doc) return;
    const r = await searchDocumentSmart(doc.id, q, 8);
    setFound(r);
  };

  useEffect(() => {
    // Follow citation links that open this screen at a different page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (page && Number(page)) setCurrent(Number(page));
  }, [page]);

  // Passed in explicitly: the React Compiler memoizes on what a function receives (ADR-029).
  const space_ = useMemo(() => {
    if (!doc) return { mine: 0, used: 0 };
    const data = { chunks: chunkMap, documents: docMap } as unknown as Data;
    return { mine: documentCloudBytes(doc.id, data), used: cloudBytesUsed(data) };
  }, [doc, chunkMap, docMap]);

  if (!doc) {
    return (
      <Screen title="Document" back>
        <EmptyState icon={FileText} title="Document not found" body="Documents stay on the device they were imported on, unless sync is switched on for them. It may have been deleted, or imported on another device." action="Import a document" onAction={() => router.replace('/import')} />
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
    <Screen title={doc.title} subtitle={`${doc.pageCount} page${doc.pageCount === 1 ? '' : 's'} · ${doc.kind === 'photos' ? 'from photos' : doc.kind.toUpperCase()} · ${doc.cloud ? 'synced to your devices' : 'stored on this device'}`} back>
      <Row wrap>
        {doc.demo ? <Badge label="Sample" tone="warning" /> : <Badge label="Private" tone="muted" />}
        {doc.scanned ? <Badge label="Little text found" tone="danger" /> : null}
        {doc.kind === 'photos' ? <Badge label="Text read by AI" tone="secondary" /> : null}
        {doc.cloud ? <Badge label="Synced" tone="secondary" /> : null}
      </Row>
      {doc.demo ? null : signedIn ? (
        <Card>
          <Row style={{ justifyContent: 'space-between', minHeight: 48, alignItems: 'flex-start' }}>
            <Cloud size={18} color={c.textMuted} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Keep on my other devices</T>
              <T variant="caption" tone="faint" testID="document-cloud-hint">
                {doc.cloud
                  ? `Its text is in your private cloud copy and on your other devices. Synced documents use ${mb(space_.used)} of your ${mb(CLOUD_DOC_BYTES)}.`
                  : `Only on this device. Switch on to sync its text (not the original file) to your private cloud copy and your other devices: about ${mb(space_.mine)} of your ${mb(CLOUD_DOC_BYTES)} (${mb(space_.used)} used).`}
              </T>
            </View>
            <Toggle
              label="Keep on my other devices"
              value={!!doc.cloud}
              testID="document-cloud"
              onValueChange={async (on) => {
                try {
                  if (!on && !(await confirm('Stop syncing this document?', 'Its text is removed from your cloud copy and from your other devices. It stays on this device.', 'Stop syncing', true))) return;
                  setDocumentCloud(doc.id, on);
                  toast(on ? 'Syncing to your other devices' : 'Now only on this device');
                } catch (e) {
                  toast(e instanceof CloudLimitError ? e.message : 'Could not change sync for this document', 'error');
                }
              }}
            />
          </Row>
        </Card>
      ) : (
        <T variant="caption" tone="faint">
          Stored on this device only. Sign in to keep documents on your other devices.
        </T>
      )}
      {doc.scanned || !chunks.length || (!meaningAvailable && !meaning?.ready) ? null : (
        <Card testID="meaning-card">
          <Row style={{ alignItems: 'flex-start' }}>
            <Radar size={18} color={c.textMuted} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Search by meaning</T>
              <T variant="caption" tone="faint" testID="meaning-hint">
                {meaning?.busy
                  ? `Preparing ${meaning.ready} of ${meaning.total} passages…`
                  : meaning?.ready && meaning.ready >= meaning.total
                    ? `On for this document on this device (${meaning.ready} passage${meaning.ready === 1 ? '' : 's'}). Search and the tutor also find passages that say the same thing in other words. Each question you ask is sent to Learnivo's server to be compared.`
                    : meaning?.ready
                      ? `${meaning.ready} of ${meaning.total} passages are ready. Continue to finish.`
                      : "Finds passages that say the same thing as your question in different words. To set it up, this document's text is sent once to Learnivo's server, which turns each passage into numbers and sends them back. The numbers stay on this device; the server keeps nothing and the text is not used to train AI."}
              </T>
            </View>
          </Row>
          <Row wrap>
            {meaning && meaning.ready >= meaning.total && meaning.total > 0 ? null : (
              <Button
                title={meaning?.ready ? 'Continue' : 'Set up'}
                variant="secondary"
                size="sm"
                loading={!!meaning?.busy}
                disabled={!!meaning?.busy || !meaningAvailable}
                onPress={async () => {
                  try {
                    await prepareMeaning(doc.id);
                    toast('Search by meaning is ready for this document', 'success');
                  } catch (e) {
                    toast(e instanceof Error ? e.message : 'Could not prepare this document', 'error');
                  }
                }}
                testID="meaning-setup"
              />
            )}
            {meaning?.ready && !meaning.busy ? (
              <Button
                title="Turn off"
                variant="ghost"
                size="sm"
                onPress={async () => {
                  await removeMeaning(doc.id);
                  setFound(null);
                  setSubmitted('');
                  toast('Search by meaning removed from this device');
                }}
                testID="meaning-remove"
              />
            ) : null}
          </Row>
        </Card>
      )}
      {doc.kind === 'photos' ? (
        <Card>
          <Row style={{ alignItems: 'flex-start' }}>
            <ScanText size={18} color={c.secondary} />
            <T variant="small" tone="muted" style={{ flex: 1 }} testID="document-ai-read">
              This text was read by AI from your photos. It can misread words, numbers and formulas, so check anything important against the paper. Pages it could not read are left empty.
            </T>
          </Row>
        </Card>
      ) : null}
      {doc.scanned ? (
        <Card style={{ borderColor: c.warning }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <AlertTriangle size={18} color={c.warning} />
            <T variant="small" style={{ flex: 1 }}>
              This looks like a scanned or image-only PDF. Learnivo can only use the text it found, so answers may say “not in the document”. To use it fully, photograph the pages with Scan pages: the AI reads the text page by page.
            </T>
          </Row>
          <Button title="Scan pages" icon={ScanText} variant="secondary" onPress={() => router.push('/scan-pages')} testID="document-scan-pages" />
        </Card>
      ) : null}
      <Row wrap>
        <Button title="Ask about it" icon={MessageSquare} onPress={() => router.push({ pathname: '/tutor', params: { doc: doc.id } })} testID="ask-document" />
        <Button title="Study pack" icon={Sparkles} variant="secondary" onPress={() => router.push({ pathname: '/create', params: { doc: doc.id } })} testID="document-study-pack" />
      </Row>

      <Stack gap={space.sm}>
        <Input value={query} onChangeText={setQuery} placeholder="Search inside this document" returnKeyType="search" onSubmitEditing={() => void runSearch()} accessibilityLabel="Search inside this document" />
        {submitted && found ? (
          found.hits.length ? (
            found.hits.map((h) => (
              <Pressable key={h.chunk.id} accessibilityRole="button" accessibilityHint={`Opens page ${h.chunk.page}`} testID="search-hit" onPress={() => setCurrent(h.chunk.page)} style={({ pressed }) => [{ padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.cardAlt : c.card, gap: 4 }]}>
                <Row>
                  <Badge label={`p.${h.chunk.page}`} tone="secondary" />
                  <T variant="caption" tone="faint" testID="search-hit-why">
                    {h.matchedTerms.length ? `matches: ${h.matchedTerms.slice(0, 5).join(', ')}` : 'similar meaning'}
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
                No passage matches “{submitted}”{found.meaning ? ', by words or by meaning' : ''}.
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
        {doc.kind === 'photos' && pageText ? (
          // Read from photos as Markdown with LaTeX: show headings, lists, tables and typeset maths.
          <Markdown source={photoPageMarkdown(pageText)} />
        ) : (
          <T variant="body" selectable>
            {pageText || 'No text on this page.'}
          </T>
        )}
      </Card>
      <View style={{ height: space.md }} />
      <Button
        title={doc.cloud ? 'Delete document from all devices' : 'Delete document'}
        icon={Trash2}
        variant="ghost"
        size="sm"
        onPress={async () => {
          if (await confirm('Delete document?', `${doc.title} and its search index will be removed from ${doc.cloud ? 'this device, your other devices and your cloud copy' : 'this device'}. Notes made from it stay.`, 'Delete', true)) {
            deleteDocument(doc.id);
            toast('Document deleted');
            router.back();
          }
        }}
      />
    </Screen>
  );
}

function mb(bytes: number): string {
  return bytes < 100 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}
