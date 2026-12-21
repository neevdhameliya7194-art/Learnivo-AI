/**
 * Shows a question from an official NTA paper as NTA printed it: the original pictures, cut from the
 * paper PDF that the device downloaded from NTA (ADR-276). English, with Hindi where NTA printed it.
 */
import type { OfficialImage, OfficialRef, OfficialSide } from '@learnivo/shared';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { create } from 'zustand';
import { Button, Chip, ProgressBar, Skeleton, T } from '@/components/ui/core';
import { loadPaper, pictureUri, useOfficialPapers } from '@/services/officialPapers';
import { radius, space } from '@/theme/tokens';

/** Paper language for every official question on screen. Hindi only where NTA printed it. */
export const useOfficialLang = create<{ lang: 'en' | 'hi'; set: (l: 'en' | 'hi') => void }>((set) => ({ lang: 'en', set: (lang) => set({ lang }) }));

/** Loads the paper (from the device, or from NTA) and reports progress. */
export function useOfficialPaper(paperId: string) {
  const status = useOfficialPapers((s) => s.status[paperId]);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    loadPaper(paperId).catch(() => undefined);
  }, [paperId, tries]);
  return { status, ready: status?.phase === 'ready', retry: () => setTries((t) => t + 1) };
}

const sideOf = (ref: OfficialRef, lang: 'en' | 'hi'): OfficialSide => (lang === 'hi' && ref.hi ? ref.hi : ref.en);

/** How much bigger a zoomed question picture is than the screen width (scroll sideways to read). */
const ZOOM = 1.8;

/**
 * One picture at its natural size, shrunk (never stretched) to fit the width it has. Zoomed, it is
 * drawn ZOOM times the width it has, for NTA's small print on a phone.
 */
function Picture({ paperId, img, label, testID, zoom, box: given }: { paperId: string; img: OfficialImage; label: string; testID?: string; zoom?: boolean; box?: number }) {
  const [measured, setBox] = useState(0);
  const box = given ?? measured;
  const uri = pictureUri(paperId, img);
  const width = zoom ? Math.round(box * ZOOM) : Math.min(box, img[2]);
  return (
    <View onLayout={given === undefined ? (e) => setBox(Math.floor(e.nativeEvent.layout.width)) : undefined} style={given === undefined ? { width: '100%' } : undefined}>
      {uri && width > 0 ? (
        <Image
          source={{ uri }}
          accessible
          accessibilityRole="image"
          accessibilityLabel={label}
          testID={testID}
          resizeMode="contain"
          style={{ width, height: Math.max(1, Math.round((width * img[3]) / img[2])) }}
        />
      ) : null}
    </View>
  );
}

function Loading({ paperId }: { paperId: string }) {
  const { status, retry } = useOfficialPaper(paperId);
  if (status?.phase === 'failed') {
    return (
      <View style={{ gap: space.sm }}>
        <T tone="danger">{status.error}</T>
        <Button title="Try again" size="sm" variant="secondary" onPress={retry} testID="official-retry" />
      </View>
    );
  }
  if (status?.phase === 'downloading') {
    return <ProgressBar value={status.progress} label={`Downloading the paper from NTA · ${Math.round(status.progress * 100)}%`} />;
  }
  return <Skeleton height={64} />;
}

/** The question picture on a white "paper" card, with the English / Hindi switch. */
export function OfficialStem({ official }: { official: OfficialRef }) {
  const { ready } = useOfficialPaper(official.paper);
  const lang = useOfficialLang((s) => s.lang);
  const setLang = useOfficialLang((s) => s.set);
  const side = sideOf(official, lang);
  const [zoom, setZoom] = useState(false);
  const [box, setBox] = useState(0);
  const label = `Question ${official.n} as printed in NTA's paper (picture, no text version)`;
  const pictures = side.stem.map((img, i) => <Picture key={i} paperId={official.paper} img={img} label={label} testID={`official-stem-${i}`} zoom={zoom} box={box} />);
  return (
    <View style={{ gap: space.sm }}>
      {!ready ? (
        // Loading or a failed download sits outside the white paper card, so its text keeps the theme's contrast
        // and its Try again button is not nested inside the zoom button.
        <Loading paperId={official.paper} />
      ) : (
        <Pressable
          onPress={() => setZoom((z) => !z)}
          accessibilityRole="button"
          accessibilityLabel={zoom ? 'Question picture, zoomed in. Tap to fit the screen.' : 'Question picture. Tap to zoom in.'}
          accessibilityState={{ expanded: zoom }}
          onLayout={(e) => setBox(Math.floor(e.nativeEvent.layout.width) - 2 * space.sm)}
          style={styles.paper}
          testID="official-stem">
          {box <= 0 ? null : zoom ? (
            <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: space.xs, flexDirection: 'column' }}>
              {pictures}
            </ScrollView>
          ) : (
            pictures
          )}
        </Pressable>
      )}
      <View style={styles.row}>
        <T variant="small" tone="muted" style={{ flex: 1 }}>
          {`Official NTA paper · Q${official.n}${ready ? (zoom ? ' · tap the question to fit' : ' · tap the question to zoom') : ''}`}
        </T>
        {official.hi ? (
          <>
            <Chip label="English" selected={lang === 'en'} onPress={() => setLang('en')} testID="official-lang-en" />
            <Chip label="हिंदी" selected={lang === 'hi'} onPress={() => setLang('hi')} testID="official-lang-hi" />
          </>
        ) : null}
      </View>
    </View>
  );
}

/** One option's picture (A–D), on white so it reads like the paper. */
export function OfficialOption({ official, index }: { official: OfficialRef; index: number }) {
  const { ready } = useOfficialPaper(official.paper);
  const lang = useOfficialLang((s) => s.lang);
  const imgs = sideOf(official, lang).options[index] ?? [];
  return (
    <View style={[styles.paper, styles.option]}>
      {ready ? imgs.map((img, i) => <Picture key={i} paperId={official.paper} img={img} label={`Option ${String.fromCharCode(65 + index)} as printed in NTA's paper`} />) : <Skeleton height={20} />}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: '#FFFFFF', borderRadius: radius.md, padding: space.sm, gap: space.xs, overflow: 'hidden' },
  option: { paddingVertical: 6, paddingHorizontal: 8, alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexWrap: 'wrap' },
});
