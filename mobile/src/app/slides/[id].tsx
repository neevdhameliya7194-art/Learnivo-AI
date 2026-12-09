import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp, FileDown, FileText, Plus, Presentation, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DECK_LIMITS, DECK_PALETTES, deckTableText, deckWarnings, parseDeckTable, type DeckSlide, type DeckTable, type DeckTheme } from '@learnivo/shared';
import { OriginBadge } from '@/components/OriginBadge';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast, xpToast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { subjectName } from '@/services/learning';
import { cleanDeck, exportPresentation, exportPresentationMarkdown, insertSlide, moveSlide, removeSlide, savePresentation, toDeck } from '@/services/presentation';
import { getState } from '@/stores/db';
import { fonts, radius, space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const NL = '\n';

/** A scaled-down picture of one slide, in the same colours and layout as the exported file. */
function SlidePreview({ theme, title, subtitle, bullets, table, number }: { theme: DeckTheme; title: string; subtitle?: string; bullets?: string[]; table?: DeckTable; number: number }) {
  const pal = DECK_PALETTES[theme];
  const hex = (h: string) => `#${h}`;
  const isTitle = number === 1;
  const points = (bullets ?? []).map((b) => b.trim()).filter(Boolean);
  return (
    <View
      style={[styles.slide, { backgroundColor: hex(pal.bg), borderColor: hex(pal.muted) }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Preview of slide ${number}: ${title || 'untitled'}${points.length ? `. Points: ${points.join('; ')}` : ''}${table ? `. Table with ${table.header.length} columns (${table.header.join(', ')}) and ${table.rows.length} rows` : ''}`}
      testID="slides-preview">
      {isTitle ? (
        <View style={styles.titleWrap}>
          <View style={[styles.titleBar, { backgroundColor: hex(pal.accent) }]} />
          <Text style={[styles.bigTitle, { color: hex(pal.title) }]} numberOfLines={3}>
            {title || 'Untitled presentation'}
          </Text>
          {subtitle ? (
            <Text style={[styles.sub, { color: hex(pal.muted) }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.contentWrap}>
          <View style={[styles.sideBar, { backgroundColor: hex(pal.accent) }]} />
          <Text style={[styles.slideTitle, { color: hex(pal.title) }]} numberOfLines={2}>
            {title || 'Untitled slide'}
          </Text>
          {points.map((b, i) => (
            <Text key={i} style={[styles.bullet, { color: hex(pal.text) }]} numberOfLines={2}>
              {'•  '}
              {b}
            </Text>
          ))}
          {table ? (
            <View style={[styles.table, { borderColor: hex(pal.line) }]} testID="slides-preview-table">
              {[table.header, ...table.rows].map((r, k) => (
                <View key={k} style={[styles.tableRow, { backgroundColor: hex(k === 0 ? pal.accent : k % 2 ? pal.cell : pal.cellAlt) }]}>
                  {r.map((cell, j) => (
                    <Text key={j} numberOfLines={1} style={[styles.tableCell, { color: hex(k === 0 ? pal.onAccent : pal.text), borderColor: hex(pal.line), fontFamily: k === 0 ? fonts.bodySemi : fonts.body }]}>
                      {cell}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )}
      <Text style={[styles.pageNo, { color: hex(pal.muted) }]}>{number}</Text>
    </View>
  );
}

export default function SlidesEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = useRecord('presentations', id);
  const [sel, setSel] = useState(1); // 0 = title slide, 1..n = content slides
  const [busy, setBusy] = useState(false);

  if (!p || p.deletedAt) {
    return (
      <Screen title="Presentation" back>
        <EmptyState icon={Presentation} title="Presentation not found" body="It may have been deleted on this or another device." action="All presentations" onAction={() => router.replace('/slides')} />
      </Screen>
    );
  }

  const slides = p.slides;
  const idx = Math.min(sel, slides.length);
  const current: DeckSlide | undefined = idx > 0 ? slides[idx - 1] : undefined;
  const warnings = deckWarnings(cleanDeck(toDeck(p)));

  const setSlides = (next: DeckSlide[]) => savePresentation(p.id, { slides: next });
  const patchSlide = (patch: Partial<DeckSlide>) => setSlides(slides.map((s, i) => (i === idx - 1 ? { ...s, ...patch } : s)));

  const exportPptx = async () => {
    if (!p.title.trim()) return toast('Give the presentation a title first.', 'error');
    setBusy(true);
    try {
      const r = await exportPresentation(p.id);
      toast(`Saved ${r.fileName}`, 'success');
      if (r.xp) xpToast(r.xp, 'Presentation exported');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not export the file', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (await confirm('Delete presentation?', `“${p.title}” will be removed from this device and your synced devices.`, 'Delete', true)) {
      getState().remove('presentations', p.id);
      router.replace('/slides');
    }
  };

  return (
    <Screen
      title={p.title || 'Presentation'}
      subtitle={[subjectName(p.subjectId), `${slides.length + 1} slides`, `edited ${relativeTime(p.updatedAt)}`].filter(Boolean).join(' · ')}
      back
      right={<IconButton icon={Trash2} label="Delete presentation" tone="muted" onPress={() => void remove()} />}>
      <Row wrap>
        <OriginBadge origin={p.origin} provider={p.provider} demo={p.demo} />
        {p.origin === 'ai' ? (
          <T variant="caption" tone="faint">
            AI draft: check every fact before presenting.
          </T>
        ) : null}
      </Row>

      <Card>
        <Stack gap={space.md}>
          <Input label="Presentation title" value={p.title} onChangeText={(t) => savePresentation(p.id, { title: t.slice(0, DECK_LIMITS.titleChars) })} testID="slides-title" />
          <Input label="Subtitle (optional)" value={p.subtitle} onChangeText={(t) => savePresentation(p.id, { subtitle: t.slice(0, 140) })} placeholder="e.g. Operating Systems · Unit 3 · your name" testID="slides-subtitle" />
          <Segmented<DeckTheme>
            options={[
              { value: 'midnight', label: 'Dark slides' },
              { value: 'light', label: 'Light slides' },
            ]}
            value={p.theme}
            onChange={(v) => savePresentation(p.id, { theme: v })}
          />
        </Stack>
      </Card>

      <SectionHeader title="Slides" />
      <Row wrap gap={space.xs}>
        <Chip label="1 · Title" selected={idx === 0} onPress={() => setSel(0)} />
        {slides.map((s, i) => (
          <Chip key={s.id} label={`${i + 2} · ${(s.title || 'Untitled').slice(0, 24)}`} selected={idx === i + 1} onPress={() => setSel(i + 1)} testID="slides-chip" />
        ))}
      </Row>

      <SlidePreview theme={p.theme} number={idx + 1} title={current ? current.title : p.title} subtitle={p.subtitle} bullets={current?.bullets} table={current?.table} />

      {current ? (
        <Card>
          <Stack gap={space.md}>
            <Input label={`Slide ${idx + 1} title`} value={current.title} onChangeText={(t) => patchSlide({ title: t.slice(0, DECK_LIMITS.titleChars) })} testID="slides-slide-title" />
            <Input
              label="Points (one per line)"
              value={current.bullets.join(NL)}
              onChangeText={(t) => patchSlide({ bullets: t.split(NL).map((b) => b.slice(0, DECK_LIMITS.bulletChars)) })}
              multiline
              style={{ minHeight: 120 }}
              testID="slides-bullets"
            />
            <TableField key={current.id} table={current.table} onChange={(table) => patchSlide({ table })} />
            <Input
              label="Speaker notes"
              hint="What you will say. Kept in the file's notes, not shown on the slide."
              value={current.notes}
              onChangeText={(t) => patchSlide({ notes: t.slice(0, DECK_LIMITS.notesChars) })}
              multiline
              style={{ minHeight: 90 }}
              testID="slides-notes"
            />
            <Row wrap gap={space.xs}>
              <IconButton icon={ArrowUp} label="Move slide earlier" disabled={idx <= 1} onPress={() => (setSlides(moveSlide(slides, idx - 1, -1)), setSel(idx - 1))} />
              <IconButton icon={ArrowDown} label="Move slide later" disabled={idx >= slides.length} onPress={() => (setSlides(moveSlide(slides, idx - 1, 1)), setSel(idx + 1))} />
              <IconButton icon={Plus} label="Add a slide after this one" disabled={slides.length >= DECK_LIMITS.maxSlides} onPress={() => (setSlides(insertSlide(slides, idx - 1)), setSel(idx + 1))} testID="slides-add" />
              <IconButton
                icon={Trash2}
                label="Delete this slide"
                tone="danger"
                disabled={slides.length <= DECK_LIMITS.minSlides}
                onPress={() => (setSlides(removeSlide(slides, idx - 1)), setSel(Math.max(1, idx - 1)))}
                testID="slides-remove"
              />
            </Row>
          </Stack>
        </Card>
      ) : (
        <Card>
          <T variant="small" tone="muted">
            The title slide uses the presentation title and subtitle above.
          </T>
          <Button title="Add a slide" icon={Plus} variant="secondary" disabled={slides.length >= DECK_LIMITS.maxSlides} onPress={() => (setSlides(insertSlide(slides, -1)), setSel(1))} />
        </Card>
      )}

      {warnings.length ? (
        <Card testID="slides-warnings">
          <Stack gap={space.xs}>
            <Badge label="Readability tips" tone="warning" />
            {warnings.map((w) => (
              <T key={w} variant="small">
                {w}
              </T>
            ))}
          </Stack>
        </Card>
      ) : null}

      <SectionHeader title="Export" />
      <Stack gap={space.sm}>
        <Button title="Download PowerPoint (.pptx)" icon={FileDown} onPress={() => void exportPptx()} loading={busy} testID="slides-export-pptx" />
        <Button
          title="Export as Markdown"
          icon={FileText}
          variant="secondary"
          onPress={() =>
            void exportPresentationMarkdown(p.id)
              .then((f) => toast(`Saved ${f}`, 'success'))
              .catch((e: unknown) => toast(e instanceof Error ? e.message : 'Could not export', 'error'))
          }
          testID="slides-export-md"
        />
        <T variant="caption" tone="faint">
          The file is made on this device as a standard .pptx with your speaker notes and real, editable tables (checked in Microsoft PowerPoint). No images: add your own, and cite the sources you used.
        </T>
      </Stack>
    </Screen>
  );
}

/**
 * The slide's optional table, typed as rows with | between columns or pasted from a spreadsheet.
 * The box keeps exactly what was typed; the slide only changes when the text is a valid table
 * (or empty), so half-typed rows never wipe the saved table.
 */
function TableField({ table, onChange }: { table?: DeckTable; onChange: (t: DeckTable | undefined) => void }) {
  const [text, setText] = useState(() => (table ? deckTableText(table) : ''));
  const { error } = parseDeckTable(text);
  return (
    <Input
      label="Table (optional)"
      hint={`First row = column headings. Separate columns with |, one row per line, or paste from a spreadsheet. Up to ${DECK_LIMITS.tableCols} columns and ${DECK_LIMITS.tableRows} rows.`}
      error={error}
      value={text}
      placeholder={`| Feature | TCP | UDP |${NL}| Connection | Yes | No |`}
      onChangeText={(t) => {
        setText(t);
        const r = parseDeckTable(t);
        if (!r.error) onChange(r.table ?? undefined);
      }}
      multiline
      autoCapitalize="none"
      style={{ minHeight: 100, fontFamily: fonts.mono }}
      testID="slides-table"
    />
  );
}

const styles = StyleSheet.create({
  table: { marginTop: space.sm, borderWidth: StyleSheet.hairlineWidth, borderRadius: 3, overflow: 'hidden' },
  tableRow: { flexDirection: 'row' },
  tableCell: { flex: 1, fontSize: 10, lineHeight: 15, paddingHorizontal: 5, paddingVertical: 2, borderRightWidth: StyleSheet.hairlineWidth },
  slide: { width: '100%', maxWidth: 640, aspectRatio: 16 / 9, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', alignSelf: 'center' },
  titleWrap: { flex: 1, justifyContent: 'center', paddingHorizontal: '8%' },
  titleBar: { width: 56, height: 5, borderRadius: 3, marginBottom: space.md },
  bigTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30 },
  sub: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginTop: space.sm },
  contentWrap: { flex: 1, paddingTop: '5%', paddingHorizontal: '6%' },
  sideBar: { position: 'absolute', left: 0, top: '7%', width: 5, height: 28 },
  slideTitle: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 24, marginBottom: space.sm },
  bullet: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, marginBottom: 2 },
  pageNo: { position: 'absolute', right: 12, bottom: 8, fontFamily: fonts.body, fontSize: 11 },
});
