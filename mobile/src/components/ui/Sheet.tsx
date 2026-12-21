import { X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, space } from '@/theme/tokens';
import { NATIVE_DRIVER } from './motion';
import { IconButton, Row, T } from './core';
import { KeyboardAvoider } from './keyboard';

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { c, reducedMotion } = useTheme();
  // The backdrop fades in while the sheet glides up on a soft spring.
  const [rise] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      rise.setValue(0);
      return;
    }
    rise.setValue(1);
    const a = Animated.spring(rise, { toValue: 0, useNativeDriver: NATIVE_DRIVER, damping: 22, stiffness: 220, mass: 0.9 });
    a.start();
    return () => a.stop();
  }, [visible, reducedMotion, rise]);
  return (
    <Modal visible={visible} animationType={reducedMotion ? 'none' : 'fade'} transparent onRequestClose={onClose}>
      <KeyboardAvoider style={[styles.backdrop, { backgroundColor: c.overlay }, Platform.OS === 'web' && ({ backdropFilter: 'blur(6px)' } as object)]}>
        {/* Tapping the dimmed area closes the sheet. Kept out of the tab order and the accessibility tree:
            the Close button below does the same for keyboards and screen readers (a label on a role-less
            element is an ARIA error). */}
        <Pressable style={{ flex: 1 }} onPress={onClose} focusable={false} accessible={false} />
        <Animated.View style={[styles.sheet, { backgroundColor: Platform.OS === 'web' ? c.dock : c.bgElevated, borderColor: c.glassBorder, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, 420] }) }] }, Platform.OS === 'web' && (GLASS_BLUR as object)]} accessibilityViewIsModal>
          <View aria-hidden style={[styles.grabber, { backgroundColor: c.textFaint }]} />
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="h2" accessibilityRole="header">
              {title}
            </T>
            <IconButton icon={X} label="Close" onPress={onClose} />
          </Row>
          <ScrollView contentContainerStyle={{ gap: space.md, paddingBottom: space.xl }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: 30, borderTopRightRadius: 30, borderWidth: 1, padding: space.lg, paddingTop: space.sm, gap: space.md, width: '100%', maxWidth: 720, alignSelf: 'center', boxShadow: '0 -10px 40px rgba(0,0,0,0.25)' },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', opacity: 0.5, marginBottom: 2 },
});
