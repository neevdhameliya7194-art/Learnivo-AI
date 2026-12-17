import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BookOpen, Copy, Download, Eye, GitFork, Headphones, Layers, ListChecks, Pencil, Pin, PinOff, Save, Share2, Square, TextCursorInput, Trash2 } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { toggleChecklistItem, wikiLinks, wordCount } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { OriginBadge } from '@/components/OriginBadge';
import { TryNext } from '@/components/TryNext';
import { NOTE_TEMPLATES } from '@/data/noteTemplates';
import { useCollection, useRecord } from '@/hooks/useCollection';
import { makeClozeDeck } from '@/services/cloze';
import { mindMapFromNote } from '@/services/mindmap';
import { speak, stopSpeaking, useSpeaking } from '@/services/speech';
import { markTried } from '@/services/toolUsage';
import { getState } from '@/stores/db';
import { space } from '@/theme/tokens';
import { exportTextFile, safeFileName, shareText } from '@/utils/exportFile';
import { relativeTime } from '@/utils/format';

/** “820 words · 4 min read” at about 200 words a minute, a typical pace for study text. */
function noteStats(body: string): string {
  const words = wordCount(body);
  return `${words} word${words === 1 ? '' : 's'} · ${Math.max(1, Math.ceil(words / 200))} min read`;
}

export default function NoteScreen() {
  const { id, title: titleParam, saved } = useLocalSearchParams<{ id: string; title?: string; saved?: string }>();
  const isNew = id === 'new';
  const note = useRecord('notes', isNew ? null : id);
  const doc = useRecord('documents', note?.source?.documentId);
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [editing, setEditing] = useState(isNew);
  const [title, setTitle] = useState(note?.title ?? titleParam ?? '');
  // Links between notes (ADR-174): [[Title]] opens that note; notes linking here are listed below.
  const allNotes = useCollection('notes');
  const linkedFrom = useMemo(() => {
    const me = note?.title.trim().toLowerCase();
    return me ? allNotes.filter((n) => n.id !== note!.id && wikiLinks(n.body).some((t) => t.toLowerCase() === me)) : [];
  }, [allNotes, note]);
  const openWiki = (target: string) => {
    const match = allNotes.find((n) => n.title.trim().toLowerCase() === target.toLowerCase());
    if (match) return router.push(`/note/${match.id}`);
    toast(`No note called “${target}” yet. Write it now.`, 'info');
    router.push({ pathname: '/note/[id]', params: { id: 'new', title: target } });
  };
  const [body, setBody] = useState(note?.body ?? '');
  const [subjectId, setSubjectId] = useState<string | null>(note?.subjectId ?? null);
  const [error, setError] = useState<string | null>(null);
  // "Try next" appears once the student has saved (a new note arrives here with saved=1).
  const [justSaved, setJustSaved] = useState(saved === '1');
  // Listen: the device reads the note aloud (nothing is sent anywhere); leaving the note stops it,
  // including opening another screen on top (the note stays mounted underneath, so this runs on blur).
  const speechId = `note:${note?.id ?? id}`;
  const listening = useSpeaking((s) => s.id === speechId);
  useFocusEffect(
    useCallback(
      () => () => {
        if (useSpeaking.getState().id === speechId) stopSpeaking();
      },
      [speechId],
    ),
  );

  if (!isNew && !note) {
    return (
      <Screen title="Note" back>
        <EmptyState icon={BookOpen} title="Note not found" body="It may have been deleted on this or another device." action="Back to Study" onAction={() => router.replace('/study')} />
      </Screen>
    );
  }

  const startEdit = () => {
    setTitle(note?.title ?? '');
    setBody(note?.body ?? '');
    setSubjectId(note?.subjectId ?? null);
    setEditing(true);
  };

  const save = () => {
    if (title.trim().length < 1) return setError('Add a title.');
    if (!body.trim()) return setError('The note is empty.');
    setError(null);
    markTried('notes');
    if (note) {
      getState().update('notes', note.id, { title: title.trim(), body, subjectId });
      setEditing(false);
      setJustSaved(true);
    } else {
      const n = getState().create('notes', { title: title.trim(), body, subjectId, origin: 'manual', topicName: null, provider: null, source: null });
      router.replace({ pathname: '/note/[id]', params: { id: n.id, saved: '1' } });
    }
    toast('Note saved', 'success');
  };

  return (
    <Screen
      title={editing ? (isNew ? 'New note' : 'Edit note') : note!.title}
      back
      right={
        !editing && note ? (
          <Row gap={0}>
            <IconButton icon={note.pinned ? PinOff : Pin} label={note.pinned ? 'Unpin note' : 'Pin note'} onPress={() => { getState().update('notes', note.id, { pinned: !note.pinned }); toast(note.pinned ? 'Unpinned' : 'Pinned to the top of your notes', 'success'); }} testID="note-pin" />
            <IconButton icon={Pencil} label="Edit note" onPress={startEdit} />
          </Row>
        ) : null
      }>
      {editing ? (
        <Stack>
          <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Deadlock conditions" error={error} testID="note-title" />
          {isNew && !body.trim() ? (
            <>
              <T variant="smallStrong">Start from a template</T>
              <Row wrap>
                {NOTE_TEMPLATES.map((t) => (
                  <Chip key={t.id} label={t.label} onPress={() => setBody(t.body)} testID={`note-template-${t.id}`} />
                ))}
              </Row>
            </>
          ) : null}
          <Input label="Note (Markdown supported)" value={body} onChangeText={setBody} multiline placeholder={'# Heading\n- bullet\n- [ ] a checklist item\n[[Another note]] links to it\n**bold**, `code`, $E=mc^2$'} style={{ minHeight: 260 }} testID="note-body" />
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
          <Row>
            <Button title="Save" icon={Save} onPress={save} style={{ flex: 1 }} testID="save-note" />
            {!isNew ? <Button title="Preview" icon={Eye} variant="secondary" onPress={() => setEditing(false)} /> : null}
          </Row>
        </Stack>
      ) : note ? (
        <Stack>
          <Row wrap>
            <OriginBadge origin={note.origin} provider={note.provider} demo={note.demo} />
            {note.subjectId ? <Badge label={getState().data.subjects[note.subjectId]?.name ?? 'Subject'} tone="muted" /> : null}
            <T variant="caption" tone="faint">
              Updated {relativeTime(note.updatedAt)}
            </T>
            <T variant="caption" tone="faint" testID="note-stats">
              {noteStats(note.body)}
            </T>
          </Row>
          <Row wrap>
            {listening ? (
              <Button title="Stop listening" icon={Square} size="sm" variant="secondary" onPress={stopSpeaking} testID="note-listen-stop" />
            ) : (
              <Button title="Listen" icon={Headphones} size="sm" variant="secondary" accessibilityHint="Reads the note aloud with your device’s voice" onPress={() => speak(speechId, `${note.title}. ${note.body}`)} testID="note-listen" />
            )}
          </Row>
          {note.origin === 'ai' || note.origin === 'tutor' ? (
            <T variant="caption" tone="faint">
              AI can make mistakes. Check formulas and facts against your textbook or lecturer.
            </T>
          ) : null}
          {doc ? (
            <Card onPress={() => router.push({ pathname: '/document/[id]', params: { id: doc.id, page: String(note.source?.pages[0] ?? 1) } })} label={`Open source ${doc.title}`}>
              <Row>
                <BookOpen size={18} color="#818CF8" />
                <T variant="small" style={{ flex: 1 }} numberOfLines={1}>
                  Source: {doc.title}
                  {note.source?.pages.length ? ` · pages ${[...new Set(note.source.pages)].slice(0, 8).join(', ')}` : ''}
                </T>
              </Row>
            </Card>
          ) : null}
          <Card>
            <Markdown
              source={note.body}
              onCitePress={doc ? (page) => router.push({ pathname: '/document/[id]', params: { id: doc.id, page: String(page) } }) : undefined}
              // Read the latest body, so two quick taps never undo each other.
              onToggleCheck={(line) => getState().update('notes', note.id, { body: toggleChecklistItem(getState().data.notes[note.id]?.body ?? note.body, line) })}
              onWikiPress={openWiki}
            />
          </Card>
          {justSaved ? <TryNext feature="note_saved" noteId={note.id} topic={note.title} /> : null}
          {linkedFrom.length ? (
            <View style={{ gap: space.xs }} testID="linked-from">
              <T variant="smallStrong">Linked from</T>
              <Row wrap>
                {linkedFrom.map((n) => (
                  <Chip key={n.id} label={n.title} onPress={() => router.push(`/note/${n.id}`)} />
                ))}
              </Row>
            </View>
          ) : null}
          <T variant="smallStrong">Next step</T>
          <Row wrap>
            <Button title="Make quiz" icon={ListChecks} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/create', params: { fromNote: note.id, kinds: 'quiz' } })} />
            <Button title="Make flashcards" icon={Layers} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/create', params: { fromNote: note.id, kinds: 'flashcards' } })} />
            <Button
              title="Fill-in-the-blank cards"
              icon={TextCursorInput}
              size="sm"
              variant="secondary"
              testID="note-cloze"
              onPress={() => {
                try {
                  const r = makeClozeDeck(note.id);
                  toast(r.added ? `${r.added} fill-in-the-blank cards made from your note (offline, not AI)` : 'These cards are already in the deck.', 'success');
                  router.push(`/deck/${r.deckId}`);
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Could not make cards', 'error');
                }
              }}
            />
            <Button
              title="Mind map"
              icon={GitFork}
              size="sm"
              variant="secondary"
              testID="note-mindmap"
              onPress={() => {
                try {
                  router.push(`/mindmap/${mindMapFromNote(note.id).id}`);
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Could not make a mind map', 'error');
                }
              }}
            />
          </Row>
          <View style={{ height: space.sm }} />
          <Row wrap>
            <Button
              title="Copy"
              icon={Copy}
              size="sm"
              variant="ghost"
              onPress={async () => {
                await Clipboard.setStringAsync(note.body);
                toast('Copied');
              }}
            />
            <Button
              title="Share"
              icon={Share2}
              size="sm"
              variant="ghost"
              testID="note-share"
              onPress={async () => {
                try {
                  if ((await shareText(note.title, `${note.title}\n\n${note.body}`)) === 'copied') toast('Copied. Paste it wherever you want to share it.');
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Sharing failed', 'error');
                }
              }}
            />
            <Button
              title="Export .md"
              icon={Download}
              size="sm"
              variant="ghost"
              onPress={async () => {
                try {
                  await exportTextFile(safeFileName(note.title, 'md'), `# ${note.title}\n\n${note.body}\n`, 'text/markdown');
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Export failed', 'error');
                }
              }}
            />
            <Button
              title="Delete"
              icon={Trash2}
              size="sm"
              variant="ghost"
              onPress={async () => {
                if (await confirm('Delete note?', note.title, 'Delete', true)) {
                  getState().remove('notes', note.id);
                  router.back();
                }
              }}
            />
          </Row>
        </Stack>
      ) : null}
    </Screen>
  );
}
