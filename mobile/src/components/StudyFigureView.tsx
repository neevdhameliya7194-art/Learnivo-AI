import type { StudyFigure } from '@learnivo/shared';
import * as WebBrowser from 'expo-web-browser';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/components/ui/core';
import { SITE_URL } from '@/services/appUpdate';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/**
 * A freely licensed picture from Wikimedia Commons in a notes section (ADR-282), always with its credit. Pictures
 * sit on a white panel because most Commons diagrams are drawn for a white page. Tapping the credit opens the
 * file's page on Commons (author, licence and history).
 */
export function StudyFigureView({ figure, print = false }: { figure: StudyFigure; print?: boolean }) {
  const { c } = useTheme();
  const uri = Platform.OS === 'web' ? figure.src : `${SITE_URL}${figure.src}`;
  const credit = `Image: ${figure.author} · ${figure.licence} · Wikimedia Commons`;
  return (
    <View testID="study-figure" style={[styles.box, { borderColor: c.border, backgroundColor: print ? '#FFFFFF' : c.cardAlt }]}>
      <Pressable
        disabled={print}
        accessibilityRole="button"
        accessibilityLabel={`Picture: ${figure.alt} Opens it full size.`}
        onPress={() => void WebBrowser.openBrowserAsync(Platform.OS === 'web' ? new URL(figure.src, window.location.origin).href : uri)}
        style={styles.panel}>
        <Image
          source={{ uri }}
          accessible={false}
          resizeMode="contain"
          style={{ width: '100%', maxWidth: 520, alignSelf: 'center', aspectRatio: figure.w / figure.h }}
        />
      </Pressable>
      {figure.caption ? <T variant="small">{figure.caption}</T> : null}
      {print ? (
        <T variant="small" tone="muted">
          {credit}. {figure.source}
        </T>
      ) : (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${credit}. Opens the picture's page on Wikimedia Commons.`}
          onPress={() => void WebBrowser.openBrowserAsync(figure.source)}
          hitSlop={8}
          style={{ minHeight: 44, justifyContent: 'center' }}>
          <T variant="small" tone="muted" style={{ textDecorationLine: 'underline' }}>
            {credit}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.sm },
  panel: { backgroundColor: '#FFFFFF', borderRadius: radius.sm, padding: space.sm },
});
