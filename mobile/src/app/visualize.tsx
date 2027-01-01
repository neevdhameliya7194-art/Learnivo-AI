import { mindNodesFromVisual, relatedByWords, sanitizeHref, visualCheckItems, type VisualCheckMark, type VisualizeRequest, type VisualModel, type VisualSection, type VisualSource } from '@learnivo/shared';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  BarChart3,
  Box,
  BookOpen,
  Clock,
  ExternalLink,
  FlaskConical,
  GitFork,
  Globe,
  Lightbulb,
  ListChecks,
  ListOrdered,
  MessageSquare,
  NotebookPen,
  PlayCircle,
  Search,
  Sigma,
  Sparkles,
  Table2,
  Trash2,
  Wand2,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Badge, Button, Card, Chip, IconButton, Row, Screen, Segmented, Skeleton, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { SoftGlow } from '@/components/ui/Gradient';
import { FadeIn, Stagger } from '@/components/ui/motion';
import { ModelFrame } from '@/components/visualizer/ModelFrame';
import { CompareTable, FormulaCard, MiniMindMap } from '@/components/visualizer/Panels';
import { StepsPlayer } from '@/components/visualizer/StepsPlayer';
import { VideoFrame } from '@/components/visualizer/VideoFrame';
import { VisualChart } from '@/components/visualizer/VisualChart';
import { ApiError } from '@/services/api';
import { TryNext } from '@/components/TryNext';
import { markTried } from '@/services/toolUsage';
import { addVisualExtras, checkVisual, forgetVisual, rememberVisual, loadRecentVisuals, SAMPLE_VISUALS, saveVisualAsNote, saveVisualMindMap, visualize, visualSources, type SavedVisual } from '@/services/visualize';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, radius, space, type } from '@/theme/tokens';
import { SIMS } from './lab/index';

const IDEAS = ['TCP three-way handshake', 'Four-stroke engine', 'Backpropagation', 'Human heart', 'Dijkstra’s algorithm', 'Transistor as a switch'];
const LEVELS: { value: VisualizeRequest['level']; label: string }[] = [
  { value: 'intro', label: 'First look' },
  { value: 'exam', label: 'Exam' },
  { value: 'deep', label: 'Deep dive' },
];
const KIND: Record<VisualSection['kind'], LucideIcon> = { steps: ListOrdered, chart: BarChart3, compare: Table2, formula: Sigma };

const open = (url: string) => {
  const u = sanitizeHref(url);
  if (u) void WebBrowser.openBrowserAsync(u);
};

export default function Visualizer() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ topic?: string }>();
  const [topic, setTopic] = useState(params.topic ?? '');
  const [level, setLevel] = useState<VisualizeRequest['level']>('exam');
  const [result, setResult] = useState<SavedVisual | null>(null);
  const [recent, setRecent] = useState<SavedVisual[]>([]);
  const [busy, setBusy] = useState(false);
  // Shown while the explanation is written: Wikipedia summaries (null = still looking).
  const [sources, setSources] = useState<VisualSource[] | null>(null);
  // Videos and 3D models load after the explanation is on screen.
  const [extrasLoading, setExtrasLoading] = useState(false);
  // A second AI checks the numbers at the same time (ADR-390).
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    void loadRecentVisuals().then(setRecent);
    return () => abort.current?.abort();
  }, []);

  const run = async (t = topic) => {
    const q = t.trim();
    if (q.length < 3 || busy) return;
    setTopic(q);
    setError(null);
    setResult(null);
    setSources(null);
    setExtrasLoading(false);
    setChecking(false);
    setBusy(true);
    const ctl = new AbortController();
    abort.current = ctl;
    // Three steps, each shown as soon as it lands: Wikipedia (seconds), the explanation, then videos and 3D.
    void visualSources(q, ctl.signal).then((s) => !ctl.signal.aborted && setSources(s));
    let v: SavedVisual;
    try {
      v = await visualize(q, level, ctl.signal);
    } catch (e) {
      if (ctl.signal.aborted) return;
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
      return;
    }
    if (ctl.signal.aborted) return;
    setResult(v);
    setBusy(false);
    markTried('visualize');
    setExtrasLoading(true);
    setChecking(visualCheckItems(v.data).length > 0);
    // Videos and 3D models, and the number check, run side by side; each updates the screen when it lands.
    const extras = addVisualExtras(v, ctl.signal).then((full) => {
      if (!ctl.signal.aborted) {
        setResult((cur) => (cur?.id === v.id ? { ...cur, research: full.research } : cur));
        setExtrasLoading(false);
      }
      return full;
    });
    const checked = checkVisual(v, ctl.signal)
      .then((ch) => {
        if (!ctl.signal.aborted) {
          setResult((cur) => (cur?.id === v.id ? { ...cur, data: ch.data, check: ch.check } : cur));
          setChecking(false);
        }
        return ch;
      })
      .catch(() => null);
    const [full, ch] = await Promise.all([extras, checked]);
    if (ctl.signal.aborted) return;
    await rememberVisual({ ...full, data: ch?.data ?? full.data, check: ch?.check });
    setRecent(await loadRecentVisuals());
  };

  return (
    <Screen title="Visualizer" back>
      <FadeIn offset={12}>
        <View style={[styles.composer, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
          <SoftGlow color={c.accent} size={260} opacity={0.22} style={{ right: -90, top: -110 }} />
          <SoftGlow color={c.secondary} size={220} opacity={0.18} style={{ left: -80, bottom: -120 }} />
          <Row gap={10}>
            <View style={[styles.wand, { backgroundColor: c.accentSoft }]}>
              <Wand2 size={20} color={c.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3">See any topic explained</T>
              <T variant="small" tone="muted">
                Steps, charts, a mind map, videos and 3D models, with real sources. Uses 3 AI credits, plus 1 when a second AI checks the numbers.
              </T>
            </View>
          </Row>
          <View style={[styles.inputWrap, { backgroundColor: c.bgElevated, borderColor: c.border }]}>
            <Search size={18} color={c.textFaint} />
            <TextInput
              value={topic}
              onChangeText={setTopic}
              placeholder="e.g. How does a transformer work?"
              placeholderTextColor={c.textFaint}
              accessibilityLabel="Topic to visualize"
              returnKeyType="go"
              onSubmitEditing={() => void run()}
              maxLength={200}
              editable={!busy}
              style={[styles.input, type.body, { color: c.text }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              testID="viz-topic"
            />
            {topic && !busy ? <IconButton icon={X} label="Clear topic" size={18} tone="muted" onPress={() => setTopic('')} /> : null}
          </View>
          <Segmented options={LEVELS} value={level} onChange={setLevel} />
          {busy ? (
            <Button title="Stop" variant="secondary" onPress={() => (abort.current?.abort(), setBusy(false))} />
          ) : (
            <Button title="Visualize" icon={Sparkles} size="lg" disabled={topic.trim().length < 3} onPress={() => void run()} testID="viz-go" />
          )}
        </View>
      </FadeIn>

      {busy ? <Loading sources={sources} /> : null}

      {error && !busy ? (
        <Card>
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <AlertTriangle size={20} color={c.warning} />
            <View style={{ flex: 1, gap: 4 }}>
              <T variant="bodyStrong">Couldn’t visualize that</T>
              <T variant="small" tone="muted" testID="viz-error">
                {error}
              </T>
            </View>
          </Row>
          <Row gap={8} wrap>
            <Button title="Try again" size="sm" onPress={() => void run()} />
            <Button title="See a sample" size="sm" variant="secondary" onPress={() => (setError(null), setResult(SAMPLE_VISUALS[0]!))} />
          </Row>
        </Card>
      ) : null}

      {!busy && !result ? (
        <Stack gap={space.md}>
          <T variant="smallStrong" tone="muted">
            Try one
          </T>
          <Row gap={8} wrap>
            {IDEAS.map((i) => (
              <Chip key={i} label={i} onPress={() => void run(i)} />
            ))}
          </Row>
          {recent.length ? (
            <>
              <T variant="smallStrong" tone="muted" style={{ marginTop: 8 }}>
                Recent (saved on this device)
              </T>
              {recent.map((r) => (
                <View key={r.id} style={[styles.recent, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${r.data.title}`} onPress={() => setResult(r)} style={({ pressed }) => [styles.recentMain, pressed && { opacity: 0.8 }]}>
                    <Clock size={18} color={c.textFaint} />
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong" numberOfLines={1}>
                        {r.data.title}
                      </T>
                      <T variant="caption" tone="faint" numberOfLines={1}>
                        {r.data.oneLiner}
                      </T>
                    </View>
                  </Pressable>
                  <IconButton icon={Trash2} label={`Remove ${r.data.title}`} size={18} tone="muted" onPress={() => void forgetVisual(r.id).then(loadRecentVisuals).then(setRecent)} />
                </View>
              ))}
            </>
          ) : null}
          <T variant="smallStrong" tone="muted" style={{ marginTop: 8 }}>
            Samples (built in, not AI)
          </T>
          {SAMPLE_VISUALS.map((s) => (
            <Card key={s.id} onPress={() => setResult(s)} label={`Open sample: ${s.data.title}`} testID={`viz-sample-${s.id}`}>
              <Row gap={10}>
                <BookOpen size={18} color={c.secondary} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{s.data.title}</T>
                  <T variant="caption" tone="faint" numberOfLines={1}>
                    {s.data.oneLiner}
                  </T>
                </View>
                <ArrowRight size={18} color={c.textFaint} />
              </Row>
            </Card>
          ))}
        </Stack>
      ) : null}

      {result && !busy ? <Result v={result} extrasLoading={extrasLoading} checking={checking} onClose={() => (abort.current?.abort(), setExtrasLoading(false), setChecking(false), setResult(null))} /> : null}
      {result && !busy ? <TryNext feature="visualized" topic={result.data.title} /> : null}
    </Screen>
  );
}

const STEPS = ['Reading Wikipedia', 'Writing your visual explanation', 'Then: videos and 3D models'];

/** Real progress, plus the Wikipedia summaries to read while the AI writes (they arrive in a second or two). */
function Loading({ sources }: { sources: VisualSource[] | null }) {
  const { c } = useTheme();
  const at = sources === null ? 0 : 1;
  return (
    <FadeIn offset={8}>
      <Card>
        <Stack gap={10}>
          {STEPS.map((s, i) => (
            <Row key={s} gap={10}>
              {i < at ? (
                <View style={[styles.tick, { backgroundColor: c.accent }]} />
              ) : i === at ? (
                <ActivityIndicator size="small" color={c.accent} accessibilityLabel={`${s}: in progress`} />
              ) : (
                <View style={[styles.tick, { backgroundColor: c.border }]} />
              )}
              <T variant="small" tone={i <= at ? 'default' : 'faint'}>
                {s}
              </T>
            </Row>
          ))}
        </Stack>
      </Card>
      {sources?.length ? (
        <Stack gap={10} style={{ marginTop: space.md }} testID="viz-early-sources">
          <T variant="smallStrong" tone="muted">
            While you wait: a quick overview
          </T>
          {sources.map((s) => (
            <Pressable key={s.url} accessibilityRole="link" accessibilityHint="Opens the article on Wikipedia" onPress={() => open(s.url)} style={({ pressed }) => [styles.source, { borderColor: c.glassBorder, backgroundColor: c.glass }, pressed && { opacity: 0.8 }]}>
              {s.thumbnail ? <Image source={{ uri: s.thumbnail }} style={styles.thumb} /> : null}
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="bodyStrong">{s.title}</T>
                <T variant="small" tone="muted" numberOfLines={5}>
                  {s.extract}
                </T>
                <T variant="caption" style={{ color: c.accent }}>
                  Wikipedia ↗
                </T>
              </View>
            </Pressable>
          ))}
        </Stack>
      ) : (
        <Stack gap={10} style={{ marginTop: space.md }}>
          <Skeleton height={120} />
          <Skeleton height={200} />
        </Stack>
      )}
    </FadeIn>
  );
}

function Panel({ icon: Icon, title, children, right, testID }: { icon: LucideIcon; title: string; children: ReactNode; right?: ReactNode; testID?: string }) {
  const { c } = useTheme();
  return (
    <Card testID={testID}>
      <Row gap={10}>
        <View style={[styles.panelIcon, { backgroundColor: c.accentSoft }]}>
          <Icon size={18} color={c.accent} />
        </View>
        <T variant="h3" style={{ flex: 1 }} accessibilityRole="header">
          {title}
        </T>
        {right}
      </Row>
      {children}
    </Card>
  );
}

/** What the second AI's number check found (ADR-390): an honest summary, with what was fixed and what to double-check. */
function CheckNote({ v, checking }: { v: SavedVisual; checking: boolean }) {
  const { c } = useTheme();
  const st = v.check;
  if (checking) {
    return (
      <Row gap={10} testID="viz-checking" style={[styles.check, { borderColor: c.glassBorder, backgroundColor: c.glass }]}>
        <ActivityIndicator size="small" color={c.accent} accessibilityLabel="Checking the numbers" />
        <T variant="small" tone="muted" style={{ flex: 1 }}>
          A second AI is checking the numbers and worked examples…
        </T>
      </Row>
    );
  }
  if (!st || st.status === 'none') return null;
  const marks: [string, VisualCheckMark][] = st.status === 'checked' ? Object.entries(st.marks) : [];
  const fixed = marks.filter(([, m]) => m.verdict === 'wrong');
  const unsure = marks.filter(([, m]) => m.verdict === 'unsure');
  const ok = st.status === 'checked' && !fixed.length && !unsure.length;
  const head =
    st.status === 'failed'
      ? 'The numbers couldn’t be checked this time. Double-check worked examples before relying on them.'
      : ok
        ? 'A second AI checked the numbers and worked examples and found no mistakes.'
        : [fixed.length ? `A second AI corrected ${fixed.length} ${fixed.length === 1 ? 'item' : 'items'}` : '', unsure.length ? `couldn’t confirm ${unsure.length}` : ''].filter(Boolean).join(' and ') + '.';
  const tone = ok ? c.accent : c.warning;
  return (
    <View testID="viz-check" style={[styles.check, { borderColor: c.glassBorder, backgroundColor: c.glass, flexDirection: 'column', alignItems: 'stretch' }]}>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        {ok ? <ShieldCheck size={18} color={tone} /> : <AlertTriangle size={18} color={tone} />}
        <T variant="small" style={{ flex: 1 }}>
          {head.charAt(0).toUpperCase() + head.slice(1)}
        </T>
      </Row>
      {[...fixed, ...unsure].map(([id, m]) => (
        <T key={id} variant="caption" tone="muted" style={{ marginLeft: 28 }}>
          {m.verdict === 'wrong' ? 'Fixed' : 'Double-check'}: {m.reason || (m.original ? `was “${m.original.slice(0, 120)}”` : 'the AI could not confirm this item')}
        </T>
      ))}
    </View>
  );
}

function Result({ v, onClose, extrasLoading, checking }: { v: SavedVisual; onClose: () => void; extrasLoading?: boolean; checking?: boolean }) {
  const { c } = useTheme();
  const d = v.data;
  const nodes = useMemo(() => mindNodesFromVisual(d), [d]);
  const labs = useMemo(() => relatedByWords(`${v.topic} ${d.title} ${d.mindmap.center}`, SIMS), [v.topic, d]);
  const r = v.research;

  return (
    <Stagger step={70}>
      <View style={[styles.hero, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object)]} testID="viz-result">
        <SoftGlow color={c.accent} size={300} opacity={0.25} style={{ right: -110, top: -140 }} />
        <Row style={{ justifyContent: 'space-between' }}>
          {v.origin === 'sample' ? <Badge label="Sample · not AI" tone="secondary" /> : <Badge label={`AI · ${v.provider ?? 'Learnivo'}`} tone="accent" />}
          <IconButton icon={X} label="Close and visualize something else" size={18} tone="muted" onPress={onClose} />
        </Row>
        <T variant="h1" accessibilityRole="header">
          {d.title}
        </T>
        <T variant="bodyStrong" style={{ color: c.accent }}>
          {d.oneLiner}
        </T>
        <T variant="body" tone="muted">
          {d.summary}
        </T>
        {d.analogy ? (
          <View style={[styles.analogy, { backgroundColor: c.accentSoft }]}>
            <Lightbulb size={18} color={c.accent} />
            <T variant="small" style={{ flex: 1 }}>
              {d.analogy}
            </T>
          </View>
        ) : null}
        <Row gap={8} wrap>
          <Button title="Save as note" icon={NotebookPen} size="sm" variant="secondary" onPress={() => {
            const n = saveVisualAsNote(v);
            toast('Saved to your notes', 'success');
            router.push(`/note/${n.id}` as Href);
          }} testID="viz-save-note" />
          <Button title="Quiz me" icon={ListChecks} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/create', params: { topic: d.title, kinds: 'quiz' } })} />
          <Button title="Ask the tutor" icon={MessageSquare} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/tutor', params: { q: `Explain ${d.title} to me step by step.` } })} />
        </Row>
      </View>

      {v.origin === 'ai' ? <CheckNote v={v} checking={!!checking} /> : null}

      <Panel icon={Sparkles} title="Key points">
        <Stack gap={8}>
          {d.keyPoints.map((p, i) => (
            <Row key={i} gap={10} style={{ alignItems: 'flex-start' }}>
              <View style={[styles.num, { backgroundColor: c.accentSoft }]}>
                <T variant="caption" style={{ color: c.accent }}>
                  {i + 1}
                </T>
              </View>
              <T variant="body" style={{ flex: 1 }}>
                {p}
              </T>
            </Row>
          ))}
        </Stack>
      </Panel>

      {d.sections.map((s, i) => (
        <Panel key={i} icon={KIND[s.kind]} title={s.title} testID={`viz-section-${s.kind}`}>
          {s.kind === 'steps' ? <StepsPlayer s={s} testID={`viz-steps-${i}`} /> : s.kind === 'chart' ? <VisualChart s={s} /> : s.kind === 'compare' ? <CompareTable s={s} /> : <FormulaCard s={s} mark={v.check?.status === 'checked' ? v.check.marks[`s${i}.ex`] : undefined} />}
        </Panel>
      ))}

      <Panel
        icon={GitFork}
        title="Mind map"
        testID="viz-mindmap"
        right={<Button title="Open" size="sm" variant="ghost" onPress={() => {
          const m = saveVisualMindMap(v);
          toast('Saved to Mind maps', 'success');
          router.push(`/mindmap/${m.id}` as Href);
        }} />}
      >
        <MiniMindMap nodes={nodes} />
      </Panel>

      {r.models.length ? <ModelPanel models={r.models} /> : null}

      <Panel icon={PlayCircle} title="Videos" testID="viz-videos">
        {r.videos.map((x) => (
          <View key={x.fileUrl} style={{ gap: 6 }}>
            <VideoFrame v={x} />
            <T variant="caption" tone="faint">
              {x.title}
              {x.author ? ` · ${x.author}` : ''}
              {x.license ? ` · ${x.license}` : ''} · Wikimedia Commons
            </T>
          </View>
        ))}
        {extrasLoading ? (
          <Row gap={10} testID="viz-extras-loading">
            <ActivityIndicator size="small" color={c.accent} accessibilityLabel="Finding videos and 3D models" />
            <T variant="small" tone="muted">
              Finding videos and 3D models…
            </T>
          </Row>
        ) : null}
        {!r.videos.length && !extrasLoading ? (
          <T variant="small" tone="faint">
            No freely licensed video found for this topic. These searches open YouTube:
          </T>
        ) : null}
        <Row gap={8} wrap>
          {r.videoSearches.map((s) => (
            <Button key={s.url} title={`YouTube: ${s.label}`} icon={ExternalLink} size="sm" variant="secondary" onPress={() => open(s.url)} />
          ))}
        </Row>
      </Panel>

      {labs.length ? (
        <Panel icon={FlaskConical} title="Try it in a lab" testID="viz-labs">
          {labs.map((l) => (
            <Pressable key={l.title} accessibilityRole="link" accessibilityLabel={`Open the ${l.title} lab`} onPress={() => router.push(l.href)} style={({ pressed }) => [styles.lab, { borderColor: c.border }, pressed && { opacity: 0.8 }]}>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">{l.title}</T>
                <T variant="caption" tone="faint" numberOfLines={2}>
                  {l.desc}
                </T>
              </View>
              <ArrowRight size={18} color={c.accent} />
            </Pressable>
          ))}
        </Panel>
      ) : null}

      {d.pitfalls.length ? (
        <Panel icon={AlertTriangle} title="Common mistakes">
          <Stack gap={6}>
            {d.pitfalls.map((p, i) => (
              <T key={i} variant="body" tone="muted">
                • {p}
              </T>
            ))}
          </Stack>
        </Panel>
      ) : null}

      <Panel icon={Globe} title="Sources" testID="viz-sources">
        {r.sources.map((s) => (
          <Pressable key={s.url} accessibilityRole="link" accessibilityLabel={`${s.title} on Wikipedia`} onPress={() => open(s.url)} style={({ pressed }) => [styles.source, { borderColor: c.border }, pressed && { opacity: 0.8 }]}>
            {s.thumbnail ? <Image source={{ uri: s.thumbnail }} style={styles.thumb} /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="bodyStrong">{s.title}</T>
              {s.description ? (
                <T variant="caption" tone="faint">
                  {s.description}
                </T>
              ) : null}
              <T variant="small" tone="muted" numberOfLines={3}>
                {s.extract}
              </T>
              <T variant="caption" style={{ color: c.accent }}>
                Wikipedia ↗
              </T>
            </View>
          </Pressable>
        ))}
        <T variant="caption" tone="faint">
          {v.origin === 'sample'
            ? 'A built-in sample written for Learnivo, not generated by AI.'
            : r.sources.length
              ? `The explanation was written by AI (${v.provider ?? 'Learnivo'}) using these articles as reference. AI can still make mistakes; check important facts.`
              : `No reference article was found, so the explanation is from the AI’s (${v.provider ?? 'Learnivo'}) general knowledge. Check important facts.`}
        </T>
      </Panel>
    </Stagger>
  );
}

function ModelPanel({ models }: { models: VisualModel[] }) {
  const { c } = useTheme();
  const [pick, setPick] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const m = models[Math.min(pick, models.length - 1)]!;
  // Several models often share a name ("Chloroplast" four times): add the author, then a number, so each button differs.
  const short = (t: string) => (t.length > 28 ? `${t.slice(0, 27)}…` : t);
  const labels = models.map((x) => (models.filter((y) => y.name === x.name).length > 1 ? `${short(x.name)} · ${x.author}` : short(x.name)));
  const chipLabels = labels.map((l, i) => (labels.filter((k) => k === l).length > 1 ? `${l} (${labels.slice(0, i + 1).filter((k) => k === l).length})` : l));
  return (
    <Panel icon={Box} title="3D model" testID="viz-model">
      {models.length > 1 ? (
        <Row gap={8} wrap>
          {models.map((x, i) => (
            <Chip key={x.uid} label={chipLabels[i]!} selected={i === pick} onPress={() => (setPick(i), setLoaded(false))} />
          ))}
        </Row>
      ) : null}
      <View style={[styles.stage, { backgroundColor: c.bgElevated, borderColor: c.glassBorder }]}>
        {loaded ? (
          <ModelFrame key={m.uid} url={m.embedUrl} title={m.name} />
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={`Load the 3D model ${m.name}`} onPress={() => setLoaded(true)} style={styles.poster} testID="viz-model-load">
            {m.thumbnail ? <Image source={{ uri: m.thumbnail }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
            <View style={[styles.loadBtn, { backgroundColor: c.accent }]}>
              <Box size={18} color={c.accentText} />
              <T variant="smallStrong" style={{ color: c.accentText }}>
                Load 3D model
              </T>
            </View>
          </Pressable>
        )}
      </View>
      <T variant="caption" tone="faint">
        “{m.name}” by {m.author}
        {m.license ? ` · ${m.license}` : ''} · shown with Sketchfab’s viewer. Drag to rotate, pinch or scroll to zoom.
      </T>
      <Button title="View on Sketchfab" icon={ExternalLink} size="sm" variant="ghost" onPress={() => open(m.pageUrl)} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: space.md, borderRadius: radius.lg, borderWidth: 1 },
  composer: { borderRadius: 26, borderWidth: 1, padding: space.lg, gap: space.md, overflow: 'hidden' },
  wand: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, borderRadius: radius.lg, borderWidth: 1, paddingLeft: 14, paddingRight: 6 },
  input: { flex: 1, minHeight: 52, paddingVertical: 0 },
  recent: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, paddingRight: 6 },
  recentMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, minHeight: 56 },
  tick: { width: 12, height: 12, borderRadius: 6, marginHorizontal: 4 },
  hero: { borderRadius: 26, borderWidth: 1, padding: space.lg, gap: 10, overflow: 'hidden' },
  analogy: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, alignItems: 'flex-start' },
  panelIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stage: { height: 320, borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  poster: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999 },
  lab: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  source: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  thumb: { width: 56, height: 56, borderRadius: 10 },
});
