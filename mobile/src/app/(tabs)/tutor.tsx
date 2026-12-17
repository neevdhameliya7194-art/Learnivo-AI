import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowUpRight, Check, Copy, FileText, Flag, History, Layers, MessageCircle, MessageSquarePlus, NotebookPen, RotateCcw, Send, SlidersHorizontal, Sparkles, Square, Trash2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { TutorMode } from '@learnivo/shared';
import { Ambient, Badge, Button, Card, Chip, EmptyState, IconButton, Row, Segmented, Stack, T } from '@/components/ui/core';
import { KeyboardAvoider } from '@/components/ui/keyboard';
import { useDockSpace } from '@/hooks/useDockSpace';
import { GradientFill } from '@/components/ui/Gradient';
import { FadeIn } from '@/components/ui/motion';
import { confirm, toast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { Sheet } from '@/components/ui/Sheet';
import { ReadAloudButton, VoiceInputButton } from '@/components/VoiceInput';
import { AI_STATUS_LABEL, useAiStatus } from '@/hooks/useAiStatus';
import { byUpdatedDesc, useCollection, useRecord } from '@/hooks/useCollection';
import { MODE_INFO, newConversation, retryMessage, saveAnswerAsNote, sendMessage, stopGeneration } from '@/services/tutor';
import { takeTrustedQuestion } from '@/services/tutorAsk';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_CONTENT_WIDTH, radius, space, type } from '@/theme/tokens';
import type { Message } from '@/types/models';
import { relativeTime } from '@/utils/format';

const CHAT_MODES: TutorMode[] = ['quick', 'deep', 'exam', 'coding', 'viva', 'feynman', 'revision'];

export default function Tutor() {
  const { c, scheme } = useTheme();
  const dockSpace = useDockSpace();
  const { width } = useWindowDimensions();
  const wide = width >= 1100;
  const params = useLocalSearchParams<{ q?: string; c?: string; doc?: string; mode?: string }>();
  const status = useAiStatus();
  const [conversationId, setConversationId] = useState<string | null>(params.c ?? null);
  const conversation = useRecord('conversations', conversationId);
  const [tab, setTab] = useState<'chat' | 'guided'>(conversation?.mode === 'guided' ? 'guided' : 'chat');
  const [chatMode, setChatMode] = useState<TutorMode>(conversation && conversation.mode !== 'guided' ? conversation.mode : 'quick');
  const [text, setText] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [showDocs, setShowDocs] = useState(false);
  const [showModes, setShowModes] = useState(false);
  const [pendingDoc, setPendingDoc] = useState<string | null>(params.doc ?? null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const handledQ = useRef<string | null>(null);
  const mode: TutorMode = tab === 'guided' ? 'guided' : chatMode;

  const messages = useCollection('messages', { filter: (m) => m.conversationId === conversationId, sort: (a, b) => a.createdAt.localeCompare(b.createdAt) }, [conversationId]);
  const conversations = useCollection('conversations', { sort: byUpdatedDesc });
  const docs = useCollection('documents', { filter: (d) => !d.scanned, sort: byUpdatedDesc });
  const attachedDocId = conversation?.documentId ?? pendingDoc;
  const attachedDoc = useRecord('documents', attachedDocId);
  const streaming = messages.some((m) => m.status === 'streaming');

  // Open from params (Home ask box, document screen, etc.). Route params decide which
  // chat is shown, so syncing them into state inside effects is intended here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (params.c && params.c !== conversationId) setConversationId(params.c);
  }, [params.c]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (params.doc) {
      // Asking about a specific document starts a fresh chat grounded in it.
      setPendingDoc(params.doc);
      if (!params.q && conversation?.documentId !== params.doc) setConversationId(null);
    }
  }, [params.doc]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (params.mode === 'guided') {
      setTab('guided');
      setConversationId(null);
    }
  }, [params.mode]);
  useEffect(() => {
    const q = params.q?.trim();
    if (q && handledQ.current !== q) {
      handledQ.current = q;
      router.setParams({ q: undefined });
      // Only questions asked inside the app are sent at once; a question in a link from
      // outside just fills the box, for the student to read and send (security review 2026-12-10).
      if (!takeTrustedQuestion(q)) {
        setText(q.slice(0, 8000));
        return;
      }
      const conv = newConversation(mode, params.doc ?? null);
      setConversationId(conv.id);
      void sendMessage(conv.id, q, mode);
    }
  }, [params.q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (conversation) {
      setTab(conversation.mode === 'guided' ? 'guided' : 'chat');
      if (conversation.mode !== 'guided') setChatMode(conversation.mode);
    }
  }, [conversation?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /* eslint-enable react-hooks/set-state-in-effect */

  const send = async (override?: string) => {
    const t = (override ?? text).trim();
    if (!t || streaming) return;
    if (t.length > 8000) {
      toast('That message is too long (8,000 characters max).', 'error');
      return;
    }
    let id = conversationId;
    if (!id || !conversation) {
      id = newConversation(mode, pendingDoc).id;
      setConversationId(id);
    }
    if (!override) setText('');
    await sendMessage(id, t, mode);
  };

  const startNew = () => {
    setConversationId(null);
    setPendingDoc(null);
    setShowHistory(false);
  };

  const attach = (docId: string | null) => {
    setShowDocs(false);
    if (conversation && messages.length) {
      // Switching source starts a fresh conversation so citations stay unambiguous.
      const conv = newConversation(mode, docId);
      setConversationId(conv.id);
    } else if (conversation) {
      getState().update('conversations', conversation.id, { documentId: docId });
    }
    setPendingDoc(docId);
  };

  const history = (
    <Stack gap={space.xs}>
      <Button title="New chat" icon={MessageSquarePlus} variant="secondary" onPress={startNew} />
      {conversations.length === 0 ? (
        <T variant="small" tone="faint" style={{ padding: space.md }}>
          Your conversations will appear here.
        </T>
      ) : null}
      {conversations.map((cv) => (
        <Pressable
          key={cv.id}
          accessibilityRole="button"
          accessibilityState={{ selected: cv.id === conversationId }}
          onPress={() => {
            setConversationId(cv.id);
            setShowHistory(false);
          }}
          onLongPress={async () => {
            if (await confirm('Delete conversation?', `“${cv.title}” will be removed.`, 'Delete', true)) {
              getState().remove('conversations', cv.id);
              if (cv.id === conversationId) startNew();
            }
          }}
          style={({ pressed }) => [styles.histItem, { backgroundColor: cv.id === conversationId ? c.accentSoft : pressed ? c.cardAlt : 'transparent' }]}>
          <T variant="smallStrong" numberOfLines={1}>
            {cv.title}
          </T>
          <T variant="caption" tone="faint">
            {MODE_INFO[cv.mode].label} · {relativeTime(cv.updatedAt)}
          </T>
        </Pressable>
      ))}
    </Stack>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <Ambient dark={scheme === 'dark'} />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {wide ? (
          <ScrollView style={[styles.histPanel, { borderRightColor: c.border }]} contentContainerStyle={{ padding: space.md }}>
            {history}
          </ScrollView>
        ) : null}
        <KeyboardAvoider>
          <View style={[styles.top, { borderBottomColor: c.border }]}>
            <View style={styles.inner}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="h1" accessibilityRole="header">
                    AI Tutor
                  </T>
                  <T variant="caption" tone={status === 'online' ? 'accent' : 'faint'}>
                    {AI_STATUS_LABEL[status]}
                  </T>
                </View>
                {!wide ? <IconButton icon={History} label="Conversation history" onPress={() => setShowHistory(true)} /> : null}
                <IconButton icon={MessageSquarePlus} label="New chat" onPress={startNew} tone="accent" />
              </Row>
              <Segmented
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'chat', label: 'Chat' },
                  { value: 'guided', label: 'Guided tutor' },
                ]}
              />
              {/* One row: answer style (Chat only) and an optional document. The styles live in a sheet. */}
              <Row wrap>
                {tab === 'chat' ? <Chip icon={SlidersHorizontal} label={`Style: ${MODE_INFO[chatMode].label}`} onPress={() => setShowModes(true)} testID="tutor-mode" /> : null}
                <Chip icon={FileText} label={attachedDoc ? `Source: ${attachedDoc.title}` : 'Document'} selected={!!attachedDoc} onPress={() => setShowDocs(true)} testID="attach-doc" />
                {attachedDoc ? <IconButton icon={X} label="Remove document" size={18} onPress={() => attach(null)} /> : null}
              </Row>
            </View>
          </View>

          <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl }} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
            <View style={styles.inner}>
              {messages.length === 0 ? <Starter mode={mode} docTitle={attachedDoc?.title} onPick={(q) => void send(q)} /> : null}
              <Stack gap={space.md}>
                {messages.map((m) => (
                  <Bubble key={m.id} m={m} mode={mode} isLast={m.id === messages[messages.length - 1]?.id} onQuick={(q) => void send(q)} docId={attachedDocId} />
                ))}
              </Stack>
            </View>
          </ScrollView>

          <View style={[styles.composerWrap, { borderTopColor: c.border, backgroundColor: c.bg, paddingBottom: space.sm + dockSpace }]}>
            <View style={[styles.inner, styles.composer, { backgroundColor: c.card, borderColor: c.border }]}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={tab === 'guided' ? 'Paste a problem — I’ll guide you step by step' : mode === 'feynman' ? 'Explain a concept in your own words…' : 'Ask a question…'}
                placeholderTextColor={c.textFaint}
                multiline
                accessibilityLabel="Message to tutor"
                style={[type.body, { flex: 1, color: c.text, maxHeight: 160, minHeight: 44, paddingTop: 10 }]}
                onKeyPress={(e) => {
                  const ne = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
                  if (Platform.OS === 'web' && ne.key === 'Enter' && !ne.shiftKey) {
                    (e as unknown as { preventDefault: () => void }).preventDefault();
                    void send();
                  }
                }}
                testID="tutor-input"
              />
              {!streaming ? <VoiceInputButton onText={(t) => setText((prev) => (prev.trim() ? `${prev.trimEnd()} ${t}` : t))} /> : null}
              {streaming ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Stop generating" onPress={() => messages.filter((m) => m.status === 'streaming').forEach((m) => stopGeneration(m.id))} style={[styles.sendBtn, { backgroundColor: c.dangerSoft }]}>
                  <Square size={16} color={c.danger} fill={c.danger} />
                </Pressable>
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!text.trim()} onPress={() => void send()} style={[styles.sendBtn, { backgroundColor: text.trim() ? c.accent : c.cardAlt }]} testID="tutor-send">
                  <Send size={18} color={text.trim() ? c.accentText : c.textFaint} />
                </Pressable>
              )}
            </View>
            <T variant="caption" tone="faint" style={{ textAlign: 'center', marginTop: 6 }}>
              AI can make mistakes — verify important facts. Code is untested unless you run it.
            </T>
          </View>
        </KeyboardAvoider>
      </View>

      <Sheet visible={showModes} title="Answer style" onClose={() => setShowModes(false)}>
        <Stack gap={space.sm}>
          {CHAT_MODES.map((m) => (
            <Card
              key={m}
              checked={chatMode === m}
              accent={chatMode === m}
              onPress={() => {
                setChatMode(m);
                setShowModes(false);
              }}
              testID={`mode-${m}`}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{MODE_INFO[m].label}</T>
                  <T variant="small" tone="muted">
                    {MODE_INFO[m].hint}
                  </T>
                </View>
                {chatMode === m ? <Check size={20} color={c.accent} /> : null}
              </Row>
            </Card>
          ))}
        </Stack>
      </Sheet>
      <Sheet visible={showHistory} title="Conversations" onClose={() => setShowHistory(false)}>
        {history}
      </Sheet>
      <Sheet visible={showDocs} title="Ask about a document" onClose={() => setShowDocs(false)}>
          <T variant="small" tone="muted">
            Answers will cite page numbers from the document. Private documents are only sent to AI providers approved for private content.
          </T>
          {docs.length === 0 ? (
            <EmptyState icon={FileText} title="No documents yet" body="Import a PDF or paste text first." action="Import" onAction={() => { setShowDocs(false); router.push('/import'); }} />
          ) : (
            docs.map((d) => (
              <Card key={d.id} onPress={() => attach(d.id)} accent={d.id === attachedDocId}>
                <T variant="bodyStrong">{d.title}</T>
                <T variant="caption" tone="faint">
                  {d.pageCount} pages{d.demo ? ' · Sample' : ''}
                </T>
              </Card>
            ))
          )}
      </Sheet>
    </SafeAreaView>
  );
}

function Starter({ mode, docTitle, onPick }: { mode: TutorMode; docTitle?: string; onPick: (q: string) => void }) {
  const { c } = useTheme();
  const suggestions = docTitle
    ? ['Summarise the key ideas of this document', 'What are the most important definitions?', 'Give me 3 exam questions from this']
    : mode === 'guided'
      ? ['Find the time complexity of merge sort', 'Solve: average waiting time for FCFS with bursts 5, 3, 8', 'Why does a binary search need a sorted array?']
      : mode === 'feynman'
        ? ['A deadlock is when two processes wait for each other forever…', 'Normalization means splitting tables so that…']
        : ['Explain paging vs segmentation with an example', 'Difference between TCP and UDP for exams', 'What is Big-O of quicksort and why?'];
  return (
    <Stack gap={space.md} style={{ paddingVertical: space.xl }}>
      <FadeIn offset={12}>
        <View style={styles.starterIcon}>
          <GradientFill colors={['#0B1325', '#0C3B44']} glows={[{ color: '#25E8C0', x: '100%', y: '0%', r: '90%', opacity: 0.45 }]} />
          <View>
            <Sparkles size={26} color="#25E8C0" />
          </View>
        </View>
      </FadeIn>
      <T variant="h2">{docTitle ? `Ask about “${docTitle}”` : mode === 'guided' ? 'Let’s solve it together' : 'What are we learning today?'}</T>
      <T tone="muted">{docTitle ? 'Answers use only this document and cite page numbers. If it isn’t in the document, I’ll say so.' : MODE_INFO[mode].hint + '.'}</T>
      <Stack gap={space.sm}>
        {suggestions.map((s, i) => (
          <FadeIn key={s} delay={60 + i * 50}>
            <Pressable accessibilityRole="button" onPress={() => onPick(s)} style={({ pressed }) => [styles.suggestion, { borderColor: c.border, backgroundColor: pressed ? c.cardAlt : c.card }, pressed && { transform: [{ scale: 0.98 }] }]}>
              <MessageCircle size={16} color={c.accent} />
              <T variant="small" style={{ flex: 1 }}>
                {s}
              </T>
              <ArrowUpRight size={16} color={c.textFaint} />
            </Pressable>
          </FadeIn>
        ))}
      </Stack>
    </Stack>
  );
}

function Bubble({ m, mode, isLast, onQuick, docId }: { m: Message; mode: TutorMode; isLast: boolean; onQuick: (q: string) => void; docId?: string | null }) {
  const { c } = useTheme();
  if (m.role === 'user') {
    return (
      <View style={[styles.user, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
        <T selectable>{m.content}</T>
      </View>
    );
  }
  const openPage = (page: number) => {
    const target = m.citations?.find((x) => x.page === page)?.documentId ?? docId;
    if (target) router.push({ pathname: '/document/[id]', params: { id: target, page: String(page) } });
  };
  return (
    <View style={[styles.assistant, { backgroundColor: c.card, borderColor: c.border }]}>
      <Row wrap>
        {m.offline ? <Badge label="Offline search · not AI" tone="muted" /> : m.provider ? <Badge label={`AI · ${m.provider}`} tone="secondary" /> : null}
        {m.status === 'stopped' ? <Badge label="Stopped" tone="warning" /> : null}
      </Row>
      {m.content ? <Markdown source={m.content} onCitePress={openPage} /> : m.status === 'streaming' ? <T tone="muted">Thinking…</T> : null}
      {m.status === 'streaming' && m.content ? <T variant="caption" tone="accent">Writing…</T> : null}
      {m.status === 'error' ? (
        <T variant="small" tone="danger">
          {m.error ?? 'Something went wrong.'}
        </T>
      ) : null}
      {m.citations?.length ? (
        <Row wrap>
          <T variant="caption" tone="faint">
            Sources:
          </T>
          {m.citations.map((ct) => (
            <Chip key={ct.chunkId} label={`${ct.docTitle} · p.${ct.page}`} onPress={() => openPage(ct.page)} />
          ))}
        </Row>
      ) : null}
      {m.status !== 'streaming' ? (
        <Row wrap gap={2}>
          <ReadAloudButton id={m.id} text={m.content} />
          <IconButton icon={Copy} label="Copy answer" size={17} tone="muted" onPress={async () => { await Clipboard.setStringAsync(m.content); toast('Copied'); }} />
          <IconButton
            icon={NotebookPen}
            label="Save to notes"
            size={17}
            tone="muted"
            onPress={() => {
              const n = saveAnswerAsNote(m);
              toast('Saved to your notes', 'success');
              router.push(`/note/${n.id}`);
            }}
          />
          <IconButton icon={Layers} label="Make flashcards and quiz from this" size={17} tone="muted" onPress={() => router.push({ pathname: '/create', params: { fromMessage: m.id } })} />
          <IconButton icon={Flag} label="Report a mistake in this answer" size={17} tone="muted" onPress={() => router.push({ pathname: '/feedback', params: { kind: 'wrong_answer', area: 'tutor', message: m.id } })} testID="report-answer" />
          {isLast ? <IconButton icon={RotateCcw} label="Retry" size={17} tone="muted" onPress={() => void retryMessage(m.id)} /> : null}
          <IconButton icon={Trash2} label="Delete message" size={17} tone="muted" onPress={() => getState().remove('messages', m.id)} />
        </Row>
      ) : null}
      {isLast && mode === 'guided' && m.status === 'done' && !m.offline ? (
        <Row wrap>
          <Chip label="Another hint" onPress={() => onQuick('Give me another small hint.')} />
          <Chip label="Check my answer" onPress={() => onQuick('Here is my attempt — please check it: ')} />
          <Chip label="Show final answer" onPress={() => onQuick('Please show me the complete final answer with all steps now.')} />
        </Row>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  top: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth, gap: space.sm },
  histPanel: { width: 280, flexGrow: 0, borderRightWidth: StyleSheet.hairlineWidth },
  histItem: { padding: space.md, borderRadius: radius.md, gap: 2, minHeight: 48 },
  starterIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#0B1325' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md, minHeight: 48, justifyContent: 'center' },
  user: { alignSelf: 'flex-end', maxWidth: '88%', padding: space.md, borderRadius: radius.lg, borderBottomRightRadius: 4, borderWidth: 1 },
  assistant: { alignSelf: 'stretch', padding: space.lg, borderRadius: radius.lg, borderTopLeftRadius: 4, borderWidth: 1, gap: space.sm },
  composerWrap: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, borderWidth: 1, borderRadius: radius.xl, paddingLeft: space.lg, padding: 6 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
