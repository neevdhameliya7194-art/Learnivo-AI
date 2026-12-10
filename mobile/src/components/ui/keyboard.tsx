import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { Keyboard, Platform, TextInput, View, type HostInstance, type KeyboardEvent, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Keyboard handling that works with Android's edge-to-edge windows.
 *
 * Since Android 15 apps draw behind the keyboard and the system no longer shrinks the window,
 * and React Native's own KeyboardAvoidingView measures itself against its parent rather than the
 * window, so screens below a header were left partly hidden. Here every avoider measures its real
 * position on screen and pads exactly the part the keyboard covers.
 */
export type KeyboardFrame = { top: number; height: number };

let current: KeyboardFrame | null = null;
const listeners = new Set<() => void>();
let subscribed = false;

function subscribe() {
  if (subscribed || Platform.OS === 'web') return;
  subscribed = true;
  // iOS announces the keyboard before it moves (so layout animates with it); Android only after.
  const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
  const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
  Keyboard.addListener(show, (e: KeyboardEvent) => {
    const { screenY, height } = e.endCoordinates;
    current = height > 0 ? { top: screenY, height } : null;
    listeners.forEach((l) => l());
  });
  Keyboard.addListener(hide, () => {
    current = null;
    listeners.forEach((l) => l());
  });
}

function listen(cb: () => void) {
  subscribe();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
const snapshot = () => current;
const noKeyboard = () => null;

/** The on-screen keyboard's frame, or null while it is closed (always null on the web). */
export function useKeyboard(): KeyboardFrame | null {
  return useSyncExternalStore(listen, snapshot, noKeyboard);
}

/** How far a view whose bottom edge is at `viewBottom` (window coordinates) sits under the keyboard. */
export function keyboardOverlap(viewBottom: number, kb: KeyboardFrame | null): number {
  if (!kb) return 0;
  return Math.max(0, Math.round(viewBottom - kb.top));
}

/**
 * Scrolls a ScrollView so the focused text box sits above the keyboard with a little room to spare.
 * `offset` is the ScrollView's current scroll position.
 */
export function revealFocusedInput(scroll: RefObject<ScrollViewInstance | null>, offset: number, kb: KeyboardFrame | null, margin = 24) {
  if (!kb) return;
  const input = TextInput.State.currentlyFocusedInput?.() as unknown as HostInstance | null;
  if (!input || typeof input.measureInWindow !== 'function') return;
  input.measureInWindow((_x, y, _w, h) => {
    const hidden = y + Math.min(h, 160) + margin - kb.top;
    if (hidden > 0) scroll.current?.scrollTo({ y: offset + hidden, animated: true });
  });
}

/**
 * A container that shrinks its content above the keyboard. Put the text box (and anything that
 * should stay visible with it, such as a send button or a bottom bar) inside it.
 * `onAvoid` runs after the padding changes, e.g. to scroll the focused field into view.
 */
export function KeyboardAvoider({ children, style, onAvoid, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; onAvoid?: (kb: KeyboardFrame | null) => void; testID?: string }) {
  const ref = useRef<HostInstance>(null);
  const kb = useKeyboard();
  const [measured, setMeasured] = useState(0);
  const onAvoidRef = useRef(onAvoid);
  useEffect(() => {
    onAvoidRef.current = onAvoid;
  });

  const measure = useCallback(() => {
    if (!kb) {
      onAvoidRef.current?.(null);
      return;
    }
    ref.current?.measureInWindow((_x, y, _w, h) => {
      setMeasured(keyboardOverlap(y + h, kb));
      // Let the new padding lay out before callers scroll.
      requestAnimationFrame(() => onAvoidRef.current?.(kb));
    });
  }, [kb]);

  useEffect(measure, [measure]);
  const pad = kb ? measured : 0;

  return (
    <View ref={ref} style={[{ flex: 1 }, style, pad > 0 && { paddingBottom: pad }]} onLayout={kb ? measure : undefined} testID={testID}>
      {children}
    </View>
  );
}
