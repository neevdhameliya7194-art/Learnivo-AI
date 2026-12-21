import { BOARD_SUBJECT_NAMES, boardChapter } from '@learnivo/shared/src/board';
import { layoutMindMap, MIND_LAYOUT, plainText, pyqChapter, PYQ_EXAMS, PYQ_SUBJECT_LABEL, type MindNode, type StudyPack } from '@learnivo/shared';
import { useLocalSearchParams } from 'expo-router';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';
import { GradientFill } from '@/components/ui/Gradient';
import { Markdown } from '@/components/ui/Markdown';
import { StudyDiagramView } from '@/components/StudyDiagramView';
import { StudyFigureView } from '@/components/StudyFigureView';
import { MathFormula } from '@/components/ui/MathView';
import { packKey, useStudyPack } from '@/services/studyPacks';
import { DarkScope, LightScope } from '@/theme/ThemeProvider';

/**
 * Print layouts of a chapter study pack (ADR-280), one per PDF: notes (with the formula sheet, traps and
 * exam tips), fold-and-test flashcards, and a colour mind map. Uses the app's own Markdown and maths
 * rendering on white pages; the build prints them to /study/pdf/<pack>-<kind>.pdf.
 */
const NAVY = '#0B1325';
const INK = '#0F172A';
const MUTED = '#475569';
const TEAL = '#087E70';
const LINE = '#E2E8F0';
const TINTS = ['#087E70', '#4F46E5', '#C2410C', '#BE123C', '#0369A1', '#7C3AED', '#15803D'];
const SOFT = ['#E6F6F3', '#EEF0FF', '#FFF1E8', '#FFEBEF', '#E6F3FB', '#F3ECFF', '#E8F6EC'];

type Kind = 'notes' | 'cards' | 'map';

function chapterInfo(id: string): { name: string; line: string } | null {
  const p = pyqChapter(id);
  if (p) return { name: p.name, line: `${PYQ_SUBJECT_LABEL[p.subject]} · Class ${p.cls}` };
  const b = boardChapter(id);
  if (b) return { name: b.name, line: `${BOARD_SUBJECT_NAMES[b.subject]} · Class ${b.cls}` };
  return null;
}

function Cover({ title, kindLabel, line, exam, children }: { title: string; kindLabel: string; line: string; exam: string | null; children?: ReactNode }) {
  return (
    <View style={s.cover}>
      <View style={s.coverTop}>
        <Text style={s.brand}>LEARNIVO</Text>
        <Text style={s.kind}>{kindLabel}</Text>
      </View>
      <Text style={s.h1}>{title}</Text>
      <View style={s.chips}>
        {exam ? <Text style={[s.chip, { backgroundColor: '#25E8C0', color: NAVY }]}>{exam}</Text> : null}
        <Text style={[s.chip, { backgroundColor: 'rgba(255,255,255,0.12)', color: '#E2E8F0' }]}>{line}</Text>
      </View>
      {children}
    </View>
  );
}

function Notes({ p }: { p: StudyPack }) {
  return (
    <>
      <Text style={s.h2}>Short notes</Text>
      {p.sections.map((sec, i) => (
        <View key={sec.title} testID="print-block" style={[s.section, { backgroundColor: SOFT[i % SOFT.length], borderLeftColor: TINTS[i % TINTS.length] }]}>
          <View style={s.secHead}>
            <Text style={[s.num, { backgroundColor: TINTS[i % TINTS.length] }]}>{i + 1}</Text>
            <Text style={s.h3}>{plainText(sec.title)}</Text>
          </View>
          <Markdown source={sec.points.map((x) => `- ${x}`).join('\n')} compact />
          {sec.figure ? <StudyFigureView figure={sec.figure} print /> : null}
{sec.diagram ? <StudyDiagramView diagram={sec.diagram} /> : null}
          {sec.example ? (
            <View style={[s.example, { borderColor: TINTS[i % TINTS.length] }]}>
              <Text style={[s.exTag, { color: TINTS[i % TINTS.length] }]}>WORKED EXAMPLE</Text>
              <Markdown source={sec.example} compact />
            </View>
          ) : null}
        </View>
      ))}
      {p.formulas.length ? (
        <>
          <Text style={s.h2}>Formula sheet</Text>
          <View style={s.grid}>
            {p.formulas.map((f, i) => (
              <View key={f.name} testID="print-block" style={s.formula}>
                <Text style={[s.fname, { color: TINTS[i % TINTS.length] }]}>{f.name}</Text>
                <View style={s.formulaBox}>
                  <MathFormula tex={f.tex} display size={16} color={INK} />
                </View>
                {f.note ? <Markdown source={f.note} compact /> : null}
              </View>
            ))}
          </View>
        </>
      ) : null}
      {p.traps.length ? (
        <>
          <Text style={s.h2}>Exam traps</Text>
          {p.traps.map((t) => (
            <View key={t} testID="print-block" style={[s.callout, { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' }]}>
              <Text style={[s.calloutTag, { color: '#BE123C' }]}>AVOID</Text>
              <View style={{ flex: 1 }}>
                <Markdown source={t} compact />
              </View>
            </View>
          ))}
        </>
      ) : null}
      {p.tips.length ? (
        <>
          <Text style={s.h2}>What the exam asks</Text>
          {p.tips.map((t) => (
            <View key={t} testID="print-block" style={[s.callout, { backgroundColor: '#E6F6F3', borderColor: '#A7E3D6' }]}>
              <Text style={[s.calloutTag, { color: TEAL }]}>TIP</Text>
              <View style={{ flex: 1 }}>
                <Markdown source={t} compact />
              </View>
            </View>
          ))}
        </>
      ) : null}
    </>
  );
}

/** Deep two-tone fills for card fronts (white text reads on both ends). */
const CARD_FILLS: string[][] = [
  ['#0F766E', '#0E7490'],
  ['#4338CA', '#6D28D9'],
  ['#B45309', '#C2410C'],
  ['#BE123C', '#9D174D'],
  ['#0369A1', '#1D4ED8'],
  ['#15803D', '#0F766E'],
  ['#7C3AED', '#A21CAF'],
];

function Cards({ p }: { p: StudyPack }) {
  return (
    <>
      <View style={s.howRow}>
        {['1  Read the question', '2  Say your answer aloud', '3  Fold up to check', '4  Tick it when you know it'].map((t) => (
          <Text key={t} style={s.howStep}>
            {t}
          </Text>
        ))}
      </View>
      <View style={s.cardGrid}>
        {p.flashcards.map((f, i) => {
          const fill = CARD_FILLS[i % CARD_FILLS.length]!;
          return (
            <View key={i} testID="print-block" style={[s.card, { borderColor: fill[0] }]}>
              <View style={s.cardFront}>
                <GradientFill colors={fill} angle="diagonal" />
                <DarkScope>
                  <View style={s.cardHead}>
                    <Text style={s.cardNo}>{i + 1}</Text>
                    <Text style={s.qMark}>?</Text>
                  </View>
                  <Markdown source={f.front} compact />
                </DarkScope>
              </View>
              <View style={s.foldRow}>
                <View style={s.fold} />
                <Text style={s.foldText}>✂ fold</Text>
                <View style={s.fold} />
              </View>
              <View style={[s.cardBack, { backgroundColor: SOFT[i % SOFT.length] }]}>
                <View style={s.cardHead}>
                  <Text style={[s.answerTag, { color: fill[0] }]}>💡 ANSWER</Text>
                  <Text style={s.tick}>☐ Got it</Text>
                </View>
                <Markdown source={f.back} compact />
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}

/** The whole map, drawn left to right with one colour per main branch. */
function MapPicture({ nodes }: { nodes: MindNode[] }) {
  const clean = nodes.map((n) => ({ ...n, label: plainText(n.label) }));
  const { boxes, width, height } = layoutMindMap(clean);
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const branchOf = new Map<string, number>();
  boxes.filter((b) => b.depth === 1).forEach((b, i) => branchOf.set(b.id, i));
  const colourOf = (id: string): number => {
    let b = byId.get(id);
    while (b && b.depth > 1 && b.parentId) b = byId.get(b.parentId);
    return b ? (branchOf.get(b.id) ?? 0) : 0;
  };
  const scale = Math.min(960 / width, 430 / height, 1.6);
  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`}>
        {boxes.map((b) => {
          const p = b.parentId ? byId.get(b.parentId) : undefined;
          if (!p) return null;
          const x1 = p.x + p.w;
          const y1 = p.y + p.h / 2;
          const x2 = b.x;
          const y2 = b.y + b.h / 2;
          const mx = (x1 + x2) / 2;
          return <Path key={`l${b.id}`} d={`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`} fill="none" stroke={TINTS[colourOf(b.id) % TINTS.length]} strokeWidth={b.depth === 1 ? 3 : 1.8} />;
        })}
        {boxes.map((b) => {
          const i = colourOf(b.id) % TINTS.length;
          const fill = b.depth === 0 ? NAVY : b.depth === 1 ? TINTS[i] : SOFT[i];
          const text = b.depth < 2 ? '#FFFFFF' : INK;
          return [
            <Rect key={`r${b.id}`} x={b.x} y={b.y} width={b.w} height={b.h} rx={b.depth === 0 ? 16 : 10} fill={fill} stroke={TINTS[i]} strokeWidth={b.depth > 1 ? 1.2 : 0} />,
            ...b.lines.map((line, k) => (
              <SvgText key={`t${b.id}${k}`} x={b.x + b.w / 2} y={b.y + MIND_LAYOUT.padY + MIND_LAYOUT.lineH * (k + 0.75)} textAnchor="middle" fontFamily="Inter, Segoe UI, Arial, sans-serif" fontSize={13} fontWeight={b.depth < 2 ? '700' : '500'} fill={text}>
                {line}
              </SvgText>
            )),
          ];
        })}
      </Svg>
    </View>
  );
}

function MapPage({ p }: { p: StudyPack }) {
  const notes = p.mindmap.filter((n) => n.note);
  return (
    <>
      <MapPicture nodes={p.mindmap} />
      {notes.length ? (
        <View style={s.mapNotes}>
          {notes.map((n) => (
            <Text key={n.id} style={s.mapNote}>
              <Text style={{ fontWeight: '700', color: INK }}>{plainText(n.label)}: </Text>
              {plainText(n.note ?? '')}
            </Text>
          ))}
        </View>
      ) : null}
    </>
  );
}

export default function StudyPrint() {
  return (
    <LightScope>
      <PrintPage />
    </LightScope>
  );
}

function PrintPage() {
  const params = useLocalSearchParams<{ chapter?: string; exam?: string; kind?: string }>();
  const id = String(params.chapter ?? '');
  const info = chapterInfo(id);
  const exam = PYQ_EXAMS.find((e) => e.id === params.exam) ?? null;
  const kind: Kind = params.kind === 'cards' || params.kind === 'map' ? params.kind : 'notes';
  const state = useStudyPack(info ? packKey(id, exam?.id) : '');
  if (!info || state.status !== 'ready') {
    return <Text style={{ padding: 24 }}>{state.status === 'loading' ? 'Loading…' : 'No study pack for this chapter.'}</Text>;
  }
  const p = state.pack;
  const label = kind === 'notes' ? 'SHORT NOTES' : kind === 'cards' ? `FLASHCARDS · ${p.flashcards.length}` : 'MIND MAP';
  return (
    <ScrollView style={{ backgroundColor: '#FFFFFF' }} contentContainerStyle={[s.page, kind === 'map' && { maxWidth: 1100 }]} testID={`study-print-${kind}`}>
      <Cover title={info.name} kindLabel={label} line={info.line} exam={exam?.name ?? null}>
        {kind === 'notes' && p.overview ? <Text style={s.overview}>{plainText(p.overview)}</Text> : null}
      </Cover>
      {kind === 'notes' ? <Notes p={p} /> : kind === 'cards' ? <Cards p={p} /> : p.mindmap.length ? <MapPage p={p} /> : <Text>No mind map for this chapter.</Text>}
      <Text style={[s.foot, kind === 'map' && { marginTop: 4 }]}>Written for Learnivo by an AI model and checked item by item by two more. Confirm with your NCERT book. Free to share for study.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 24, gap: 10, maxWidth: 820, alignSelf: 'center', width: '100%', backgroundColor: '#FFFFFF' },
  cover: { backgroundColor: NAVY, borderRadius: 18, padding: 22, gap: 8, marginBottom: 4 },
  coverTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#25E8C0', fontWeight: '800', fontSize: 12, letterSpacing: 3 },
  kind: { color: '#94A3B8', fontWeight: '700', fontSize: 11, letterSpacing: 2 },
  h1: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  overview: { color: '#CBD5E1', fontSize: 14, lineHeight: 21, marginTop: 4 },
  h2: { color: NAVY, fontSize: 19, fontWeight: '800', marginTop: 12, borderBottomWidth: 3, borderBottomColor: '#25E8C0', alignSelf: 'flex-start', paddingBottom: 2 },
  h3: { color: INK, fontSize: 15, fontWeight: '800', flex: 1 },
  section: { borderRadius: 12, borderLeftWidth: 6, padding: 14, gap: 6 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  num: { color: '#FFFFFF', fontWeight: '800', fontSize: 12, width: 24, height: 24, borderRadius: 12, textAlign: 'center', lineHeight: 24, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  formula: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderColor: LINE, borderRadius: 12, padding: 12, gap: 6 },
  formulaBox: { backgroundColor: '#F8FAFC', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  fname: { fontWeight: '800', fontSize: 13 },
  callout: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: 'flex-start' },
  calloutTag: { fontWeight: '800', fontSize: 11, letterSpacing: 1, marginTop: 3, width: 44 },
  howRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  howStep: { fontSize: 11, fontWeight: '700', color: NAVY, backgroundColor: '#E6F6F3', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, overflow: 'hidden' },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexBasis: '47%', flexGrow: 1, borderWidth: 2, borderRadius: 16, overflow: 'hidden' },
  cardFront: { padding: 14, gap: 8, minHeight: 110, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardNo: { color: '#FFFFFF', fontWeight: '800', fontSize: 13, width: 28, height: 28, borderRadius: 14, textAlign: 'center', lineHeight: 28, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  qMark: { color: 'rgba(255,255,255,0.35)', fontWeight: '800', fontSize: 30, lineHeight: 30 },
  foldRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, backgroundColor: '#FFFFFF' },
  fold: { flex: 1, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderTopColor: '#94A3B8' },
  foldText: { fontSize: 9, color: '#64748B', fontWeight: '700' },
  tick: { color: MUTED, fontSize: 11 },
  cardBack: { padding: 14, gap: 6, flexGrow: 1 },
  answerTag: { fontWeight: '800', fontSize: 10, letterSpacing: 1.5 },
  example: { backgroundColor: '#FFFFFF', borderWidth: 1, borderLeftWidth: 4, borderRadius: 10, padding: 10, gap: 4, marginTop: 4 },
  exTag: { fontWeight: '800', fontSize: 10, letterSpacing: 1.5 },
  mapNotes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  mapNote: { flexBasis: '48%', flexGrow: 1, fontSize: 12, color: MUTED },
  foot: { color: MUTED, fontSize: 10, marginTop: 14, textAlign: 'center' },
});
