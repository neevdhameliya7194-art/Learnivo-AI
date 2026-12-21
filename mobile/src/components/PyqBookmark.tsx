import { Bookmark, BookmarkCheck } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { T } from '@/components/ui/core';
import { haptic } from '@/components/ui/motion';
import { toggleBookmark, usePyqProgress } from '@/services/pyqProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

/** Save an official question to the "Bookmarked" filter of chapter-wise PYQs (ADR-278). Device only. */
export function PyqBookmark({ qid }: { qid: string }) {
  const { c } = useTheme();
  const on = !!usePyqProgress()[qid]?.bookmarked;
  const Icon = on ? BookmarkCheck : Bookmark;
  return (
    <Pressable
      onPress={() => {
        toggleBookmark(qid);
        haptic('light');
      }}
      accessibilityRole="button"
      accessibilityLabel={on ? 'Bookmarked. Tap to remove the bookmark' : 'Bookmark this question'}
      accessibilityState={{ selected: on }}
      testID={`pyq-bookmark-${qid}`}
      style={({ pressed }) => [s.btn, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : 'transparent', opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon size={16} color={on ? c.accent : c.textMuted} />
      <T variant="smallStrong" style={{ color: on ? c.accent : c.textMuted }}>
        {on ? 'Bookmarked' : 'Bookmark'}
      </T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 44, alignSelf: 'flex-start' },
});
