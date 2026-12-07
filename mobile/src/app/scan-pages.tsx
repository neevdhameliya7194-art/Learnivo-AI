/**
 * Scan pages into a document: add photos of pages, the AI reads them one at a time (with
 * progress and Stop), the student checks or corrects the text, then saves it as a document with
 * page numbers that the tutor, notes, quizzes and flashcards can use.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { AlertTriangle, ArrowDown, ArrowUp, Camera, CheckCircle2, ImagePlus, ScanText, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { hasReadablePage, notePreview, PAGE_SCAN_LIMITS, type ScannedPage, scanSummary } from '@learnivo/shared';
import { Badge, Button, Card, Chip, IconButton, Input, ProgressBar, Row, Screen, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { useCollection } from '@/hooks/useCollection';
import { ApiError, getUsage } from '@/services/api';
import { type PagePhoto, pickPagePhotos, readPagePatiently, saveScan } from '@/services/pageScan';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Errors that would fail every remaining page too, so reading stops. */
const STOP_CODES = new Set(['network_error', 'no_private_provider']);

export default function ScanPagesScreen() {
  const { c } = useTheme();
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [photos, setPhotos] = useState<PagePhoto[]>([]);
  const [results, setResults] = useState<Record<string, ScannedPage>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'camera' | 'library' | 'read' | 'save'>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  // Leaving the screen stops reading, so no more pages are sent (or counted) in the background.
  useEffect(() => () => ctrl.current?.abort(), []);

  const room = PAGE_SCAN_LIMITS.maxPages - photos.length;
  // Page numbers follow the order of the photos, so a moved photo keeps its text.
  const pages: ScannedPage[] = photos.map((p, i) => ({ ...(results[p.key] ?? { status: 'failed' as const, text: '', unclear: [], handwritten: false, reason: 'Not read yet' }), page: i + 1 }));
  const unread = photos.filter((p) => !results[p.key] || results[p.key]!.status === 'failed');
  const canSave = hasReadablePage(pages) && !busy;
  const hasPhotos = photos.length > 0;

  // How many AI requests are left today (one per page); unknown offline, which is fine.
  useEffect(() => {
    if (!hasPhotos || busy === 'read') return;
    let live = true;
    getUsage()
      .then((u) => live && setLeft(u.remainingToday))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [hasPhotos, busy]);

  const add = async (source: 'camera' | 'library') => {
    setError(null);
    setBusy(source);
    try {
      const more = await pickPagePhotos(source, room);
      setPhotos((ps) => [...ps, ...more].slice(0, PAGE_SCAN_LIMITS.maxPages));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open those photos.');
    } finally {
      setBusy(null);
    }
  };

  const move = (i: number, by: -1 | 1) =>
    setPhotos((ps) => {
      const j = i + by;
      if (j < 0 || j >= ps.length) return ps;
      const next = [...ps];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  const remove = (key: string) => {
    setPhotos((ps) => ps.filter((p) => p.key !== key));
    setResults(({ [key]: _gone, ...rest }) => rest);
  };

  const readAll = async () => {
    const todo = photos.map((p, i) => ({ p, page: i + 1 })).filter(({ p }) => !results[p.key] || results[p.key]!.status === 'failed');
    if (!todo.length) return;
    setError(null);
    setBusy('read');
    setProgress({ done: 0, total: todo.length });
    ctrl.current = new AbortController();
    try {
      for (const [n, { p, page }] of todo.entries()) {
        try {
          const r = await readPagePatiently(p, page, ctrl.current.signal, setWaiting);
          setResults((rs) => ({ ...rs, [p.key]: r }));
        } catch (e) {
          if (e instanceof ApiError && e.code === 'cancelled') return;
          const msg = e instanceof Error ? e.message : 'Could not read this page.';
          setResults((rs) => ({ ...rs, [p.key]: { page, status: 'failed', text: '', unclear: [], handwritten: false, reason: msg } }));
          if (e instanceof ApiError && (STOP_CODES.has(e.code) || e.status === 429 || e.status === 401 || e.status === 503)) {
            setError(msg);
            return;
          }
        }
        setProgress({ done: n + 1, total: todo.length });
      }
    } finally {
      setBusy(null);
      setProgress(null);
      setWaiting(null);
      ctrl.current = null;
    }
  };

  const save = () => {
    setBusy('save');
    try {
      const doc = saveScan(title, pages, subjectId);
      toast(`Saved ${pages.length} page${pages.length === 1 ? '' : 's'}`, 'success');
      router.replace(`/document/${doc.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the document.');
      setBusy(null);
    }
  };

  const editText = (key: string, text: string) => setResults((rs) => (rs[key] ? { ...rs, [key]: { ...rs[key]!, text } } : rs));

  return (
    <Screen title="Scan pages into a document" subtitle="Photos of printed or handwritten pages → text you can ask about, with page numbers" back>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.sm}>
            <Button title="Take a photo" icon={Camera} onPress={() => void add('camera')} loading={busy === 'camera'} disabled={!!busy || room <= 0} testID="pages-camera" />
            <Button title="Choose photos" icon={ImagePlus} variant="secondary" onPress={() => void add('library')} loading={busy === 'library'} disabled={!!busy || room <= 0} testID="pages-library" />
          </Row>
          <T variant="caption" tone="faint">
            Up to {PAGE_SCAN_LIMITS.maxPages} pages, one page per photo, in reading order. Flat, bright, straight photos read best; handwriting is read less reliably.
          </T>
        </Stack>
      </Card>

      {photos.length ? (
        <Stack gap={space.sm}>
          {photos.map((p, i) => {
            const r = results[p.key];
            return (
              <Card key={p.key} testID="pages-item">
                <Row style={{ alignItems: 'flex-start' }}>
                  <Image source={{ uri: p.uri }} style={{ width: 64, height: 84, borderRadius: radius.sm, backgroundColor: c.cardAlt }} contentFit="cover" accessibilityLabel={`Photo of page ${i + 1}`} />
                  <View style={{ flex: 1, gap: space.xs }}>
                    <Row wrap>
                      <T variant="bodyStrong">Page {i + 1}</T>
                      {r?.status === 'read' ? <Badge label={r.handwritten ? 'Read · handwriting' : 'Read'} tone="accent" /> : null}
                      {r?.status === 'unreadable' ? <Badge label="Could not read" tone="warning" /> : null}
                      {r?.status === 'failed' ? <Badge label="Not read" tone="danger" /> : null}
                    </Row>
                    {r?.status === 'read' ? (
                      <T variant="small" tone="muted" numberOfLines={open === p.key ? undefined : 2}>
                        {open === p.key ? `${r.text.length} characters` : notePreview(r.text, 160)}
                      </T>
                    ) : r?.reason ? (
                      <T variant="small" tone={r.status === 'failed' ? 'danger' : 'muted'}>
                        {r.reason}
                      </T>
                    ) : (
                      <T variant="caption" tone="faint">
                        {Math.round(p.image.bytes / 1024)} KB after shrinking
                      </T>
                    )}
                    {r?.status === 'read' && r.unclear.length ? (
                      <T variant="caption" tone="faint">
                        Unclear: {r.unclear.join('; ')}
                      </T>
                    ) : null}
                  </View>
                </Row>
                {open === p.key && r?.status === 'read' ? (
                  <Input label={`Text of page ${i + 1}`} value={r.text} onChangeText={(t) => editText(p.key, t.slice(0, PAGE_SCAN_LIMITS.pageChars))} multiline style={{ minHeight: 180 }} testID="pages-text" />
                ) : null}
                <Row wrap gap={space.xs}>
                  {r?.status === 'read' ? <Chip label={open === p.key ? 'Done checking' : 'Check / correct text'} selected={open === p.key} onPress={() => setOpen(open === p.key ? null : p.key)} testID="pages-check" /> : null}
                  <IconButton icon={ArrowUp} label={`Move page ${i + 1} up`} tone="muted" size={18} onPress={() => move(i, -1)} disabled={!!busy || i === 0} />
                  <IconButton icon={ArrowDown} label={`Move page ${i + 1} down`} tone="muted" size={18} onPress={() => move(i, 1)} disabled={!!busy || i === photos.length - 1} />
                  <IconButton icon={X} label={`Remove page ${i + 1}`} tone="muted" size={18} onPress={() => remove(p.key)} disabled={!!busy} />
                </Row>
              </Card>
            );
          })}
        </Stack>
      ) : null}

      {error ? (
        <Card style={{ borderColor: c.danger }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <AlertTriangle size={18} color={c.danger} />
            <T variant="small" tone="danger" style={{ flex: 1 }} testID="pages-error" accessibilityLiveRegion="polite">
              {error}
            </T>
          </Row>
        </Card>
      ) : null}

      {photos.length ? (
        <Card>
          <Stack gap={space.sm}>
            {progress ? (
              <Stack gap={space.xs}>
                <T variant="small" accessibilityLiveRegion="polite" testID="pages-progress">
                  {waiting !== null
                    ? `The free AI service allows only a few pages a minute. Continuing in ${waiting} s…`
                    : `Reading page ${Math.min(progress.done + 1, progress.total)} of ${progress.total}… (a few seconds a page; longer documents pause now and then)`}
                </T>
                <ProgressBar value={progress.done / progress.total} label={`${progress.done} of ${progress.total} pages read`} />
                <Button title="Stop" variant="secondary" onPress={() => ctrl.current?.abort()} testID="pages-stop" />
              </Stack>
            ) : unread.length ? (
              <Button
                title={unread.length === photos.length ? `Read ${photos.length} page${photos.length === 1 ? '' : 's'}` : `Read ${unread.length} remaining page${unread.length === 1 ? '' : 's'}`}
                icon={ScanText}
                onPress={() => void readAll()}
                disabled={!!busy}
                testID="pages-read"
              />
            ) : null}
            {Object.keys(results).length ? (
              <Row>
                <CheckCircle2 size={16} color={c.textMuted} />
                <T variant="small" tone="muted" testID="pages-summary">
                  {scanSummary(pages)}
                </T>
              </Row>
            ) : null}
            {left !== null && unread.length > left ? (
              <T variant="small" tone="danger" testID="pages-allowance">
                {left === 0 ? 'You have no AI requests left today, so pages can’t be read until the daily reset (05:30 IST).' : `You have ${left} AI request${left === 1 ? '' : 's'} left today, so only ${left} of these ${unread.length} pages can be read now. Read the rest after the daily reset (05:30 IST).`}
              </T>
            ) : left !== null ? (
              <T variant="caption" tone="faint" testID="pages-allowance">
                {left} AI requests left today.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Uses one AI request per page. Each photo is shrunk on your device and sent once to Groq, the AI service approved for private material; photos are not saved by Learnivo. Only the text is kept. The AI can misread words, numbers and formulas: check important pages against the paper. Only scan material you are allowed to use.
            </T>
          </Stack>
        </Card>
      ) : null}

      {hasReadablePage(pages) ? (
        <Card>
          <Stack gap={space.sm}>
            <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. DBMS class notes, Unit 2" maxLength={PAGE_SCAN_LIMITS.titleChars} testID="pages-title" />
            {subjects.length ? (
              <Row wrap gap={space.xs}>
                {subjects.map((s) => (
                  <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(subjectId === s.id ? null : s.id)} />
                ))}
              </Row>
            ) : null}
            {unread.length ? (
              <T variant="caption" tone="faint">
                {unread.length} page{unread.length === 1 ? ' is' : 's are'} not read; {unread.length === 1 ? 'it' : 'they'} will be saved as empty page{unread.length === 1 ? '' : 's'} so page numbers still match your photos.
              </T>
            ) : null}
            <Button title="Save as a document" onPress={save} disabled={!canSave} loading={busy === 'save'} testID="pages-save" />
          </Stack>
        </Card>
      ) : null}
    </Screen>
  );
}
