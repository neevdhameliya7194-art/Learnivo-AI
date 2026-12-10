import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { BookOpenCheck, Copy, ExternalLink, FileSearch, NotebookPen, Search, Sparkles, Square, SquareCheck, Trash2, Unlock } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { RESEARCH_LIMITS, sanitizeHref, type CitationStyle, type ResearchSource } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast, xpToast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { subjectName } from '@/services/learning';
import { chosenSources, citeMarker, referenceList, researchMarkdown, saveResearchAsNote, searchResearch, summariseResearch, toggleSource } from '@/services/research';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import type { ResearchRec } from '@/types/models';
import { relativeTime } from '@/utils/format';

type Tab = 'sources' | 'guide' | 'references';

export default function ResearchScreen() {
  const { id, search } = useLocalSearchParams<{ id: string; search?: string }>();
  const r = useRecord('research', id);
  const [tab, setTab] = useState<Tab>('sources');
  const [busy, setBusy] = useState<null | 'search' | 'summary'>(null);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const autoRan = useRef(false);

  const run = async (kind: 'search' | 'summary', query?: string) => {
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'search') {
        const res = await searchResearch(id, query === undefined ? {} : { query }, ctrl.current.signal);
        const failed = Object.entries(res.indexes).filter(([, v]) => v !== 'ok').map(([k]) => k);
        toast(`${res.count} source${res.count === 1 ? '' : 's'} found${failed.length ? ` (${failed.join(' and ')} didn’t answer)` : ''}`, res.count ? 'success' : 'info');
      } else {
        const res = await summariseResearch(id, ctrl.current.signal);
        toast(`Reading guide from ${res.provider}`, 'success');
        if (res.xp) xpToast(res.xp, 'Research');
      }
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
      ctrl.current = null;
    }
  };

  // Search straight away when arriving from "Find sources".
  useEffect(() => {
    if (autoRan.current || search !== '1' || !r || r.searchedAt) return;
    autoRan.current = true;
    const t = setTimeout(() => void run('search'), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on arrival
  }, [search, r?.id]);
  useEffect(() => () => ctrl.current?.abort(), []);

  if (!r || r.deletedAt) {
    return (
      <Screen title="Research" back>
        <EmptyState icon={FileSearch} title="Research not found" body="It may have been deleted on this or another device." action="All research" onAction={() => router.replace('/research')} />
      </Screen>
    );
  }

  const remove = async () => {
    if (!(await confirm('Delete this research?', 'The question, chosen sources and reading guide will be removed from all your devices. Saved notes stay.', 'Delete', true))) return;
    getState().remove('research', r.id);
    router.replace('/research');
  };

  return (
    <Screen title={r.question} subtitle={[subjectName(r.subjectId), r.searchedAt ? `searched ${relativeTime(r.searchedAt)}` : null].filter(Boolean).join(' · ') || undefined} back right={<IconButton icon={Trash2} label="Delete research" tone="muted" onPress={remove} />}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'sources', label: `Sources (${r.selected.length}/${r.sources.length})` },
          { value: 'guide', label: 'Reading guide' },
          { value: 'references', label: 'References' },
        ]}
      />
      {busy ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
              {busy === 'search' ? 'Searching Crossref and OpenAlex…' : 'Reading the chosen abstracts…'}
            </T>
            <Button title="Stop" size="sm" variant="ghost" onPress={() => ctrl.current?.abort()} />
          </Row>
        </Card>
      ) : null}
      {error ? (
        <Card>
          <T tone="danger" accessibilityLiveRegion="polite" testID="research-error">
            {error}
          </T>
        </Card>
      ) : null}
      {tab === 'sources' ? <SourcesTab r={r} busy={!!busy} onSearch={(q) => void run('search', q)} /> : null}
      {tab === 'guide' ? <GuideTab r={r} busy={!!busy} onSummarise={() => void run('summary')} onSources={() => setTab('sources')} onSearch={(q) => { setTab('sources'); void run('search', q); }} /> : null}
      {tab === 'references' ? <ReferencesTab r={r} onSources={() => setTab('sources')} /> : null}
    </Screen>
  );
}

function SourcesTab({ r, busy, onSearch }: { r: ResearchRec; busy: boolean; onSearch: (q: string) => void }) {
  const [query, setQuery] = useState(r.query);
  const failed = Object.entries(r.indexes).filter(([, v]) => v === 'failed').map(([k]) => k);
  return (
    <Stack>
      <Card>
        <Stack gap={space.sm}>
          <Input label="Search words" value={query} onChangeText={setQuery} returnKeyType="search" onSubmitEditing={() => onSearch(query)} testID="research-query" />
          <Button title={r.searchedAt ? 'Search again' : 'Search'} icon={Search} variant="secondary" onPress={() => onSearch(query)} disabled={busy} testID="research-search" />
          {r.searchedAt ? (
            <T variant="caption" tone="faint" testID="research-indexes">
              {Object.entries(r.indexes)
                .map(([k, v]) => `${k}: ${v === 'ok' ? 'searched' : 'didn’t answer'}`)
                .join(' · ')}
              {failed.length ? '. Results may be incomplete; try again later.' : ''}
            </T>
          ) : null}
        </Stack>
      </Card>
      {r.sources.length ? (
        <>
          <T variant="small" tone="muted">
            Tick the sources you will actually read and use (up to {RESEARCH_LIMITS.selected}). Chosen sources stay here when you search again.
          </T>
          {r.sources.map((s) => (
            <SourceCard key={s.id} r={r} s={s} />
          ))}
        </>
      ) : r.searchedAt ? (
        <EmptyState icon={FileSearch} title="No sources found" body="Try fewer or more general words, or remove the year limit." />
      ) : null}
    </Stack>
  );
}

function SourceCard({ r, s }: { r: ResearchRec; s: ResearchSource }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const on = r.selected.includes(s.id);
  const marker = citeMarker(r, s.id);
  const authors = s.authors.length ? `${s.authors.slice(0, 3).join(', ')}${s.authors.length > 3 ? ' et al.' : ''}` : 'Authors not listed';
  const meta = [s.year ?? 'year not listed', s.venue, s.type?.replace(/-/g, ' '), s.citedBy ? `cited by ${s.citedBy}` : null].filter(Boolean).join(' · ');
  const toggle = () => {
    const res = toggleSource(r.id, s.id);
    if (!res.ok && res.message) toast(res.message, 'error');
  };
  const Icon = on ? SquareCheck : Square;
  return (
    <Card accent={on} testID="research-source">
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`Use: ${s.title}`} onPress={toggle} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', minHeight: 44 }}>
        <Icon size={22} color={on ? c.accent : c.textFaint} style={{ marginTop: 2 }} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="bodyStrong">
            {marker ? `${marker} ` : ''}
            {s.title}
          </T>
          <T variant="small">{authors}</T>
          <T variant="caption" tone="muted">
            {meta}
          </T>
        </View>
      </Pressable>
      {s.abstract ? (
        <Stack gap={4}>
          <T variant="small" tone="muted" numberOfLines={open ? undefined : 3}>
            {s.abstract}
          </T>
          <Chip label={open ? 'Show less' : 'Show full abstract'} onPress={() => setOpen(!open)} />
        </Stack>
      ) : (
        <T variant="caption" tone="faint">
          No abstract in the index: open the paper to judge it.
        </T>
      )}
      <Row wrap gap={space.xs}>
        {s.url ? <Button title="Open" icon={ExternalLink} size="sm" variant="secondary" onPress={() => { const u = sanitizeHref(s.url!); if (u) void WebBrowser.openBrowserAsync(u); }} /> : null}
        {s.openAccessUrl && s.openAccessUrl !== s.url ? <Button title="Free full text" icon={Unlock} size="sm" variant="secondary" onPress={() => { const u = sanitizeHref(s.openAccessUrl!); if (u) void WebBrowser.openBrowserAsync(u); }} /> : null}
        <Badge label={`From ${s.foundIn.join(' + ')}`} tone="muted" />
      </Row>
    </Card>
  );
}

function GuideTab({ r, busy, onSummarise, onSources, onSearch }: { r: ResearchRec; busy: boolean; onSummarise: () => void; onSources: () => void; onSearch: (q: string) => void }) {
  const chosen = chosenSources(r);
  const sm = r.summary;
  const stale = sm && (sm.sourceIds.length !== r.selected.length || sm.sourceIds.some((x, i) => x !== r.selected[i]));
  if (!chosen.length && !sm) {
    return <EmptyState icon={BookOpenCheck} title="Choose sources first" body="Tick the papers you want to use. The reading guide summarises only their abstracts, with each point linked to its source." action="Go to sources" onAction={onSources} />;
  }
  return (
    <Stack>
      {chosen.length ? (
        <>
          <Button title={sm ? 'Make a new reading guide' : `Make a reading guide from ${chosen.length} source${chosen.length === 1 ? '' : 's'}`} icon={Sparkles} onPress={onSummarise} loading={busy} disabled={busy} testID="research-summarise" />
          <T variant="caption" tone="faint">
            Uses one AI request. The AI sees only your question and the chosen sources’ titles and abstracts. It is a guide to what to read, not text to submit.
          </T>
        </>
      ) : null}
      {stale ? (
        <T variant="small" tone="warning">
          Your chosen sources changed since this guide was made.
        </T>
      ) : null}
      {sm ? (
        <>
          <SectionHeader title={`Reading guide · AI (${sm.provider})`} />
          {sm.points.map((p, i) => (
            <Card key={i} testID="research-point">
              <Row wrap gap={space.xs}>
                <Badge label={p.kind === 'source' ? 'From the sources' : 'AI inference'} tone={p.kind === 'source' ? 'accent' : 'warning'} />
                {p.sourceIds.map((sid) => {
                  const m = citeMarker(r, sid);
                  return m ? <Badge key={sid} label={m} tone="secondary" /> : null;
                })}
              </Row>
              <T>{p.text}</T>
            </Card>
          ))}
          {sm.droppedLabels ? (
            <T variant="small" tone="muted">
              {sm.droppedLabels} citation{sm.droppedLabels === 1 ? '' : 's'} to sources you didn’t choose {sm.droppedLabels === 1 ? 'was' : 'were'} removed automatically.
            </T>
          ) : null}
          {sm.gaps.length ? (
            <>
              <SectionHeader title="Not covered by these sources" />
              {sm.gaps.map((g) => (
                <T key={g} variant="small">
                  • {g}
                </T>
              ))}
            </>
          ) : null}
          {sm.nextSearches.length ? (
            <>
              <SectionHeader title="Search next" />
              <Row wrap gap={space.xs}>
                {sm.nextSearches.map((q) => (
                  <Chip key={q} label={q} icon={Search} onPress={() => onSearch(q)} />
                ))}
              </Row>
            </>
          ) : null}
          <T variant="caption" tone="faint">
            Summaries come from abstracts only and can be wrong. Read the papers before relying on them, and cite the papers, not this guide.
          </T>
        </>
      ) : null}
    </Stack>
  );
}

function ReferencesTab({ r, onSources }: { r: ResearchRec; onSources: () => void }) {
  const refs = referenceList(r);
  if (!refs.length) return <EmptyState icon={BookOpenCheck} title="No sources chosen" body="Tick the papers you use and their references appear here, formatted from the index records." action="Go to sources" onAction={onSources} />;
  const setStyle = (style: CitationStyle) => getState().update('research', r.id, { style });
  return (
    <Stack>
      <Segmented
        value={r.style}
        onChange={setStyle}
        options={[
          { value: 'ieee', label: 'IEEE' },
          { value: 'apa', label: 'APA 7' },
        ]}
      />
      <Card testID="research-references">
        <Stack gap={space.sm}>
          {refs.map((x) => (
            <T key={x} variant="small" selectable>
              {x}
            </T>
          ))}
        </Stack>
      </Card>
      <Row wrap>
        <Button
          title="Copy references"
          icon={Copy}
          variant="secondary"
          onPress={async () => {
            await Clipboard.setStringAsync(refs.join('\n'));
            toast('References copied');
          }}
        />
        <Button
          title="Save to notes"
          icon={NotebookPen}
          variant="secondary"
          onPress={() => {
            const n = saveResearchAsNote(r.id);
            toast('Saved to your notes', 'success');
            router.push(`/note/${n.id}`);
          }}
          testID="research-save-note"
        />
        <Button
          title="Copy everything"
          icon={Copy}
          variant="ghost"
          onPress={async () => {
            await Clipboard.setStringAsync(researchMarkdown(r));
            toast('Copied as Markdown');
          }}
        />
      </Row>
      <T variant="caption" tone="faint">
        Built from the index records only; nothing is filled in by guesswork, so a missing year or venue stays missing. In-text: {r.style === 'ieee' ? 'number in square brackets, e.g. [1]' : 'author and year, e.g. (Chavan et al., 2011)'}. Check against your department’s style guide.
      </T>
    </Stack>
  );
}
