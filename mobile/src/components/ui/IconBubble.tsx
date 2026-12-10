import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

/** An icon on a soft disc of its own colour (decorative; the text next to it carries the meaning). */
export function IconBubble({ icon: Icon, tint, size = 36, square = false }: { icon: LucideIcon; tint: string; size?: number; square?: boolean }) {
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: square ? size * 0.32 : size / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.14 }]} />
      <Icon size={Math.round(size * 0.5)} color={tint} />
    </View>
  );
}

/** A stable colour for a name, so the same tool always gets the same tint. */
export function tintFor(name: string, palette: string[]): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return palette[h % palette.length]!;
}
