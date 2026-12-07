import { router } from 'expo-router';
import { ClipboardPaste, FileText, FileType2, ScanText, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Badge, Button, Card, Chip, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { useCollection } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { ImportError, importText, pickAndImportPdf, pickAndImportTextFile } from '@/services/documents';
import { useTheme } from '@/theme/ThemeProvider';
import type { DocumentRec } from '@/types/models';

function errorMessage(e: unknown): string {
  if (e instanceof ImportError) return e.message;
  if (e instanceof ApiError) {
    if (e.status === 0 || e.code === 'network_error') return 'Could not reach the Learnivo server to read the PDF. Check your connection, or paste the text instead (works offline).';
    return e.message;
  }
  return e instanceof Error ? e.message : 'Import failed';
}

export default function ImportScreen() {
  const { c } = useTheme();
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'pdf' | 'text' | 'paste' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');

  const run = async (kind: 'pdf' | 'text' | 'paste', fn: () => Promise<DocumentRec | null> | DocumentRec) => {
    setBusy(kind);
    setError(null);
    try {
      const doc = await fn();
      if (doc) {
        toast(doc.scanned ? 'Imported, but little text was found (scanned PDF?)' : `Imported ${doc.pageCount} page${doc.pageCount === 1 ? '' : 's'}`, doc.scanned ? 'error' : 'success');
        router.replace(`/document/${doc.id}`);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title="Import study material" subtitle="Textbook chapters, lecture notes, lab manuals" back>
      <Card>
        <Row style={{ alignItems: 'flex-start' }}>
          <ShieldCheck size={20} color={c.accent} />
          <T variant="small" tone="muted" style={{ flex: 1 }}>
            Your documents stay private on this device unless you switch on sync for one (then its text, not the file, is kept in your private cloud copy). For PDFs, the file is sent once to the Learnivo server only to read its text and is not stored there. Only import material you are allowed to use.
          </T>
        </Row>
      </Card>

      {subjects.length ? (
        <Stack>
          <T variant="smallStrong">Subject (optional)</T>
          <Row wrap>
            <Chip label="None" selected={!subjectId} onPress={() => setSubjectId(null)} />
            {subjects.map((s) => (
              <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />
            ))}
          </Row>
        </Stack>
      ) : null}

      {error ? (
        <Card style={{ borderColor: c.danger }}>
          <T variant="small" tone="danger">
            {error}
          </T>
        </Card>
      ) : null}

      <Card>
        <Row>
          <FileType2 size={22} color={c.secondary} />
          <T variant="h3" style={{ flex: 1 }}>
            PDF with selectable text
          </T>
          <Badge label="Up to 10 MB" tone="muted" />
        </Row>
        <T variant="small" tone="muted">
          Text is kept with page numbers so tutor answers can cite “p.12”. Scanned/image-only PDFs are detected and flagged.
        </T>
        <Button title="Choose PDF" icon={FileType2} loading={busy === 'pdf'} disabled={!!busy} onPress={() => void run('pdf', () => pickAndImportPdf(subjectId))} testID="import-pdf" />
      </Card>

      <Card>
        <Row>
          <ScanText size={22} color={c.secondary} />
          <T variant="h3" style={{ flex: 1 }}>
            Photos of pages
          </T>
          <Badge label="AI reads the text" tone="secondary" />
        </Row>
        <T variant="small" tone="muted">
          For a scanned PDF, a book or handwritten notes: photograph the pages and the AI reads them one page at a time. Needs internet; uses one AI request per page.
        </T>
        <Button title="Scan pages" icon={ScanText} variant="secondary" disabled={!!busy} onPress={() => router.push('/scan-pages')} testID="import-scan-pages" />
      </Card>

      <Card>
        <Row>
          <FileText size={22} color={c.accent} />
          <T variant="h3" style={{ flex: 1 }}>
            Text or Markdown file
          </T>
          <Badge label="Works offline" tone="accent" />
        </Row>
        <Button title="Choose .txt / .md" icon={FileText} variant="secondary" loading={busy === 'text'} disabled={!!busy} onPress={() => void run('text', () => pickAndImportTextFile(subjectId))} />
      </Card>

      <SectionHeader title="Or paste text" />
      <Stack>
        <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. DBMS Unit 3 — Normalization" testID="paste-title" />
        <Input
          label="Text"
          value={text}
          onChangeText={setText}
          multiline
          placeholder={'Paste a chapter or your notes.\nTip: lines like “Page 12” or form-feeds keep page numbers.'}
          style={{ minHeight: 200 }}
          testID="paste-text"
        />
        <Button title="Import pasted text" icon={ClipboardPaste} variant="secondary" loading={busy === 'paste'} disabled={!!busy || text.trim().length < 40} onPress={() => void run('paste', () => importText(title || 'Pasted notes', text, subjectId))} testID="import-paste" />
      </Stack>
    </Screen>
  );
}
