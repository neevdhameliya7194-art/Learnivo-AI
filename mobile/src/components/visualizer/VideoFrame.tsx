import type { VisualVideo } from '@learnivo/shared';
import * as WebBrowser from 'expo-web-browser';
import { Play } from 'lucide-react-native';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';

/** Phones: a poster that opens the video on Wikimedia Commons (WebM files do not play everywhere in-app). */
export function VideoFrame({ v }: { v: VisualVideo }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Play video: ${v.title}`} onPress={() => void WebBrowser.openBrowserAsync(v.pageUrl)} style={[styles.poster, { backgroundColor: c.bgElevated }]}>
      {v.thumbnail ? <Image source={{ uri: v.thumbnail }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      <View style={[styles.play, { backgroundColor: c.accent }]}>
        <Play size={22} color={c.accentText} fill={c.accentText} />
      </View>
      <T variant="caption" style={styles.hint}>
        Opens on Wikimedia Commons
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  poster: { aspectRatio: 16 / 9, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  play: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  hint: { position: 'absolute', bottom: 8, right: 10, color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
});
