import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboard } from '@/components/ui/keyboard';
import { SIDEBAR_BREAKPOINT } from '@/theme/tokens';

/** Height of the floating tab dock. */
export const DOCK_HEIGHT = 64;
/** Gap between the dock and the bottom of the screen (above the gesture bar). */
export const dockBottom = (insetBottom: number) => Math.max(insetBottom, 10);

/**
 * Room a tab screen must leave at the bottom so the floating glass dock never covers its last
 * control. Zero on wide screens (sidebar instead of a dock) and while typing (the dock hides).
 */
export function useDockSpace() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const typing = useKeyboard() !== null;
  if (width >= SIDEBAR_BREAKPOINT || typing) return 0;
  return DOCK_HEIGHT + dockBottom(insets.bottom) + 8;
}
