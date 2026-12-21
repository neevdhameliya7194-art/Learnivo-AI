import { PYQ_EXAMS, childrenMap, plainText, pyqChapter, PYQ_SUBJECT_LABEL, rootOf, studyPackCounts, type MindNode, type StudyPack } from '@learnivo/shared';
import { BOARD_SUBJECT_NAMES, boardChapter } from '@learnivo/shared/src/board';
import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, Check, CircleHelp, FileDown, FlaskConical, GitFork, Layers, Lightbulb, Maximize2, NotebookText, RotateCcw, RotateCw, Save, SearchX, Sigma, Sparkles, X } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { GradientFill } from '@/components/ui/Gradient';
import { Markdown } from '@/components/ui/Markdown';
import { StudyDiagramView } from '@/components/StudyDiagramView';
import { StudyFigureView } from '@/components/StudyFigureView';
import { MathFormula } from '@/components/ui/MathView';
import { Badge, Button, Card, EmptyState, Row, Screen, Segmented, Skeleton, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { haptic, NATIVE_DRIVER } from '@/components/ui/motion';
import { packDeck, packKey, savePackDeck, studyPdfUrl, useStudyPack, type PdfKind } from '@/services/studyPacks';
import { getState } from '@/stores/db';
import { DarkScope, useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type View_ = 'notes' | 'formulas' | 'cards' | 'map' | 'traps';
const VIEWS: View_[] = ['notes', 'formulas', 'cards', 'map', 'traps'];

/** A JEE / NEET chapter or a Class 8–10 board chapter, as the study pack screen needs it. */
function packChapter(id: string): { id: string; name: string; subtitle: string } | null {
  const p = pyqChapter(id);
  if (p) return { id: p.id, name: p.name, subtitle: `${PYQ_SUBJECT_LABEL[p.subject]} · Class ${p.cls}` };
  const b = boardChapter(id);
  if (b) return { id: b.id, name: b.name, subtitle: `${BOARD_SUBJECT_NAMES[b.subject]} · Class ${b.cls}` };
  return null;
}

/** A chapter's Learnivo study pack (ADR-280): short notes, formula sheet, flashcards and exam traps. */
export default function StudyPackScreen() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ chapter?: string; exam?: string; view?: string }>();
  const chapter = packChapter(String(params.chapter ?? ''));
  const exam = PYQ_EXAMS.find((e) => e.id === params.exam) ?? null;
  const key = chapter ? packKey(chapter.id, exam?.id) : '';
  const state = useStudyPack(key);
  const [view, setView] = useState<View_>(VIEWS.includes(params.view as View_) ? (params.view as View_) : 'notes');

  if (!chapter) {
    return (
      <Screen title="Study pack" back>
        <EmptyState icon={SearchX} title="Chapter not found" action="Chapter-wise PYQs" onAction={() => router.replace('/pyq')} />
      </Screen>
    );
  }
  const pack = state.status === 'ready' ? state.pack : null;
  const counts = pack ? studyPackCounts(pack) : null;

  return (
    <Screen title={chapter.name} subtitle={`${exam ? `${exam.name} · ` : ''}${chapter.subtitle} · Learnivo short notes`} back>
      {state.status === 'loading' ? (
        <Stack gap={space.md}>
          <Skeleton height={120} />
          <Skeleton height={200} />
        </Stack>
      ) : !pack || !counts ? (
        <EmptyState icon={NotebookText} title="Not ready yet" body="Learnivo’s notes for this chapter aren’t written yet, or can’t load offline. Try the NCERT chapter or make your own notes." action="Back to the chapter" onAction={() => router.back()} />
      ) : (
        <>
          <Segmented
            options={[
              { value: 'notes' as View_, label: 'Notes', icon: NotebookText },
              { value: 'formulas' as View_, label: 'Formula', icon: Sigma },
              { value: 'cards' as View_, label: `Cards`, icon: Layers },
              ...(pack.mindmap.length ? [{ value: 'map' as View_, label: 'Map', icon: GitFork }] : []),
              { value: 'traps' as View_, label: 'Traps', icon: AlertTriangle },
            ]}
            value={view}
            onChange={setView}
          />
          {view === 'notes' ? <Notes pack={pack} /> : view === 'formulas' ? <Formulas pack={pack} /> : view === 'cards' ? <Flashcards pack={pack} chapterId={key} title={exam ? `${chapter.name} (${exam.name})` : chapter.name} /> : view === 'map' && pack.mindmap.length ? <MindMapView nodes={pack.mindmap} title={chapter.name} /> : <Traps pack={pack} />}
          <Card>
            <Stack gap={space.sm}>
              <Row gap={6} style={{ alignItems: 'center' }}>
                <FileDown size={18} color={c.accent} />
                <T variant="bodyStrong">Download as PDF</T>
              </Row>
              <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
                {([
                  ['notes', 'Notes', NotebookText],
                  ['cards', 'Flashcards', Layers],
                  ['map', 'Mind map', GitFork],
                ] as const).map(([kind, label, Icon]) => (
                  <Button key={kind} title={label} icon={Icon} variant="secondary" onPress={() => void WebBrowser.openBrowserAsync(studyPdfUrl(key, kind as PdfKind))} style={{ flexGrow: 1 }} testID={`study-pdf-${kind}`} />
                ))}
              </Row>
            </Stack>
          </Card>
          <T variant="small" tone="muted" style={{ textAlign: 'center' }}>
            Written for Learnivo by an AI model and checked point by point by two more AI models. Spot a mistake? Tell us from Profile → Feedback.
          </T>
        </>
      )}
    </Screen>
  );
}

const BRANCH_TINTS = ['accent', 'secondary', 'success', 'warning', 'danger'] as const;

/** The chapter's mind map as coloured branches (reads well on a phone and with a screen reader), plus the full pan-and-zoom map. */
function MindMapView({ nodes, title }: { nodes: MindNode[]; title: string }) {
  const { c } = useTheme();
  const root = rootOf(nodes);
  const kids = childrenMap(nodes);
  const [opened, setOpened] = useState(false);
  if (!root) return null;
  const open = () => {
    const map = getState().create('mindmaps', {
      title: `${title} (Learnivo)`,
      subjectId: null,
      topicName: title,
      nodes: nodes.map((n) => ({ ...n, label: plainText(n.label), ...(n.note ? { note: plainText(n.note) } : {}) })),
      origin: 'import',
      provider: null,
      sourceDocId: null,
    });
    setOpened(true);
    router.push({ pathname: '/mindmap/[id]', params: { id: map.id } });
  };
  const sub = (id: string, depth: number): ReactNode =>
    (kids.get(id) ?? []).map((n) => (
      <View key={n.id} style={{ marginLeft: depth * 14, gap: 2 }}>
        <Row gap={6} style={{ alignItems: 'flex-start' }}>
          <View style={[styles.mapDot, { backgroundColor: depth ? c.textFaint : c.text }]} />
          <View style={{ flex: 1 }}>
            <Markdown source={depth ? n.label : `**${n.label}**`} compact />
            {n.note ? <T variant="small" tone="muted">{plainText(n.note)}</T> : null}
          </View>
        </Row>
        {sub(n.id, depth + 1)}
      </View>
    ));
  return (
    <Stack gap={space.md} testID="study-map">
      <View style={[styles.mapRoot, { backgroundColor: c.accent }]}>
        <GitFork size={18} color={c.accentText} />
        <T variant="h3" style={{ color: c.accentText, flex: 1 }}>
          {plainText(root.label)}
        </T>
      </View>
      {(kids.get(root.id) ?? []).map((b, i) => {
        const tint = c[BRANCH_TINTS[i % BRANCH_TINTS.length]];
        return (
          <View key={b.id} style={[styles.branch, { backgroundColor: c.card, borderColor: c.border }]}>
            <View style={[styles.stripe, { backgroundColor: tint }]} />
            <View style={{ flex: 1, gap: 6 }}>
              <Row gap={8} style={{ alignItems: 'center' }}>
                <View style={[styles.mapBubble, { backgroundColor: tint }]} />
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {plainText(b.label)}
                </T>
              </Row>
              {b.note ? <T variant="small" tone="muted">{plainText(b.note)}</T> : null}
              {sub(b.id, 0)}
            </View>
          </View>
        );
      })}
      <Button title={opened ? 'Saved to your mind maps' : 'Open full mind map'} icon={Maximize2} variant="secondary" onPress={open} testID="study-map-open" />
    </Stack>
  );
}

function Hero({ pack }: { pack: StudyPack }) {
  const { c } = useTheme();
  const n = studyPackCounts(pack);
  return (
    <View style={[styles.hero, { borderColor: c.border }]} testID="study-hero">
      <GradientFill colors={[c.accentSoft, c.secondarySoft]} />
      <Row gap={space.xs}>
        <Sparkles size={16} color={c.accent} />
        <T variant="caption" tone="accent">
          CHAPTER IN A MINUTE
        </T>
      </Row>
      {pack.overview ? <T variant="body">{pack.overview}</T> : null}
      <Row gap={space.xs} wrap>
        <Badge label={`${n.points} key points`} />
        {n.formulas ? <Badge label={`${n.formulas} formulas`} /> : null}
        <Badge label={`${n.cards} flashcards`} />
      </Row>
    </View>
  );
}

function Notes({ pack }: { pack: StudyPack }) {
  const { c } = useTheme();
  const tints = [c.accent, c.secondary, c.warning, c.success];
  return (
    <Stack gap={space.md} testID="study-notes">
      <Hero pack={pack} />
      {pack.sections.map((s, i) => {
        const tint = tints[i % tints.length]!;
        return (
          <View key={plainText(s.title)} style={[styles.section, { backgroundColor: c.card, borderColor: c.border }]}>
            <View style={[styles.stripe, { backgroundColor: tint }]} />
            <View style={{ flex: 1, gap: space.sm }}>
              <Row gap={space.sm}>
                <View style={[styles.num, { backgroundColor: tint }]}>
                  <T variant="smallStrong" style={{ color: c.bg }}>
                    {i + 1}
                  </T>
                </View>
                <T variant="h3" style={{ flex: 1 }} accessibilityRole="header">
                  {plainText(s.title)}
                </T>
              </Row>
              <Markdown source={s.points.map((p) => `- ${p}`).join('\n')} compact />
              {s.figure ? <StudyFigureView figure={s.figure} /> : null}
{s.diagram ? <StudyDiagramView diagram={s.diagram} /> : null}
              {s.example ? (
                <View style={[styles.example, { borderColor: tint, backgroundColor: c.cardAlt }]} testID="study-example">
                  <T variant="smallStrong" style={{ color: tint }}>
                    Worked example
                  </T>
                  <Markdown source={s.example} compact />
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
      {pack.tips.length ? (
        <Card>
          <Stack gap={space.sm}>
            <Row gap={space.xs}>
              <Lightbulb size={18} color={c.warning} />
              <T variant="bodyStrong">What the exam asks</T>
            </Row>
            <Markdown source={pack.tips.map((t) => `- ${t}`).join('\n')} compact />
          </Stack>
        </Card>
      ) : null}
    </Stack>
  );
}

function Formulas({ pack }: { pack: StudyPack }) {
  const { c } = useTheme();
  if (!pack.formulas.length) return <EmptyState icon={FlaskConical} title="No formulas here" body="This chapter is about ideas and facts rather than formulas. The notes and flashcards cover it." />;
  return (
    <Stack gap={space.sm} testID="study-formulas">
      {pack.formulas.map((f, i) => (
        <View key={`${f.name}-${i}`} style={[styles.formula, { backgroundColor: c.card, borderColor: c.border }]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="bodyStrong" style={{ flex: 1 }}>
              {f.name}
            </T>
            <T variant="caption" tone="muted">{`#${i + 1}`}</T>
          </Row>
          <View style={[styles.formulaBox, { backgroundColor: c.secondarySoft }]}>
            <MathFormula tex={f.tex} display size={18} color={c.text} />
          </View>
          {f.note ? <Markdown source={f.note} compact /> : null}
        </View>
      ))}
    </Stack>
  );
}

function Traps({ pack }: { pack: StudyPack }) {
  const { c } = useTheme();
  if (!pack.traps.length) return <EmptyState icon={AlertTriangle} title="No traps listed" body="See the notes and flashcards for this chapter." />;
  return (
    <Stack gap={space.sm} testID="study-traps">
      {pack.traps.map((t, i) => (
        <View key={i} style={[styles.trap, { backgroundColor: c.dangerSoft, borderColor: c.border }]}>
          <AlertTriangle size={18} color={c.danger} />
          <View style={{ flex: 1 }}>
            <Markdown source={t} compact />
          </View>
        </View>
      ))}
    </Stack>
  );
}

/** Deep two-tone fills for the card fronts (white text reads on both ends); the first colour also tints the answer side. */
const CARD_TINTS: string[][] = [
  ['#0F766E', '#0E7490'],
  ['#4338CA', '#6D28D9'],
  ['#B45309', '#C2410C'],
  ['#BE123C', '#9D174D'],
  ['#0369A1', '#1D4ED8'],
  ['#15803D', '#0F766E'],
  ['#7C3AED', '#A21CAF'],
];

/** A deck you flip through: tap to turn the card, then say whether you knew it. */
function Flashcards({ pack, chapterId, title }: { pack: StudyPack; chapterId: string; title: string }) {
  const { c, reducedMotion } = useTheme();
  const [order, setOrder] = useState(() => pack.flashcards.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<number[]>([]);
  const [learning, setLearning] = useState<number[]>([]);
  const [saved, setSaved] = useState(() => !!packDeck(chapterId));
  const [turn] = useState(() => new Animated.Value(0));

  const done = pos >= order.length;
  const card = done ? null : pack.flashcards[order[pos]!]!;
  const flip = () => {
    haptic();
    const to = flipped ? 0 : 1;
    setFlipped(!flipped);
    if (reducedMotion) turn.setValue(to);
    else Animated.spring(turn, { toValue: to, useNativeDriver: NATIVE_DRIVER, speed: 14, bounciness: 4 }).start();
  };
  const next = (knewIt: boolean) => {
    haptic(knewIt ? 'success' : 'light');
    const i = order[pos]!;
    if (knewIt) setKnown((k) => [...k, i]);
    else setLearning((l) => [...l, i]);
    setFlipped(false);
    turn.setValue(0);
    setPos(pos + 1);
  };
  const restart = (only?: number[]) => {
    setOrder(only && only.length ? only : pack.flashcards.map((_, i) => i));
    setPos(0);
    setKnown([]);
    setLearning([]);
    setFlipped(false);
    turn.setValue(0);
  };
  const save = () => {
    const r = savePackDeck(chapterId, title, pack);
    setSaved(true);
    toast(r.existing ? 'Already in your decks' : `Added ${pack.flashcards.length} cards to your decks`, 'success');
  };

  const front = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const back = turn.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  return (
    <Stack gap={space.md} testID="study-cards">
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="smallStrong" testID="study-card-count">{done ? 'Done' : `${pos + 1} / ${order.length}`}</T>
        <Row gap={space.sm}>
          <Badge label={`Knew ${known.length}`} />
          <Badge label={`Learning ${learning.length}`} tone="danger" />
        </Row>
      </Row>
      <View style={styles.trail} accessible accessibilityRole="progressbar" accessibilityLabel={`${pos} of ${order.length} cards done`}>
        {order.map((i, k) => (
          <View key={k} style={[styles.dot, { backgroundColor: known.includes(i) && k < pos ? c.success : learning.includes(i) && k < pos ? c.danger : k === pos ? CARD_TINTS[i % CARD_TINTS.length]![0] : c.border }, k === pos && styles.dotNow]} />
        ))}
      </View>

      {card ? (
        <>
          <Pressable onPress={flip} accessibilityRole="button" accessibilityLabel={flipped ? `Answer: ${card.back}. Tap to see the question.` : `Question: ${card.front}. Tap to see the answer.`} testID="study-card">
            <View style={styles.cardWrap}>
              {pos + 2 < order.length ? <View aria-hidden style={[styles.stack, { backgroundColor: CARD_TINTS[order[pos + 2]! % CARD_TINTS.length]![1], transform: [{ rotate: '4deg' }, { translateY: 10 }] }]} /> : null}
              {pos + 1 < order.length ? <View aria-hidden style={[styles.stack, { backgroundColor: CARD_TINTS[order[pos + 1]! % CARD_TINTS.length]![0], opacity: 0.55, transform: [{ rotate: '-3deg' }, { translateY: 6 }] }]} /> : null}
              <Animated.View style={[styles.face, { borderColor: 'transparent', transform: [{ perspective: 1000 }, { rotateY: front }] }]}>
                <GradientFill colors={CARD_TINTS[order[pos]! % CARD_TINTS.length]!} angle="diagonal" />
                <DarkScope>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={styles.faceIcon}>
                      <CircleHelp size={22} color="#FFFFFF" />
                    </View>
                    <T variant="caption" style={{ color: 'rgba(255,255,255,0.85)', letterSpacing: 1.5 }}>
                      {`QUESTION ${pos + 1}`}
                    </T>
                  </Row>
                  <View style={styles.faceBody}>
                    <Markdown source={card.front} mathColor="#FFFFFF" />
                  </View>
                  <Row gap={space.xs} style={{ justifyContent: 'center' }}>
                    <RotateCw size={14} color="rgba(255,255,255,0.8)" />
                    <T variant="small" style={{ color: 'rgba(255,255,255,0.8)' }}>
                      Tap to flip
                    </T>
                  </Row>
                </DarkScope>
              </Animated.View>
              <Animated.View style={[styles.face, styles.faceBack, { backgroundColor: c.card, borderColor: CARD_TINTS[order[pos]! % CARD_TINTS.length]![0], transform: [{ perspective: 1000 }, { rotateY: back }] }]}>
                <GradientFill colors={[CARD_TINTS[order[pos]! % CARD_TINTS.length]![0] + '33', 'rgba(0,0,0,0)']} angle="vertical" />
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={[styles.faceIcon, { backgroundColor: CARD_TINTS[order[pos]! % CARD_TINTS.length]![0] }]}>
                    <Lightbulb size={22} color="#FFFFFF" />
                  </View>
                  <T variant="caption" tone="muted" style={{ letterSpacing: 1.5 }}>
                    ANSWER
                  </T>
                </Row>
                <View style={styles.faceBody}>
                  <Markdown source={card.back} />
                </View>
                <T variant="small" tone="muted" style={{ textAlign: 'center' }}>
                  Did you know it?
                </T>
              </Animated.View>
            </View>
          </Pressable>
          <Row>
            <Button title="Still learning" icon={X} variant="secondary" onPress={() => next(false)} style={{ flex: 1 }} testID="study-card-learning" />
            <Button title="Got it" icon={Check} onPress={() => next(true)} style={{ flex: 1 }} testID="study-card-known" />
          </Row>
        </>
      ) : (
        <Card testID="study-card-summary">
          <Stack gap={space.sm}>
            <Row gap={space.md}>
              <View style={[styles.score, { borderColor: known.length >= order.length * 0.8 ? c.success : c.warning }]}>
                <T variant="h2">{`${order.length ? Math.round((known.length / order.length) * 100) : 0}%`}</T>
              </View>
              <T variant="h3" style={{ flex: 1 }}>{`You knew ${known.length} of ${order.length}`}</T>
            </Row>
            <T variant="small" tone="muted">
              {learning.length ? 'Go through the ones you’re still learning again, or save the deck so spaced repetition brings them back on time.' : 'All known. Save the deck to keep it fresh with spaced repetition.'}
            </T>
            {learning.length ? <Button title={`Review ${learning.length} again`} icon={RotateCcw} onPress={() => restart(learning)} testID="study-card-again" /> : null}
            <Button title="Start over" icon={RotateCcw} variant="secondary" onPress={() => restart()} />
          </Stack>
        </Card>
      )}
      <Button title={saved ? 'Saved to your decks' : 'Save to my decks'} icon={Save} variant="ghost" disabled={saved} onPress={save} testID="study-card-save" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  example: { borderWidth: 1, borderLeftWidth: 4, borderRadius: radius.md, padding: space.sm, gap: 4 },
  mapRoot: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.lg, padding: space.md },
  branch: { flexDirection: 'row', gap: space.md, borderRadius: radius.lg, borderWidth: 1, padding: space.md, overflow: 'hidden' },
  mapBubble: { width: 12, height: 12, borderRadius: 6 },
  mapDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  hero: { borderRadius: radius.xl, borderWidth: 1, padding: space.lg, gap: space.sm, overflow: 'hidden' },
  section: { flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, padding: space.lg, paddingLeft: space.lg + 6, gap: space.sm, overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  num: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  formula: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, gap: space.sm },
  formulaBox: { borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.sm, alignItems: 'center' },
  trap: { flexDirection: 'row', gap: space.sm, borderRadius: radius.lg, borderWidth: 1, padding: space.md, alignItems: 'flex-start' },
  cardWrap: { minHeight: 260 },
  trail: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotNow: { width: 20 },
  stack: { position: 'absolute', top: 0, left: 12, right: 12, bottom: 0, borderRadius: radius.xl },
  faceIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  score: { width: 72, height: 72, borderRadius: 36, borderWidth: 5, alignItems: 'center', justifyContent: 'center' },
  face: { minHeight: 300, borderRadius: radius.xl, borderWidth: 1.5, padding: space.xl, gap: space.md, backfaceVisibility: 'hidden', overflow: 'hidden', justifyContent: 'space-between' },
  faceBack: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  faceBody: { flex: 1, justifyContent: 'center' },
});
